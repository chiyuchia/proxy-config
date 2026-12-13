import { formatNodeName } from '../../src/scripts/shared/proxy-name.ts';
import { REGIONS } from '../../src/scripts/shared/regions/regions.ts';

/**
 * 在构建时把项目地区表展开为 Mihomo 的顺序替换规则，节点名称由内核加载 provider 时处理。
 * @returns {Array<{pattern:string,target:string}>} 保留运营商原始编号的 proxy-name 规则。
 */
export function oixCloudNameRules(): { pattern: string; target: string }[] {
  const regions = REGIONS.map(({ code, chineseName, englishName }) => {
    const aliases = [chineseName, englishName, code];
    if (code === 'MY') aliases.push('马来西亚');
    if (code === 'TW') aliases.push('台灣');
    const region = aliases.map((name) => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
    return {
      pattern: String.raw`(?i)^(?:[🇦-🇿]{2}\s+)?(?:${region})\s+([^|]+?)(?:\s+([0-9]+))?$`,
      target: formatNodeName(code, '${2}', '${1}'),
    };
  });
  const prefix = String.raw`^\S+ [A-Z]{2} [0-9]+ \| `;
  return [
    ...regions,
    { pattern: String.raw`^(\S+ [A-Z]{2})  \| `, target: '${1} 01 | ' },
    { pattern: String.raw`^(\S+ [A-Z]{2}) ([0-9]) \| `, target: '${1} 0${2} | ' },
    { pattern: `(?i)(${prefix})(Fusion|GIA)$`, target: '${1}oixCloud ${2}' },
    { pattern: `(?i)(${prefix})(Fusion|GIA) (.+)$`, target: '${1}${3} oixCloud ${2}' },
    { pattern: `(?i)(${prefix}(?:CIA|IXP))$`, target: '${1} oixCloud Optimized' },
    { pattern: `(${prefix}(?!.*oixCloud).+)$`, target: '${1} oixCloud Edge' },
  ];
}
