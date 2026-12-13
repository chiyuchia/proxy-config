/**
 * @file 在配置合并后执行节点分组与最终校验。
 * 校验通过后就地更新节点与成员，移除内部声明，保留 provider 和规则。
 */

import { filterInjectedProxies, updateGroupMembers } from './group-members.ts';
import { validateFinalConfig, validateOverwriteStructure } from './validation.ts';
import type { OverwrittenConfig, ProxyConfig } from '../shared/types.ts';

/**
 * 就地更新注入节点与代理组成员，校验本地配置和引用。
 * 候选配置校验通过后才写回并移除内部声明；失败时不修改输入。
 * @preserve
 * @param {Object} config 本次合并、注入节点后的配置对象，会被就地修改。
 * @returns {Object} 传入的同一个配置对象，已移除模板和组内的内部声明。
 * @throws {Error} 成员声明或最终配置无效，包括直接再次覆写已移除声明的最终配置。
 */
export function overwriteConfig<T extends ProxyConfig>(config: T): OverwrittenConfig<T> {
  validateOverwriteStructure(config);
  const sourceGroups = config['proxy-groups'] ?? [];
  const proxies = filterInjectedProxies(config.proxies ?? [], config['x-substore-exclude-filter']);
  const candidate = {
    ...config,
    proxies,
    'proxy-groups': updateGroupMembers(sourceGroups, proxies),
  };

  validateFinalConfig(candidate);
  if (config.proxies && proxies.length !== config.proxies.length) {
    config.proxies.splice(0, config.proxies.length, ...proxies);
  }
  delete config['x-substore-exclude-filter'];
  config['proxy-groups'] = candidate['proxy-groups'];

  // 校验通过后才写回，返回类型反映更新后的组结构。
  return config as OverwrittenConfig<T>;
}
