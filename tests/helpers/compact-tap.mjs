/**
 * CI 日志压缩 —— 把一个批次的 TAP 输出压成「失败行 + 失败用例详情 + 计数摘要」。
 *
 * 为什么需要它（2026-12-21 实测）：GitHub Actions 把**每一步**的日志硬截断在 ~121KB
 * （实测 12-21 与 11-30 两次运行都切在同一行「ok 155 - Boundary fails excellent (」，
 * 连**绿色**那次都丢了 batch 2–11）⇒ batch 2 起的内容（含 tests/run.mjs 打出的
 * `::error::` 注解）全在截断线之后 ⇒ 红灯只剩一句「Process completed with exit code 1」。
 * ⇒ CI 下只打必要信息（本地仍打全量，调试要细节）。
 *
 * 承重约束：**压缩后必须仍然看得到失败原因**，且压缩后的体量必须**远小于**截断上限
 * ⇒ 两个上限（每个失败用例的行数、整体字符数）都要有，且**上限本身可被测**。
 */

/** 每个失败用例最多保留多少行详情（超出的部分用一行截断标记代替） */
export const MAX_LINES_PER_FAILURE = 60;
/** 压缩结果的总字符上限（远低于 CI 的 ~121KB 截断线） */
export const MAX_CHARS = 64 * 1024;

/** TAP 计数摘要行（# tests / # pass / # fail …） */
const SUMMARY_RE = /^# (tests|suites|pass|fail|cancelled|skipped|todo|duration_ms)\b/;
/** TAP 失败行 */
const FAIL_RE = /^not ok \d+ - /;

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
      if (/^\s/.test(line)) {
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
