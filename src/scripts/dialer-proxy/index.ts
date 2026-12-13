/**
 * @file 为来源订阅中的节点设置 dialer-proxy，保留节点顺序与其他字段。
 * oixCloud 按线路处理，其他来源按地区分配，自建仅处理 SS 节点。
 */

import { oixCloudGroup } from '../shared/oixcloud.ts';
import { identifyCountryFromName } from '../shared/regions/identify.ts';
import type { ProxyNode } from '../shared/types.ts';

/**
 * 按节点名称识别地区，就地设置符合条件节点的 dialer-proxy，保留原名称和输入顺序。
 * 订阅名 _subName 为“自建节点”时视为自建，仅处理实际 type 为 ss 的节点（不区分大小写）。
 * 其他协议的自建节点保持原样，包括已有中转字段；其他来源节点不限协议。
 * oixCloud Edge 统一使用亚太中转，Fusion、IXP 和 CIA 移除中转。其他来源的美国节点使用美西中转，其余使用亚太中转。
 * @preserve
 * @param {Array<Object>} proxies 来源订阅节点，name 为字符串。
 * @returns {Array<Object>} 新数组，元素仍为原节点对象；符合条件节点的中转字段已被覆盖。
 */
export function assignDialerProxy<T extends ProxyNode>(proxies: T[]): T[] {
  return proxies.map((proxy) => {
    const isSelfHosted = proxy._subName === '自建节点';
    if (isSelfHosted && proxy.type?.toLowerCase() !== 'ss') return proxy;

    const group = oixCloudGroup(proxy);
    if (group && group !== 'oixCloud Edge') {
      delete proxy['dialer-proxy'];
      return proxy;
    }

    const useWest = group !== 'oixCloud Edge' && identifyCountryFromName(proxy.name) === 'US';
    proxy['dialer-proxy'] = useWest ? '🛡️ 美西中转' : '🛡️ 亚太中转';
    return proxy;
  });
}
