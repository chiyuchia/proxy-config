/**
 * @file 验证节点按地区设置中转，并检查独立 Sub-Store 发布入口。
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import { assignDialerProxy } from '../src/scripts/dialer-proxy/index.ts';
import type { ProxyNode } from '../src/scripts/shared/types.ts';

type DialerOperator = (
  proxies: ProxyNode[],
  targetPlatform?: string,
  context?: Record<string, unknown>,
) => ProxyNode[];

const script = fs.readFileSync(new URL('../dist/dialer-proxy.js', import.meta.url), 'utf8');

/**
 * 在独立 VM 中加载中转发布脚本，取得不依赖源码模块加载器的入口。
 * @param {Object} [globals={}] 注入 VM 的 Sub-Store 全局对象与脚本参数。
 * @returns {Function} 接收节点、目标平台和上下文的 operator 函数。
 * @throws {Error} 发布脚本加载或执行失败时抛出。
 */
function loadOperator(globals: Record<string, unknown> = {}): DialerOperator {
  const context = vm.createContext(globals);
  vm.runInContext(script, context, { filename: 'dist/dialer-proxy.js' });
  return (context as unknown as { operator: DialerOperator }).operator;
}

test('eligible nodes use regional dialers while retaining names, fields and order', () => {
  const proxies = [
    { name: '自建 SG 落地', 'dialer-proxy': '旧中转', type: 'ss', _subName: '自建节点', port: 443 },
    { name: '自建 US 落地', type: 'SS', _subName: '自建节点' },
    { name: '自建 JP 落地', type: 'sS', _subName: '自建节点', server: 'sg.example.com' },
    { name: '自建 sg 落地' },
    { name: '自建 新加坡 落地' },
    { name: '自建 SG 直连' },
    { name: '自建 US 直连', 'dialer-proxy': '手动中转' },
    { name: 'SG 01', _subName: 'oixCloud Edge', type: 'ss', password: 'test-only' },
    { name: 'JP 01', _subName: 'oixCloud Edge', 'dialer-proxy': '旧中转' },
    { name: 'US 01', _subName: 'oixCloud Edge', 'dialer-proxy': '旧中转' },
    { name: '德国 01', _subName: '美国订阅', server: 'us.example.com' },
    { name: '' },
  ];
  const before = structuredClone(proxies);
  const expectedDialers = [
    '🛡️ 亚太中转',
    '🛡️ 美西中转',
    '🛡️ 亚太中转',
    '🛡️ 亚太中转',
    '🛡️ 亚太中转',
    '🛡️ 亚太中转',
    '🛡️ 美西中转',
    '🛡️ 亚太中转',
    '🛡️ 亚太中转',
    '🛡️ 亚太中转',
    '🛡️ 亚太中转',
    '🛡️ 亚太中转',
  ];

  const result = assignDialerProxy(proxies);

  assert.deepEqual(
    result,
    before.map((proxy, i) => ({
      ...proxy,
      'dialer-proxy': expectedDialers[i],
    })),
  );
  assert.notEqual(result, proxies);
  result.forEach((proxy, i) => assert.equal(proxy, proxies[i]));
  assert.deepEqual(assignDialerProxy(proxies), result);
});

test('oixCloud Fusion, IXP and CIA remove dialers before and after renaming', () => {
  const direct = [
    { name: '🇺🇸 美国 Fusion 1', _subName: 'oixCloud Edge' },
    { name: '🇭🇰 HK 01 | oixCloud Fusion', _subName: 'oixCloud Edge' },
    { name: '香港 IXP 1', _subName: 'oixCloud' },
    { name: '🇺🇸 US 01 | oixCloud CIA', _subName: 'oixCloud' },
  ];
  const operator = loadOperator();
  for (const proxy of operator(direct.map((node) => ({ ...node, 'dialer-proxy': '旧中转' })))) {
    assert.ok(!Object.hasOwn(proxy, 'dialer-proxy'), proxy.name);
  }
  const others = operator([
    { name: 'US Confusion', _subName: 'oixCloud Edge' },
    { name: 'US SPECIAL', _subName: 'oixCloud' },
    { name: '美国 Fusion 1', _subName: '其他订阅' },
    { name: '美国 Fusion 1', _subName: '自建节点', type: 'ss' },
  ]);
  assert.deepEqual(
    Array.from(others, (p) => p['dialer-proxy']),
    ['🛡️ 亚太中转', '🛡️ 亚太中转', '🛡️ 美西中转', '🛡️ 美西中转'],
  );
});

test('self-hosted subscription non-SS nodes preserve their fields including existing dialers', () => {
  const proxies: ProxyNode[] = [
    { name: 'US 01', type: 'sS', _subName: '自建节点', 'dialer-proxy': '旧中转' },
    ...['vless', 'hysteria2', 'hy2', 'ssr', '', undefined].flatMap((type) => [
      { name: '自建 US SS 落地', type, _subName: '自建节点' },
      { name: '自建 SG SS 落地', type, _subName: '自建节点', 'dialer-proxy': '手动中转' },
      { name: '自建 JP SS 落地', type, _subName: '自建节点', 'dialer-proxy': '手动中转' },
    ]),
  ];
  const before = structuredClone(proxies);
  const result = assignDialerProxy(proxies);

  assert.deepEqual(result, [{ ...before[0], 'dialer-proxy': '🛡️ 美西中转' }, ...before.slice(1)]);
  assert.notEqual(result, proxies);
  result.forEach((proxy, i) => assert.equal(proxy, proxies[i]));
});

test('self-hosted protocol restrictions use the exact subscription name, not node names', () => {
  for (const subName of [
    undefined,
    '自建',
    '自建节点备用',
    '精品节点',
    '🏝️ 精品节点',
    '其他订阅',
  ]) {
    const proxies: ProxyNode[] = [{ name: '自建 US 落地', type: 'vless', _subName: subName }];
    const [result] = assignDialerProxy(proxies);
    assert.equal(result['dialer-proxy'], '🛡️ 美西中转', subName);
  }

  const proxy = { name: 'US 01', type: 'vless', _subName: '自建节点' };
  assert.deepEqual(assignDialerProxy([proxy]), [proxy]);
  assert.equal(Object.hasOwn(proxy, 'dialer-proxy'), false);
});

test('recognition uses names, supports region aliases and does not require a server', () => {
  const cases = [
    ['美国 01', '🛡️ 美西中转'],
    ['🇺🇸 01', '🛡️ 美西中转'],
    ['United States 01', '🛡️ 美西中转'],
    ['us_01', '🛡️ 美西中转'],
    ['USA 01', '🛡️ 美西中转'],
    ['洛杉矶 US 01', '🛡️ 美西中转'],
    ['西雅图 01', '🛡️ 美西中转'],
    ['LAX 01', '🛡️ 美西中转'],
    ['🇭🇰 US 01', '🛡️ 亚太中转'],
    ['香港 US 01', '🛡️ 亚太中转'],
    ['新加坡 01', '🛡️ 亚太中转'],
    ['🇸🇬 01', '🛡️ 亚太中转'],
    ['Singapore 01', '🛡️ 亚太中转'],
    ['sg_01', '🛡️ 亚太中转'],
    ['狮城 01', '🛡️ 亚太中转'],
    ['SIN 01', '🛡️ 亚太中转'],
    ['新加坡 JP 01', '🛡️ 亚太中转'],
    ['日本 01', '🛡️ 亚太中转'],
    ['🇯🇵 01', '🛡️ 亚太中转'],
    ['Japan 01', '🛡️ 亚太中转'],
    ['jp_01', '🛡️ 亚太中转'],
    ['东京 01', '🛡️ 亚太中转'],
    ['Tokyo 01', '🛡️ 亚太中转'],
    ['Osaka 01', '🛡️ 亚太中转'],
    ['HND 01', '🛡️ 亚太中转'],
    ['NRT 01', '🛡️ 亚太中转'],
    ['JP 01', '🛡️ 亚太中转'],
    ['大阪 01', '🛡️ 亚太中转'],
    ['japan_01', '🛡️ 亚太中转'],
    ['singapore_01', '🛡️ 亚太中转'],
    ['united states 01', '🛡️ 美西中转'],
    ['洛杉矶 01', '🛡️ 美西中转'],
    ['Los Angeles 经德国中转', '🛡️ 美西中转'],
    ['🇯🇵 ZRH 01', '🛡️ 亚太中转'],
    ['🇯🇵 GVA 01', '🛡️ 亚太中转'],
    ['🇯🇵 Isle of Man 01', '🛡️ 亚太中转'],
    ['ZRH 01', '🛡️ 亚太中转'],
    ['GVA 01', '🛡️ 亚太中转'],
    ['哥斯达黎加 圣何塞 01', '🛡️ 亚太中转'],
    ['哥斯达黎加 San Jose 01', '🛡️ 亚太中转'],
    ['🇨🇷 SAN-JOSE 01', '🛡️ 亚太中转'],
    ['Costa Rica San Jose 01', '🛡️ 亚太中转'],
    ['CR San Jose 01', '🛡️ 亚太中转'],
    ['San Jose 01', '🛡️ 美西中转'],
    ['苏黎世 01', '🛡️ 亚太中转'],
    ['NORTH_KOREA 01', '🛡️ 亚太中转'],
    ['NORTH-KOREA 01', '🛡️ 亚太中转'],
    ['SouthKorea 01', '🛡️ 亚太中转'],
    ['North Seoul 01', '🛡️ 亚太中转'],
    ['North Chuncheon 01', '🛡️ 亚太中转'],
    ['HK 01', '🛡️ 亚太中转'],
    ['HK HKT 01', '🛡️ 亚太中转'],
    ['US HKT 01', '🛡️ 美西中转'],
    ['SWEDEN 01', '🛡️ 亚太中转'],
    ['DENMARK 01', '🛡️ 亚太中转'],
    ['JORDAN 01', '🛡️ 亚太中转'],
    ['HELSINKI 01', '🛡️ 亚太中转'],
    ['GERMANY 01', '🛡️ 亚太中转'],
    ['韩国 KR 01', '🛡️ 亚太中转'],
    ['台湾 TW 01', '🛡️ 亚太中转'],
    ['加拿大 01', '🛡️ 亚太中转'],
    ['Australia 01', '🛡️ 亚太中转'],
    ['RUS 01', '🛡️ 亚太中转'],
    ['未知节点', '🛡️ 亚太中转'],
    ['us.example.com 未知节点', '🛡️ 亚太中转'],
    ['sg.example.com jp.example.com 未知节点', '🛡️ 亚太中转'],
  ];

  for (const [name, expected] of cases) {
    for (const server of [undefined, 'hk.example.com']) {
      const proxies: ProxyNode[] = [{ name, server, _subName: 'US 订阅', country: 'US' }];
      const [result] = assignDialerProxy(proxies);
      assert.equal(result['dialer-proxy'], expected, name);
      assert.equal(result.name, name);
    }
  }
});

test('published operator runs standalone without arguments', () => {
  const operator = loadOperator();
  const proxies = [
    { name: 'SG 落地' },
    { name: 'JP 落地' },
    { name: 'US 落地' },
    { name: 'SG 直连' },
    { name: '美国 01' },
    { name: '🇺🇸 02' },
    { name: '德国 01' },
    { name: '未知节点' },
    { name: 'US SS', type: 'ss', _subName: '自建节点' },
    { name: '狮城 SS', type: 'ss', _subName: '自建节点', 'dialer-proxy': '旧中转' },
    { name: 'Tokyo SS', type: 'SS', _subName: '自建节点', 'dialer-proxy': '旧中转' },
    { name: 'HK 01', _subName: 'oixCloud Edge' },
    { name: 'KR 01', _subName: '示例订阅' },
    { name: 'TW 01', _subName: '示例订阅' },
    { name: 'US VLESS', type: 'vless', _subName: '自建节点' },
    { name: 'SG Hy2', type: 'hy2', _subName: '自建节点', 'dialer-proxy': 'DIRECT' },
    { name: 'JP VLESS', type: 'vless', _subName: '自建节点', 'dialer-proxy': '手动中转' },
    { name: 'Los Angeles 经德国中转' },
    { name: '🇯🇵 ZRH 01' },
    { name: '🇯🇵 GVA 01' },
    { name: '🇯🇵 Isle of Man 01' },
    { name: '哥斯达黎加 圣何塞 01' },
    { name: '哥斯达黎加 San Jose 01' },
    { name: '🇨🇷 SAN-JOSE 01' },
    { name: 'Costa Rica San Jose 01' },
    { name: 'CR San Jose 01' },
    { name: 'San Jose 01' },
    { name: '苏黎世 01' },
    { name: 'HK HKT 01' },
    { name: '大阪 01' },
    { name: 'NORTH_KOREA 01' },
    { name: 'NORTH-KOREA 01' },
    { name: 'SouthKorea 01' },
    { name: 'North Seoul 01' },
    { name: 'North Chuncheon 01' },
  ];
  const expected = [
    '🛡️ 亚太中转',
    '🛡️ 亚太中转',
    '🛡️ 美西中转',
    '🛡️ 亚太中转',
    '🛡️ 美西中转',
    '🛡️ 美西中转',
    '🛡️ 亚太中转',
    '🛡️ 亚太中转',
    '🛡️ 美西中转',
    '🛡️ 亚太中转',
    '🛡️ 亚太中转',
    '🛡️ 亚太中转',
    '🛡️ 亚太中转',
    '🛡️ 亚太中转',
    undefined,
    'DIRECT',
    '手动中转',
    '🛡️ 美西中转',
    '🛡️ 亚太中转',
    '🛡️ 亚太中转',
    '🛡️ 亚太中转',
    '🛡️ 亚太中转',
    '🛡️ 亚太中转',
    '🛡️ 亚太中转',
    '🛡️ 亚太中转',
    '🛡️ 亚太中转',
    '🛡️ 美西中转',
    '🛡️ 亚太中转',
    '🛡️ 亚太中转',
    '🛡️ 亚太中转',
    '🛡️ 亚太中转',
    '🛡️ 亚太中转',
    '🛡️ 亚太中转',
    '🛡️ 亚太中转',
    '🛡️ 亚太中转',
  ];
  for (const platform of ['ClashMeta', 'Stash']) {
    const result = operator(structuredClone(proxies), platform, {});
    assert.deepEqual(
      JSON.parse(JSON.stringify(result)),
      proxies.map((proxy, i) =>
        expected[i] === undefined ? proxy : { ...proxy, 'dialer-proxy': expected[i] },
      ),
    );
  }
  assert.equal(operator([], 'ClashMeta', {}).length, 0);
});
