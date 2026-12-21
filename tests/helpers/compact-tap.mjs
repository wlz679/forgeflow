/**
 * CI 日志压缩 —— 把一个批次的 TAP 输出压成「失败行 + 失败用例详情 + 计数摘要」，
 * 并把 stderr 压成「头尾各若干行 + 计数」。
 *
 * 为什么需要它（2026-12-21 实测）：GitHub Actions 把**每一步**的日志硬截断在 ~121KB
 * （实测 12-21 与 11-30 两次运行都切在同一行「ok 155 - Boundary fails excellent (」，
 * 连**绿色**那次都丢了 batch 2–11）⇒ batch 2 起的内容（含 tests/run.mjs 打出的
 * `::error::` 注解）全在截断线之后 ⇒ 红灯只剩一句「Process completed with exit code 1」。
 * ⇒ CI 下只打必要信息（本地仍打全量，调试要细节）。
 *
 * 承重约束：**压缩后必须仍然看得到失败原因**，且压缩后的体量必须**远小于**截断上限
 * ⇒ 三个上限（每个失败用例的行数、stderr 的行数、整体字符数）都要有，且**上限本身可被测**。
 */

/** 每个失败用例最多保留多少行详情（超出的部分用一行截断标记代替） */
export const MAX_LINES_PER_FAILURE = 60;
/** stderr 最多保留多少行（头尾各一半） */
export const MAX_STDERR_LINES = 40;
/** stderr 压缩后的字符上限（**单行也可能很大** ⇒ 行数上限不够） */
export const MAX_STDERR_CHARS = 32 * 1024;
/** 压缩结果的总字符上限（远低于 CI 的 ~121KB 截断线） */
export const MAX_CHARS = 64 * 1024;

/** TAP 计数摘要行（# tests / # pass / # fail …） */
const SUMMARY_RE = /^# (tests|suites|pass|fail|cancelled|skipped|todo|duration_ms)\b/;
/** TAP 失败行 */
const FAIL_RE = /^not ok \d+ - /;
/** TAP 的 YAML 块结束标记 */
const YAML_END = '  ...';

/**
 * @param {string} output 一个批次的原始 TAP 输出
 * @param {{maxLinesPerFailure?: number, maxChars?: number}} [opts]
 * @returns {string} 压缩后的输出
 */
export function compactTAP(output, opts = {}) {
  const maxLines = opts.maxLinesPerFailure ?? MAX_LINES_PER_FAILURE;
  const maxChars = opts.maxChars ?? MAX_CHARS;
  const keep = [];
  let inFail = false;
  let failLines = 0;
  for (const line of String(output).split('\n')) {
    if (FAIL_RE.test(line)) {
      inFail = true;
      failLines = 0;
      keep.push(line);
      continue;
    }
    if (inFail) {
      // YAML 块的结束标记 = 块结束；空行也属于块内（真实 TAP 会在块里留空行）
      if (line === YAML_END) {
        keep.push(line);
        inFail = false;
        continue;
      }
      if (line === '' || /^\s/.test(line)) {
        failLines += 1;
        if (failLines <= maxLines) keep.push(line);
        else if (failLines === maxLines + 1) keep.push('  …（该失败用例的输出已截断）');
        continue;
      }
      inFail = false;
    }
    if (SUMMARY_RE.test(line)) keep.push(line);
  }
  let text = keep.join('\n');
  if (text.length > maxChars) text = text.slice(0, maxChars) + '\n…（压缩输出已截断）';
  return text;
}

/**
 * stderr 压缩 —— 头尾各留一半，中间用一行计数标记代替。
 * stderr 不受 compactTAP 约束 ⇒ 一个刷屏的构建输出就能把日志顶过截断线 ⇒ 红灯又变瞎。
 *
 * @param {string} text 原始 stderr
 * @param {{maxLines?: number}} [opts]
 * @returns {string} 压缩后的 stderr
 */
export function compactStderr(text, opts = {}) {
  const maxLines = opts.maxLines ?? MAX_STDERR_LINES;
  const maxChars = opts.maxChars ?? MAX_STDERR_CHARS;
  const lines = String(text).split('\n');
  let out = text;
  if (lines.length > maxLines) {
    const half = Math.floor(maxLines / 2);
    const head = lines.slice(0, half);
    const tail = lines.slice(lines.length - (maxLines - half));
    out = [...head, '…（stderr 中间 ' + (lines.length - maxLines) + ' 行已省略）', ...tail].join('\n');
  }
  // ⚠️ 行数上限不够：**单行**就可能很大 ⇒ 再按字符截断
  if (out.length > maxChars) out = out.slice(0, maxChars) + '\n…（stderr 已截断）';
  return out;
}
