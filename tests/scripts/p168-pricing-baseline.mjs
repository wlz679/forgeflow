/**
 * P168 批次 5（2026-12-22）：**定价数据驱动的 G9 基线自动重钉**。
 *
 * 为什么需要它（实测）：定价 bot 的 PR 自 2026-12-07 起连红 3 周 ⇒ AI 定价数据停更 42 天。
 *   真因 = G9「英文页逐字不变」的基线钉在旧提交 ⇒ 新数据集新增型号 ⇒ 该引擎英文页**合法地**变了
 *   （只有价格与条形图变）⇒ 与基线不等 ⇒ bot PR 合不进去 ⇒ 数据永远不更新。
 *
 * 机制（三条性质，缺一条就退化成「橡皮章」）：
 *   ① **自动重钉**：基线解析到「引入当前定价数据集的那个提交」⇒ 刷新后基线自动前进 ⇒ bot PR 自绿；
 *   ② **人工锚点优先**：人工锚点比数据提交**更新**时以人工为准（人批准过的状态不被自动覆盖）；
 *   ③ **只放行数值变化**：数据刷新若顺带改了**文案/结构** ⇒ 判红 ⇒ 仍要人看一眼。
 *
 * 纯 node 实现（不 import TS）⇒ 既能被 .ts 测试导入，也能被 plain node 脚本用。
 */
import { execSync } from 'node:child_process';

export const PRICING_DATA_FILE = 'src/data/ai-pricing.json';

/**
 * 英文输出**派生自**定价数据集的引擎（= 直接 import `data/ai-pricing.json` 的那些）。
 * ⚠️ 清单不许漂移 ⇒ 由 tests/p168-pricing-baseline-guard.test.ts 从源码 import 反推比对。
 */
export const DATA_DEPENDENT_SLUGS = [
  'solopreneur-openai-token-calculator',
  'solopreneur-gpu-cloud-cost-calculator',
  'solopreneur-ai-training-cost-estimator',
  'solopreneur-gemini-api-cost-calculator',
  'solopreneur-deepseek-api-cost-calculator',
  'solopreneur-ai-image-cost-calculator',
  'solopreneur-claude-api-cost-calculator',
  'solopreneur-ai-api-cost-comparison',
];

/** 跑一条 git 命令；失败返回 null（浅克隆 / 无历史 ⇒ 调用方降级） */
function git(root, args) {
  try {
    return execSync('git ' + args, { cwd: root, encoding: 'utf8', maxBuffer: 1 << 28 }).trim();
  } catch {
    return null;
  }
}

/** 当前工作区里定价数据集的 blob id */
export function pricingDataBlob(root) {
  return git(root, 'hash-object ' + PRICING_DATA_FILE);
}

/**
 * 「引入当前定价数据集的那个提交」—— 它的父提交里还不是这份数据。
 * ⚠️ 取**最新的**那份：数据没变的提交不算（那不是「引入」）。
 * @returns {{sha: string, parentSha: string} | null}
 */
export function pricingDataCommit(root) {
  const blob = pricingDataBlob(root);
  if (!blob) return null;
  const log = git(root, 'log --format=%H -- ' + PRICING_DATA_FILE);
  if (!log) return null;
  for (const sha of log.split('\n')) {
    if (!sha) continue;
    if (git(root, 'rev-parse ' + sha + ':' + PRICING_DATA_FILE) !== blob) continue;
    // ⚠️ 不用 `sha^`：Windows 下 execSync 走 cmd.exe，`^` 是转义符会被吃掉（实测返回它自己）
    const parentSha = (git(root, 'log -1 --format=%P ' + sha) || '').split(' ')[0] || '';
    const parentBlob = parentSha ? git(root, 'rev-parse ' + parentSha + ':' + PRICING_DATA_FILE) : null;
    if (parentBlob !== blob) return { sha, parentSha };
  }
  return null;
}

/** a 是不是 b 的祖先（= a 更旧） */
export function isAncestor(root, a, b) {
  if (!a || !b || a === b) return false;
  try {
    execSync('git merge-base --is-ancestor ' + a + ' ' + b, { cwd: root, stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

/**
 * 取基线 SHA：
 *   · 非数据依赖引擎 ⇒ 原样返回人工锚点（**一个字都不改** ⇒ 92 个引擎的判据完全不变）；
 *   · 数据依赖引擎 ⇒ **人工锚点与数据提交里更新的那个**（人工批准过的状态不被自动覆盖）。
 */
export function resolveBaselineSha(root, slug, pinnedSha) {
  if (!DATA_DEPENDENT_SLUGS.includes(slug)) return pinnedSha;
  const c = pricingDataCommit(root);
  if (!c) return pinnedSha;
  if (!pinnedSha) return c.sha;
  if (pinnedSha === c.sha) return c.sha;
  if (isAncestor(root, pinnedSha, c.sha)) return c.sha; // 数据刷新比人工锚点新 ⇒ 自动重钉
  return pinnedSha; // 人工锚点更新（或分叉）⇒ 以人工为准（保守）
}

/**
 * 掩码：抹掉**数值**差异（数字、条形图）。
 * ⚠️ 条形图要**连同两侧空白**一起折成一个 # —— 条长随价格变 ⇒ 其两侧填充空白随之变。
 * ⚠️ **其余空白必须原样保留** —— 折叠全部空白会把「两个空格 vs 一个空格」的列对齐回归
 *   （正是 D-2/D-3 那两条真实缺陷的形态）误判成「数值变化」放行。
 */
export function maskNumbers(text) {
  return String(text)
    .split('\n')
    .map((l) => l.replace(/\s*[\u2588\u2591]+\s*/g, ' # ').replace(/\d+(?:[.,]\d+)*/g, '#').trim())
    .join('\n');
}

/** 两段文本是否**只**差在数值上 */
export function isNumericOnlyChange(a, b) {
  return maskNumbers(a) === maskNumbers(b);
}

/**
 * 结构性差异（掩码后仍不同的行）—— 数据刷新若出现这种差异 ⇒ 判红。
 * @returns {string[]} 每条形如「第 N 行（非数值变化）："…"」
 */
export function structuralDiffs(oldText, newText) {
  const A = maskNumbers(oldText).split('\n');
  const B = maskNumbers(newText).split('\n');
  const raw = String(newText).split('\n');
  const diffs = [];
  for (let i = 0; i < Math.max(A.length, B.length); i++) {
    if (A[i] !== B[i]) diffs.push('第 ' + (i + 1) + ' 行（非数值变化）：' + JSON.stringify(raw[i] ?? ''));
  }
  return diffs;
}
