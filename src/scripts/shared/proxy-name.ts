/**
 * 将地区代码中的英文字母转为区域指示符，TW 按现有展示约定使用萨摩亚旗帜。
 *
 * @preserve
 * @param {string|null} [countryCode] 地区代码；假值使用通用地球图标。
 * @returns {string} 地区旗帜，或缺少代码时的 🌐。
 */
function getFlagEmoji(countryCode?: string | null): string {
  if (!countryCode) return '🌐';
  if (countryCode.toUpperCase() === 'TW') return '🇼🇸';
  return countryCode
    .toUpperCase()
    .replace(/[A-Z]/gu, (char) => String.fromCodePoint(char.charCodeAt(0) + 127397));
}

/**
 * 按统一格式组合地区、序号和线路标签，构建 provider 规则时序号和标签可使用捕获组。
 * @preserve
 * @param {string} countryCode 标准地区代码。
 * @param {string|number} sequence 线路编号或替换表达式。
 * @param {string} detail 运营商和来源标签，空字符串不追加。
 * @returns {string} 节点显示名称或 Mihomo 替换目标。
 */
export function formatNodeName(
  countryCode: string,
  sequence: number | string,
  detail: string,
): string {
  const label = [getFlagEmoji(countryCode), countryCode, String(sequence).padStart(2, '0')].join(
    ' ',
  );
  return [label, detail].filter(Boolean).join(' | ');
}
