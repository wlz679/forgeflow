import { TOKENIZED } from './p168-tokenized-engines.mjs';

const Q=String.fromCharCode(34); const SQ=String.fromCharCode(39); const NL=String.fromCharCode(10); const AMP=String.fromCharCode(38);
/** 已令牌化的引擎（slug, file, alias）—— 真相源在 p168-tokenized-engines.mjs */
export const PILOT = TOKENIZED.map((e) => [e.slug, e.file, e.alias]);
/**
 * 找一个带指定属性标记的元素，返回它的**正文文本**。
 *
 * ⭐ 为什么必须按「引号状态」扫描标签结束位置（2026-11-13 实测踩坑）
 *   属性值里可能有 '>'（例：data-export 里装的是整段结果文本，含 'true ROI >= 100%'）
 *   ⇒ 用 indexOf('>') 找标签结束会**落在属性值里** ⇒ 正文被截断成 '= 100%; ...'。
 *   ⇒ 旧提取器还把整段 #static-results 当卡片 ⇒ 混进按钮文字（保存/复制/导出）。
 *
 * ⭐ 只取 data-history-result 那个元素（卡片正文）⇒ 不含按钮、不含属性值。
 */
function tagEnd(html, lt) {
  let k = lt + 1; let quote = '';
  while (k < html.length) {
    const c = html[k];
    if (quote) { if (c === quote) quote = ''; }
    else if (c === Q || c === SQ) quote = c;
    else if (c === '>') return k;
    k++;
  }
  return -1;
}
export function elementTextByMarker(html, marker) {
  const i = html.indexOf(marker);
  if (i < 0) return null;
  const lt = html.lastIndexOf('<', i);
  if (lt < 0) return null;
  const te = tagEnd(html, lt);
  if (te < 0) return null;
  let nameEnd = lt + 1;
  while (nameEnd < te && html[nameEnd] !== ' ' && html[nameEnd] !== '>') nameEnd++;
  const tagName = html.slice(lt + 1, nameEnd);
  const start = te + 1;
  const close = '<' + '/' + tagName + '>';
  const end = html.indexOf(close, start);
  return html.slice(start, end < 0 ? html.length : end);
}
/** HTML 实体解码（**审计口径必须与浏览器一致**）——
 *  2026-11-26（B3-18）实测：dist 里的卡片正文是 **HTML 转义**文本（例：'S&amp;P 500'）
 *  ⇒ 浏览器渲染出来是 'S&P 500'（用户看到的是对的）
 *  ⇒ 但本工具用正则截取原始文本 ⇒ 'amp' 被 countEnglishWords 当成一个英文词
 *  ⇒ **审计工具把实体残留算成了混排**（虚高）。
 *  ⇒ 判据必须问「用户看到什么」⇒ 截取后先解码实体。
 */
export function decodeEntities(s) {
  return String(s)
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#0?39;/g, "'")
    .replace(/&#34;/g, '"')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&');
}
/**
 * 从 HTML 里取 `data-calc-output-raw` 的值（引擎原文 · token 形态；实体已解码）。
 *
 * ⭐ 为什么提到这里（2026-11-27 复审 M2）
 *   这个提取器此前在 `p168-mixed-language-classify.mjs` 与 `p168-calc-output-audit.mjs`
 *   各抄了一份 ⇒ 仓库里出现第 2–3 份拷贝 ⇒ 与 AGENTS.md「测量口径必须复用、不得另写」相悖。
 *   ⇒ 提到本文件（本仓**唯一**的卡片文本口径出处）⇒ 各脚本共用它。
 */
export function rawAttr(html) {
  const key = 'data-calc-output-raw=';
  const i = html.indexOf(key);
  if (i < 0) return null;
  const start = i + key.length + 1;
  let out = '';
  let k = start;
  while (k < html.length) {
    const c = html[k];
    if (c === AMP && html.startsWith('&quot;', k)) { out += Q; k += 6; continue; }
    if (c === Q) break;
    out += c;
    k++;
  }
  return out
    .replace(/&#0?39;/g, "'").replace(/&#34;/g, Q)
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
}
/** raw 的**非空行**（与 staticCard 的行一一对应） */
export function rawLines(html) {
  const raw = rawAttr(html);
  if (raw === null) return [];
  return raw.split(NL).filter((x) => x.trim());
}
/**
 * 取页面**自带的模板表**（`data-calc-output-templates`）—— 构建时注入的那一份。
 *
 * ⭐ 为什么对齐核对要用它、而不是 locale 文件（2026-11-27 复审 I4）
 *   卡片正文是**用这份模板渲染出来的** ⇒ 用它核对「card[i] 与 raw[i] 对不对得上」才是同源判据；
 *   用 locale 文件核对则会把「locale 改了但没重新构建」误报成对齐异常
 *   ⇒ 而影子沙箱里的 locale 变异场景也必然踩这个坑。
 */
export function cardTemplates(html) {
  const marker = 'data-calc-output-templates="';
  const i = html.indexOf(marker);
  if (i < 0) return null;
  const start = i + marker.length;
  const end = html.indexOf('"', start);
  if (end < 0) return null;
  const raw = html.slice(start, end);
  const named = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0' };
  const decoded = raw.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (m, ent) => {
    if (ent[0] === '#') {
      const code = ent[1] === 'x' || ent[1] === 'X' ? parseInt(ent.slice(2), 16) : parseInt(ent.slice(1), 10);
      return Number.isFinite(code) ? String.fromCharCode(code) : m;
    }
    return named[ent] || m;
  });
  try { return JSON.parse(decoded); } catch { return null; }
}
export function staticCard(html) {
  const body = elementTextByMarker(html, 'data-history-result');
  if (body === null) return [];
  return decodeEntities(body).split(NL).map((s) => s.trim()).filter(Boolean);
}
function hasCJK(s) {
  for (const ch of s) {
    const c = ch.codePointAt(0);
    if (c >= 0x3400 && c <= 0x9fff) return true;
    if (c >= 0xf900 && c <= 0xfaff) return true;
    if (c >= 0x3040 && c <= 0x30ff) return true;
  }
  return false;
}
export function countCJK(s) {
  let n = 0;
  for (const ch of s) {
    const c = ch.codePointAt(0);
    if (c >= 0x3400 && c <= 0x9fff) n++;
    else if (c >= 0xf900 && c <= 0xfaff) n++;
    else if (c >= 0x3040 && c <= 0x30ff) n++;
  }
  return n;
}
export function countEnglishWords(s) {
  let n = 0, run = 0;
  for (const ch of s) {
    const c = ch.codePointAt(0);
    const isLetter = (c >= 65 && c <= 90) || (c >= 97 && c <= 122);
    if (isLetter) { run++; }
    else { if (run >= 3) n++; run = 0; }
  }
  if (run >= 3) n++;
  return n;
}
export function isEnglishLine(line) {
  if (!line) return false;
  if (countCJK(line) > 2) return false;
  return countEnglishWords(line) >= 3;
}
export function hasBareToken(line) { return line.includes('$calc_out.'); }
