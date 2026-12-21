#!/usr/bin/env node
// P168 上线后复审 · 入库快照自检（数字可复算 ⇒ 数字不会悄悄漂）。
//
// 为什么需要它
//   postlaunch-2026-12-17.json 是**手写的实测快照**，postlaunch-export-2026-12-17/ 是**原始导出**
//   ⇒ 两者可能对不上（导出被换 / 工具逻辑被改 / 快照被手改）⇒ CHANGELOG 与 AGENTS 里引用的
//   那些数字会变成假话 —— 这与 `user-value-scores.json` 过期是同一族坑（生成物与真相源脱节）。
//   ⇒ 本脚本重跑工具，断言「快照里的每个数字都出现在工具输出里」⇒ 对不上就 exit 1。
//
// 用法（**必须从仓库根跑**）：node tests/scripts/p168-gsc-snapshot-check.mjs
// ⚠️ 本文件**不是** test（文件名不带 .test.ts）⇒ 不进 walkTestSuites 的套件计数。

import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const ROOT = process.cwd();
const SNAP = 'tests/fixtures/p168-gsc/postlaunch-2026-12-17.json';
const EXPORT_DIR = 'tests/fixtures/p168-gsc/postlaunch-export-2026-12-17';
const TOOL = 'tests/scripts/p168-gsc-prioritize.mjs';

const m = JSON.parse(readFileSync(resolve(ROOT, SNAP), 'utf8')).measurements;

// 期望出现的子串 —— **全部由快照 JSON 生成**（快照是唯一真相源，不手打数字）
const expect = [];
const S = m.siteTotal, Z = m.zhCtr, E = m.enCtr, I = m.indexRate, G = m.engines12, B = m.b35Queries;
expect.push([`${S.clicks} 点击 / ${S.impressions} 展示 / CTR ${S.ctrPct}%`, '站点总量']);
expect.push([`zh：${Z.clicks} 点击 / ${Z.impressions} 展示 ⇒ CTR **${Z.ctrPct}%**`, 'zh CTR']);
expect.push([`en：${E.clicks} 点击 / ${E.impressions} 展示 ⇒ CTR **${E.ctrPct}%**`, 'en CTR']);
expect.push([`索引率 **${I.valuePct}%**（已编入 ${I.indexed} / 未编入 ${I.notIndexed}）`, '末读数索引率']);
expect.push([`合计：点击 ${G.clicks} · 展示 ${G.impressions}`, '12 引擎合计']);
expect.push([`zh 展示 ${G.zhImpressions} · en 展示 ${G.enImpressions}`, '12 引擎分语言']);
expect.push([`本轮解析到 **${B.pinned}** 条`, 'B3-5 查询条数']);
expect.push([`**${m.zhEnRatio.value}×**`, 'zh/en CTR 倍数']);
for (const [reason, v] of Object.entries(m.coverageReasons)) {
  expect.push([`${v.now} × ${reason}`, '覆盖率原因「' + reason + '」']);
}

// 工具把报告写到 tmp/（gitignored）⇒ 全新 checkout 里没有这个目录 ⇒ 先建（否则 CI 第一步就 ENOENT）
mkdirSync(resolve(ROOT, 'tmp'), { recursive: true });

const out = execFileSync(process.execPath, [TOOL], {
  cwd: ROOT,
  encoding: 'utf8',
  env: { ...process.env, GSC_INPUT_DIR: EXPORT_DIR, GSC_REPORT_OUT: 'tmp/gsc-report-snapshot-check.md' },
  maxBuffer: 64 * 1024 * 1024,
});

const bad = expect.filter(([s]) => !out.includes(s));
for (const [s, label] of bad) console.error(`[gsc-snapshot-check] MISMATCH ${label}: 期望「${s}」`);
if (bad.length) {
  console.error(`[gsc-snapshot-check] FAIL: ${bad.length}/${expect.length} 项与入库快照不一致。`);
  console.error(`  可能原因：① 快照被改 ② 原始导出被换 ③ 工具逻辑变了 ④ tests/title-query-alignment-guard.test.ts 的 TARGETS 数量变了（工具从它读 B3-5 查询真相源）⇒ 都要重新复算并更新快照。`);
  process.exit(1);
}
console.log(`[gsc-snapshot-check] PASSED: ${expect.length} 项实测数字与入库快照逐字一致（${SNAP} ← ${EXPORT_DIR}）。`);
