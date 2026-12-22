// P168 批次 5（2026-12-22）：**定价数据驱动的 G9 基线自动重钉** —— 回归测试。
//
// 为什么需要它（实测教训）：定价 bot 的 PR 自 2026-12-07 起连红 3 周（12-07 / 12-15 / 12-21）
// ⇒ AI 定价数据停更 42 天。真因 = G9「英文页逐字不变」守卫的基线钉在旧提交 ⇒ 新数据集新增型号
// ⇒ 该引擎英文页**合法地**变了（价格/条形图）⇒ 与基线不等 ⇒ bot PR 合不进去 ⇒ 数据永远不更新。
//
// 本守卫钉住这条机制的三条性质（**不是**钉住「压缩得多小」那种实现细节）：
//   ① **自动重钉**：基线解析到「引入当前定价数据集的那个提交」⇒ 刷新后基线自动前进 ⇒ bot PR 自绿；
//   ② **人工锚点优先**：人工锚点比数据提交**更新**时以人工为准（人工批准过的状态不被自动覆盖）；
//   ③ **只放行数值变化**：数据刷新若顺带改了**文案/结构** ⇒ 判红 ⇒ 仍要人看一眼（否则自动重钉
//      就变成了「凡bot 改动一律放行」的橡皮章）。
//
// source-only：不依赖构建产物。
import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { execSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { relative, resolve } from 'node:path';

import {
  DATA_DEPENDENT_SLUGS,
  PRICING_DATA_FILE,
  isNumericOnlyChange,
  maskNumbers,
  pricingDataBlob,
  pricingDataCommit,
  resolveBaselineSha,
  structuralDiffs,
} from './scripts/p168-pricing-baseline.mjs';
import { baselineStaticExample, measureEnParity, PILOT_FILES } from './scripts/p168-en-page-parity.ts';
import { TOKENIZED } from './scripts/p168-tokenized-engines.mjs';

const root = resolve(import.meta.dirname, '..');

function git(args: string): string {
  return execSync('git ' + args, { cwd: root, encoding: 'utf8' }).trim();
}

/** 父提交 SHA —— ⚠️ 不用 `sha^`：Windows 下 execSync 走 cmd.exe，`^` 是转义符会被吃掉 */
function parentOf(sha: string): string {
  return git('log -1 --format=%P ' + sha).split(' ')[0];
}

test('pricing-baseline: 数据提交解析到「引入当前定价数据集的那个提交」', () => {
  const blob = pricingDataBlob(root);
  assert.ok(blob, '取不到当前定价数据集的 blob');
  assert.equal(blob, git('hash-object ' + PRICING_DATA_FILE), 'blob 与 git hash-object 不一致');
  const c = pricingDataCommit(root);
  assert.ok(c, '解析不出数据提交');
  assert.equal(git('rev-parse ' + c.sha + ':' + PRICING_DATA_FILE), blob, '数据提交的定价文件不是当前内容');
  assert.notEqual(git('rev-parse ' + c.parentSha + ':' + PRICING_DATA_FILE), blob, '数据提交的父提交已有同一份数据（那它就不是「引入」的那次）');
});

test('pricing-baseline: 数据依赖引擎的基线自动重钉（人工锚点更旧时用数据提交）', () => {
  const c = pricingDataCommit(root)!;
  const slug = DATA_DEPENDENT_SLUGS[0];
  assert.equal(resolveBaselineSha(root, slug, c.parentSha), c.sha, '没有自动重钉到数据提交');
});

test('pricing-baseline: 人工锚点更新时以人工为准（不被自动覆盖）', () => {
  const c = pricingDataCommit(root)!;
  const slug = DATA_DEPENDENT_SLUGS[0];
  const head = git('rev-parse HEAD');
  // HEAD 必然比数据提交新（数据提交是历史里的某一刻）⇒ 人工锚点应当胜出
  assert.equal(resolveBaselineSha(root, slug, head), head, '人工锚点没有胜出');
  assert.equal(resolveBaselineSha(root, slug, c.sha), c.sha, '同一个提交应当原样返回');
});

test('pricing-baseline: 非数据依赖引擎的基线不受自动重钉影响', () => {
  const c = pricingDataCommit(root)!;
  const other = TOKENIZED.find((e) => !DATA_DEPENDENT_SLUGS.includes(e.slug))!;
  assert.equal(resolveBaselineSha(root, other.slug, c.parentSha), c.parentSha, '非数据引擎的基线被改了');
});

test('pricing-baseline: 掩码只抹数值（条形图整段折成一个 #）', () => {
  assert.equal(maskNumbers('★ Gemini $35.52 ████'), maskNumbers('★ Gemini $17.76 ██'));
  assert.notEqual(maskNumbers('★ Gemini $35.52'), maskNumbers('★ Gemini $35.52 (per 1M tokens)'));
  assert.ok(isNumericOnlyChange('Input: 1,000 tokens × $0.30/1M', 'Input: 2,000 tokens × $0.60/1M'));
  assert.ok(!isNumericOnlyChange('Cost Comparison (100 reqs/day)', 'Cost Breakdown (100 reqs/day)'));
});

test('pricing-baseline: 纯空白的差异**不算**数值变化（列对齐回归必须被抓到）', () => {
  // D-2/D-3 那两条真实缺陷的形态就是「差 2 个空格」⇒ 折叠全部空白会把它们放过
  assert.ok(!isNumericOnlyChange('Input:  400 tokens × $0.30/1M', 'Input: 400 tokens × $0.30/1M'));
  assert.ok(!isNumericOnlyChange('Output: 500   tokens', 'Output: 500 tokens'));
});

test('pricing-baseline: 结构性差异会被单独报出来（不是被当成数值差异吞掉）', () => {
  const diffs = structuralDiffs('Cost Comparison (100 reqs/day)\nTotal $10', 'Cost Breakdown (100 reqs/day)\nTotal $20');
  assert.equal(diffs.length, 1, '结构性差异没被报出来：' + JSON.stringify(diffs));
  assert.ok(diffs[0].includes('Cost Breakdown'), '差异行内容不对：' + diffs[0]);
  assert.deepEqual(structuralDiffs('Total $10', 'Total $20'), [], '纯数值差异不该被报成结构性');
});

test('pricing-baseline（历史回归）：2026-12-21 那次刷新对 8 个引擎都是纯数值变化', () => {
  // 真事：12-21 的定价刷新新增 Gemini 型号 ⇒ 静态卡片只该变价格/条形图
  // ⇒ 若这条红了，说明「自动重钉」会把一次**结构性**改动当成数据刷新放过去。
  const c = pricingDataCommit(root)!;
  for (const slug of DATA_DEPENDENT_SLUGS) {
    const file = PILOT_FILES[slug];
    const before = baselineStaticExample(file, c.parentSha);
    const after = baselineStaticExample(file, c.sha);
    assert.ok(before !== null && after !== null, slug + '：取不到刷新前后的快照');
    const diffs = structuralDiffs(before!, after!);
    assert.deepEqual(diffs, [], slug + '：这次刷新不是纯数值变化 ⇒ ' + diffs.join(' | '));
  }
});

test('pricing-baseline（负对照 · 真实历史）：结构性改动会被报出来（检测器有牙）', () => {
  // B3-11（f2a9ff4）修了 gemini 的 defaultInputs ⇒ 静态示例多出「Context Caching」段（结构性）
  // ⇒ 同一个检测器必须报出来（否则「自动重钉」就变成了橡皮章）
  const slug = 'solopreneur-gemini-api-cost-calculator';
  const file = PILOT_FILES[slug];
  const before = baselineStaticExample(file, parentOf('f2a9ff4'));
  const after = baselineStaticExample(file, 'f2a9ff4');
  assert.ok(before !== null && after !== null, '取不到 B3-11 前后的快照');
  assert.ok(structuralDiffs(before!, after!).length > 0, 'B3-11 这种结构性改动居然没被报出来 ⇒ 检测器没牙');
});

test('pricing-baseline：数据依赖清单与「真正 import 定价数据集的引擎」一致（不许漂移）', () => {
  const dir = resolve(root, 'src', 'engines');
  const importers: string[] = [];
  const walk = (d: string) => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const full = resolve(d, e.name);
      if (e.isDirectory()) walk(full);
      else if (e.isFile() && e.name.endsWith('.ts')) {
        const src = readFileSync(full, 'utf8');
        // ⚠️ 用 relative() 而不是手写分隔符替换 —— Windows 上的 `replace(root+'\\')` 在 Linux 上不匹配
        if (/from ['"].*data\/ai-pricing\.json['"]/.test(src)) importers.push(relative(root, full).replaceAll('\\', '/'));
      }
    }
  };
  walk(dir);
  const byFile = new Map(TOKENIZED.map((e) => [e.file, e.slug]));
  const expected = importers.map((f) => byFile.get(f)).filter(Boolean).sort();
  assert.deepEqual([...DATA_DEPENDENT_SLUGS].sort(), expected, '数据依赖清单与实际 import 定价数据集的引擎不一致');
});

test('pricing-baseline：CI 必须拉全历史（浅克隆 ⇒ 解析不出数据提交 ⇒ 停更复发）', () => {
  for (const wf of ['ci.yml', 'sync-pricing.yml']) {
    const src = readFileSync(resolve(root, '.github', 'workflows', wf), 'utf8');
    assert.ok(/fetch-depth:\s*0/.test(src), wf + ' 不再拉全历史 ⇒ 自动重钉在 CI 里会失效');
  }
});

test('pricing-baseline：8 个数据依赖引擎当前都无未记录差异（自动重钉后的绿态）', () => {
  const rows = measureEnParity(DATA_DEPENDENT_SLUGS);
  const bad = rows.filter((r) => !r.same && !r.allowed).map((r) => r.slug + '：' + r.diffs.slice(0, 2).join(' | '));
  assert.deepEqual(bad, [], bad.join('\n'));
});
