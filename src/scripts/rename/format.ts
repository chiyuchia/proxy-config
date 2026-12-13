/**
 * @file 组合节点的地区标签、序号、保留关键词和订阅名。
 * 所有已识别节点使用统一地区标签并固定保留序号。
 */

import { extractRetainKeywords } from './keywords.ts';
import { formatNodeName } from '../shared/proxy-name.ts';

/**
 * 组合地区标签、至少两位序号、内置保留关键词以及订阅名，不修改节点。
 *
 * @preserve
 * @param {string} originalName 原节点名，用于提取关键词。
 * @param {string} countryCode 已识别的标准地区代码。
 * @param {number} sequence 当前分组及地区的序号，从 1 开始。
 * @param {string} label 追加到名称末尾的分组标签或订阅名，空字符串不追加。
 * @returns {string} 格式化后的完整节点名称。
 * @throws {SyntaxError} 内置关键词无法编译为正则时抛出。
 */
export function formatProxyName(
  originalName: string,
  countryCode: string,
  sequence: number,
  label: string,
): string {
  const keywords = extractRetainKeywords(originalName).filter(
    (keyword) => label !== `oixCloud ${keyword.toUpperCase()}`,
  );
  const detail = [...keywords, label].filter(Boolean).join(' ');
  return formatNodeName(countryCode, sequence, detail);
}
