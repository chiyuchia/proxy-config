import type { ProxyNode } from './types.ts';

/**
 * 从原始节点名或重命名后的标签识别 oixCloud 线路，不改写来源订阅名。
 * @preserve
 * @param {Object} proxy 来源节点，包含 name 和可选的 _subName。
 * @returns {string|undefined} 线路对应的分组标签，其他订阅返回 undefined。
 */
export function oixCloudGroup(
  proxy: ProxyNode,
): `oixCloud ${'Edge' | 'Fusion' | 'IXP' | 'CIA'}` | undefined {
  if (proxy._subName === 'oixCloud Fusion') return 'oixCloud Fusion';
  if (proxy._subName !== 'oixCloud Edge' && proxy._subName !== 'oixCloud') return undefined;
  const line = /(?:^|[^a-z0-9])(fusion|ixp|cia)(?:$|[^a-z0-9])/i
    .exec(proxy.name)?.[1]
    .toUpperCase();
  if (line === 'IXP' || line === 'CIA') return `oixCloud ${line}`;
  return line === 'FUSION' ? 'oixCloud Fusion' : 'oixCloud Edge';
}
