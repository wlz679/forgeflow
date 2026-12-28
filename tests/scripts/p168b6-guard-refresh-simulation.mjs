#!/usr/bin/env node
// P168 批次 6 —— **刷新模拟台子**：证明「bot 的合法刷新不再让 CI 变红」。
//
// 为什么需要它
// ------------
// 本批把 P158 主题页 / P160 引擎 FAQ / P163 图片训练三个**源守卫**与两个
// **build 守卫**里**写死**的期望值改成了**从数据集现值派生**。但「改完还是绿的」
// 只能证明**没把断言改坏**，证明不了「bot 的下一次合法刷新会把 CI 弄红」这件事
// 已经**消失**了 —— 那才是本批的目标。
//
// ⇒ 本台子做一次**真的刷新**：
//   ① 基线：五个守卫全绿
//   ② 改数据集里的三个价（gpt-5 输入 / claude-haiku-4-5 输入 / dalle-3 单张价）
//      —— 这正是 bot 每周会做的事（**合法**变更，不是缺陷注入）
//   ③ 重建 dist（页面上的价格要跟着变，否则 build 守卫看不到变化）
//   ④ **新守卫**（期望值派生）⇒ 必须仍然全绿  ← 本批要证明的那件事
//   ⑤ **旧守卫**（期望值写死，取自 git 的批次 6 父提交）⇒ 必须报红  ← 负对照：
//      证明「写死期望值」这条形态**确实**会被合法刷新撞死（不是假想）
//   ⑥ **让一条过期串变回数据集现值**（gemini-2.5-flash 回到 0.075/0.30）
//      ⇒ 产物里重新出现 '$0.075 / $0.30' 与 '40x cheaper'（这两条都被断言
//      「必须消失」）⇒ 若没有 refresh 防护，这里必红 ⇒ 证明防护是**承重**的
//   ⑦ 还原：数据集逐字节还原（sha256 校验）+ 临时文件删掉 + dist 重建回原状
//
// 跑法（必须从**仓库根**跑）：
//   node tests/scripts/p168b6-guard-refresh-simulation.mjs
//
// ⚠️ 本脚本会**临时改数据集并重建 dist** ⇒ 每个阶段都还原 ⇒ 跑完仓库与跑之前一致
//    （数据集用 sha256 逐字节校验）。
//
// Build dependency: 需要 dist/（脚本自己重建）· 源守卫不需要。

import { readFileSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..', '..');
const DATASET = resolve(ROOT, 'src/data/ai-pricing.json');

/** 本批重新派生期望值的五个守卫 */
const NEW_GUARDS = [
  'tests/topic-live-price-guard.test.ts',
  'tests/engine-faq-live-price-guard.test.ts',
  'tests/image-training-faq-live-price-guard.test.ts',
  'tests/topic-live-price-build-guard.test.ts',
  'tests/engine-faq-live-price-build-guard.test.ts',
];

/**
 * P168 批次 7 的守卫（工具正文价格面 / 台账 / GPU 守卫）—— 期望值同样**全部派生**。
 *
 * ⚠️ 为什么单独一组、**不进负对照**：负对照要的是「同一批守卫的**旧版**（期望值写死）被
 *   合法刷新撞死」⇒ 需要从 PRE_BATCH_SHA 取旧文件；而批次 7 的 tool-prose 守卫在批次 5
 *   引入时**就已经是派生的** ⇒ 它的「旧版」也是绿的 ⇒ 放进负对照会让台子自己变红。
 *   ⇒ 分成两组：**正向**（①②④⑥ 阶段都必须全绿）与**负对照**（⑤ 阶段必须报红）。
 */
const BATCH7_GUARDS = [
  'tests/tool-prose-live-price-guard.test.ts',
  'tests/price-claim-surface-ledger-guard.test.ts',
  'tests/gpu-live-price-guard.test.ts',
];

/** 正向阶段要跑的守卫（期望值派生的全部） */
const DERIVED_GUARDS = [...NEW_GUARDS, ...BATCH7_GUARDS];

/** 「bot 的一次合法刷新」—— 改的是数据集里的价，不是代码 */
const MUTATIONS = [
  {
    label: 'openai/gpt-5 输入价 1.25 → 1.3',
    from: '"gpt-5": {\n          "input": 1.25,',
    to: '"gpt-5": {\n          "input": 1.3,',
  },
  {
    label: 'anthropic/claude-haiku-4-5 输入价 1 → 1.1',
    from: '"claude-haiku-4-5": {\n          "input": 1,',
    to: '"claude-haiku-4-5": {\n          "input": 1.1,',
  },
  {
    label: 'image/dalle-3 单张价 0.08 → 0.09',
    from: '"dalle-3": {\n        "name": "DALL-E 3",\n        "perImage": 0.08,',
    to: '"dalle-3": {\n        "name": "DALL-E 3",\n        "perImage": 0.09,',
  },
];

/**
 * 让**过期串变回现值**的那次变更（阶段 ⑥）。
 *
 * gemini-2.5-flash 回到 0.075/0.30 ⇒ 基准页重新出现：
 *   · 价格 '$0.075 / $0.30'（守卫断言它必须消失）
 *   · 倍数 '40x cheaper'（3.00 / 0.075 = 40；守卫也断言它必须消失）
 * ⇒ 没有 refresh 防护的话，这两个断言必然报红 ⇒ 这一步证明防护是**承重**的。
 */
const STALE_CURRENT_MUTATIONS = [
  {
    label: 'google/gemini-2.5-flash 0.3/2.5 → 0.075/0.3（让过期串变回现值）',
    from: '"gemini-2.5-flash": {\n          "input": 0.3,\n          "output": 2.5,',
    to: '"gemini-2.5-flash": {\n          "input": 0.075,\n          "output": 0.3,',
  },
];

const problems = [];
const tempFiles = [];

const sha = (p) => createHash('sha256').update(readFileSync(p)).digest('hex');

function runGuard(rel) {
  const r = spawnSync(process.execPath, ['--import', 'tsx', '--test', rel], {
    cwd: ROOT,
    encoding: 'utf8',
    env: { ...process.env, RUN_BUILD_TESTS: '1' },
  });
  const out = (r.stdout || '') + (r.stderr || '');
  const pick = (re) => {
    const m = out.match(re);
    return m ? Number(m[1]) : -1;
  };
  return { pass: pick(/# pass (\d+)/), fail: pick(/# fail (\d+)/), code: r.status };
}

function rebuildDist() {
  const r = spawnSync('pnpm', ['exec', 'astro', 'build'], {
    cwd: ROOT,
    encoding: 'utf8',
    shell: process.platform === 'win32',
  });
  if (r.status !== 0) {
    console.log((r.stdout || '').slice(-2000));
    console.log((r.stderr || '').slice(-2000));
  }
  return r.status === 0;
}

/** 把一组变更应用到数据集文本上（锚点必须**唯一命中**，否则抛错） */
function applyMutations(text, mutations) {
  let out = text;
  for (const m of mutations) {
    const hits = out.split(m.from).length - 1;
    if (hits !== 1) throw new Error(`锚点不唯一（命中 ${hits} 次）：${m.label}`);
    out = out.replace(m.from, m.to);
    console.log(`  ↻ ${m.label}`);
  }
  return out;
}

/** 基准页（en）的正文 —— 用来确认「过期串真的回到页面上了」 */
function readBenchmarkPage() {
  const file = resolve(ROOT, 'dist', 'en', 'ai-cost-tools', 'llm-api-cost-optimization-benchmark', 'index.html');
  if (!existsSync(file)) return '';
  return readFileSync(file, 'utf-8')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<svg[\s\S]*?<\/svg>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&[a-z]+;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * 负对照用的**旧守卫**（期望值写死的那一版）—— 从 git 的**指定提交**取。
 *
 * ⚠️ 为什么钉提交而不是用 HEAD：本台子自己进仓库 ⇒ 提交之后 HEAD 就是「已派生」的
 *   那一版 ⇒ 用 HEAD 会把**新守卫**当成旧守卫跑 ⇒ 负对照永远绿 ⇒ 台子自举失效。
 *   ⇒ 钉在「本批改之前」的提交上（批次 6 的父提交）。
 */
const PRE_BATCH_SHA = 'de1a0f0';

function writeOldGuards() {
  for (const rel of NEW_GUARDS) {
    const base = rel.split('/').pop().replace('.test.ts', '');
    const out = resolve(ROOT, 'tests', `p168b6-old-${base}.ts`);
    const r = spawnSync('git', ['show', `${PRE_BATCH_SHA}:${rel}`], { cwd: ROOT, encoding: 'utf8' });
    if (r.status !== 0) throw new Error(`git show ${PRE_BATCH_SHA}:${rel} 失败`);
    writeFileSync(out, r.stdout, 'utf8');
    tempFiles.push(out);
  }
}

function reportGuards(label, rels, expectGreen) {
  console.log(`\n== ${label} ==`);
  for (const rel of rels) {
    const res = runGuard(rel);
    const green = res.fail === 0 && res.pass > 0;
    const ok = expectGreen ? green : !green;
    console.log(
      `  ${ok ? '✔' : '✘'} ${rel} · pass=${res.pass} fail=${res.fail}` +
        `${expectGreen ? '' : '（期望报红）'}`,
    );
    if (!ok) {
      problems.push(
        `${label}：${rel} 的结果与期望不符（pass=${res.pass} fail=${res.fail}，期望 ` +
          `${expectGreen ? '全绿' : '报红'}）`,
      );
    }
  }
}

/**
 * 写数据集 —— **带重试**。
 *
 * ⚠️ 为什么需要：Windows 上 `astro build` 的子进程可能短暂持有 `ai-pricing.json`
 *   ⇒ `writeFileSync` 抛 UNKNOWN / EPERM ⇒ **还原步骤失败 = 仓库停在「模拟过的价格」上**
 *   ⇒ 台子自己的不变量（「跑完仓库与跑之前完全一样」）就破了
 *   （实测 2026-12-28 那一轮就栽在这里：还原崩了，数据集留在 `gpt-5 = 1.3` 的模拟价上）。
 */
async function writeDataset(content) {
  for (let attempt = 1; ; attempt++) {
    try {
      await writeFile(DATASET, content, 'utf8');
      return;
    } catch (err) {
      if (attempt >= 10) throw err;
      await new Promise((r) => setTimeout(r, 300));
    }
  }
}

const original = readFileSync(DATASET);
const originalSha = sha(DATASET);

try {
  // ① 基线
  reportGuards('① 基线（未刷新）· 派生守卫应全绿', DERIVED_GUARDS, true);

  // ② 模拟一次合法刷新
  const mutated = applyMutations(original.toString('utf8'), MUTATIONS);
  await writeDataset(mutated);

  // ③ 重建 dist
  console.log('\n== ③ 重建 dist（页面上的价格要跟着变）==');
  if (!rebuildDist()) problems.push('astro build 失败');
  else console.log('  ✔ build ok');

  // ④ 新守卫：合法刷新后必须仍然全绿
  reportGuards('④ 合法刷新后 · 派生守卫（期望值派生）应仍全绿', DERIVED_GUARDS, true);

  // ⑤ 旧守卫：负对照 —— 写死的期望值必须被这次合法刷新撞死
  writeOldGuards();
  reportGuards(
    '⑤ 负对照 · 旧守卫（期望值写死）应报红',
    tempFiles.map((p) => p.slice(ROOT.length + 1).replace(/\\/g, '/')),
    false,
  );

  // ⑥ 让过期串变回数据集现值 ⇒ 证明 refresh 防护是承重的
  console.log('\n== ⑥ 让过期串变回现值（证明 refresh 防护是承重的）==');
  const staleBack = applyMutations(mutated, STALE_CURRENT_MUTATIONS);
  await writeDataset(staleBack);
  if (!rebuildDist()) {
    problems.push('astro build 失败（过期串回潮阶段）');
  } else {
    const html = readBenchmarkPage();
    for (const needle of ['$0.075 / $0.30', '40x cheaper']) {
      if (html.includes(needle)) {
        console.log(`  ✔ 产物里确实出现了过期串 "${needle}"`);
      } else {
        problems.push(`产物里没有 "${needle}" ⇒ 这一步证明不了防护是承重的`);
      }
    }
    reportGuards('⑥ 过期串变回现值 · 派生守卫（带 refresh 防护）应仍全绿', DERIVED_GUARDS, true);
  }
} finally {
  // ⑦ 还原
  await writeDataset(original);
  for (const p of tempFiles) {
    if (existsSync(p)) rmSync(p);
  }
  if (sha(DATASET) !== originalSha) {
    problems.push('数据集还原后 sha256 与刷新前不一致 ⇒ 仓库没还原干净');
  }
  console.log('\n== ⑦ 还原 ==');
  console.log(`  ${sha(DATASET) === originalSha ? '✔' : '✘'} 数据集 sha256 ${sha(DATASET) === originalSha ? '一致' : '不一致'}`);
  console.log('  ↻ 重建 dist 回原状');
  if (!rebuildDist()) problems.push('还原后的 astro build 失败');
}

if (problems.length) {
  console.log('\n❌ 刷新模拟发现问题：');
  for (const p of problems) console.log('  - ' + p);
  process.exit(1);
}
console.log('\n✅ 刷新模拟通过：合法刷新后新守卫全绿、旧守卫（写死期望值）精确报红、过期串回潮时防护承重');
