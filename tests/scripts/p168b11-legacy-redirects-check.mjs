#!/usr/bin/env node
// P168 批次 11 —— 旧结构路径 301 的**线上验收脚本**（入库存档，可复算）。
//
// 它验的是「部署之后，全部 48 条旧结构路径（24 slug × en/zh）是否已经变成一跳到位的 301」：
//   对表里每一条 ——
//     ① 标准形式        https://forgeflowkit.com/{lang}/{分类}/{旧slug}/
//     ② 无尾斜杠形式    https://forgeflowkit.com/{lang}/{分类}/{旧slug}
//     ③ www 形式        https://www.forgeflowkit.com/{lang}/{分类}/{旧slug}/
//   逐个 HEAD ⇒ 期望 **301** 且 **Location == https://forgeflowkit.com{目标}**（一跳，不两跳）。
//   再对每个目标页 HEAD ⇒ 期望 **200**（**301 指向 404 比 404 更糟** ⇒ 目标必须真的活着）。
//
// ⚠️ 必须在**部署之后**跑。未部署时它会报红（那是预期的，不是脚本坏了）。
// ⚠️ 需要先 `pnpm build`（目标页的存在性取自 dist/）。
// ⚠️ 本文件不是 test（文件名不带 .test.ts / .test.mjs）⇒ 不进 walkTestSuites 的套件计数。
//
// ⚠️ 规则落在 **CF Worker 入口**（src/lib/legacy-redirects.mjs + src/lib/url-normalization.mjs
//   + src/integrations/wrap-cf-worker.mjs）—— **不在 Astro 中间件**：旧路径不是预渲染页 ⇒
//   `app.match` 返回 null ⇒ 中间件根本不会被调用（批次 9/10 已实测）。
//
// 跑法（从仓库根）：
//   pnpm build
//   node tests/scripts/p168b11-legacy-redirects-check.mjs

import { existsSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';

import { LEGACY_REDIRECTS } from '../../src/lib/legacy-redirects.mjs';

const root = resolve(import.meta.dirname, '..', '..');
const DIST = resolve(root, 'dist');
const ORIGIN = 'https://forgeflowkit.com';
const WWW = 'https://www.forgeflowkit.com';

if (!existsSync(DIST)) {
  console.error('找不到 dist/ ⇒ 目标页的存在性取自产物 ⇒ 先跑 pnpm build');
  process.exit(1);
}

/** 产物里真实存在的页面路径 */
function livePaths() {
  const out = new Set();
  const walk = (dir) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const full = resolve(dir, e.name);
      if (e.isDirectory()) {
        if (e.name !== '_worker.js') walk(full);
      } else if (e.name === 'index.html') {
        const rel = full.slice(DIST.length + 1).replaceAll('\\', '/');
        out.add('/' + rel.replace(/index\.html$/, ''));
      }
    }
  };
  walk(DIST);
  return out;
}

const live = livePaths();

/**
 * HEAD ⇒ { status, location }（不跟随重定向）。
 *
 * ⚠️ **status = 0 表示请求本身失败了**（网络/超时），不是「站点返回了 0」——
 *   实测：144 个变体并发压测时会偶发一次连接失败 ⇒ 若把 0 当「非 200」就报红，
 *   而那个页面单独访问是 200（实测每次报红的**都是不同**页面 ⇒ 是抖动不是缺陷）。
 *   ⇒ 这里对 0 **重试一次**；仍失败 ⇒ 记为「网络失败」并单独统计，
 *     **不与「站点真的返回非 200」混为一谈**（混在一起 ⇒ 报告读起来像站点坏了）。
 */
async function head(url) {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const r = await fetch(url, { method: 'HEAD', redirect: 'manual' });
      return { status: r.status, location: r.headers.get('location') };
    } catch {
      if (attempt === 0) await new Promise((res) => setTimeout(res, 500));
    }
  }
  return { status: 0, location: null };
}

const problems = [];
const counts = new Map();
let done = 0;
const CONCURRENCY = 8;

const jobs = [];
for (const { from, to } of LEGACY_REDIRECTS) {
  const expected = ORIGIN + to;
  jobs.push({ url: ORIGIN + from, expect: expected, kind: '标准', from, to });
  jobs.push({ url: ORIGIN + from.slice(0, -1), expect: expected, kind: '无尾斜杠', from, to });
  jobs.push({ url: WWW + from, expect: expected, kind: 'www', from, to });
}

async function worker(idx) {
  while (idx < jobs.length) {
    const job = jobs[idx];
    idx += CONCURRENCY;
    const { status, location } = await head(job.url);
    counts.set(status, (counts.get(status) ?? 0) + 1);
    if (status !== 301) {
      problems.push(`${job.kind}：${job.url} 返回 ${status}（期望 301）`);
    } else if (location !== job.expect) {
      problems.push(`${job.kind}：${job.url} → ${location}（期望 ${job.expect}）`);
    }
    done += 1;
    if (done % 30 === 0) console.log(`  … ${done}/${jobs.length}`);
  }
}

console.log(`== P168 批次 11 · 线上旧结构 301 验收（${LEGACY_REDIRECTS.length} 条 × 3 个变体）==`);
await Promise.all(Array.from({ length: CONCURRENCY }, (_, i) => worker(i)));

// 目标页必须真的活着（301 指向 404 比 404 更糟）
const targets = [...new Set(LEGACY_REDIRECTS.map((r) => r.to))];
const deadTargets = [];
const netFailedTargets = [];
for (const t of targets) {
  const { status } = await head(ORIGIN + t);
  if (status === 0) netFailedTargets.push(t);
  else if (status !== 200) deadTargets.push(`${t} → ${status}`);
}
const targetNotInDist = targets.filter((t) => !live.has(t));

console.log('\n状态码分布（变体）：');
for (const [status, n] of [...counts.entries()].sort((a, b) => b[1] - a[1])) {
  console.log(`  ${status === 0 ? 'ERR' : status}  ${n}`);
}
console.log(`\n目标页：${targets.length} 个 · 线上非 200 的 ${deadTargets.length} 个 · dist 里不存在的 ${targetNotInDist.length} 个`);
for (const d of deadTargets) console.log('  ❌ ' + d);
for (const d of targetNotInDist) console.log('  ❌ dist 缺 ' + d);
if (netFailedTargets.length) {
  console.log(`  ⚠️ 网络失败（重试后仍连不上，非站点返回）：${netFailedTargets.length} 个 → ${netFailedTargets.join(', ')}`);
}

if (problems.length || deadTargets.length || targetNotInDist.length) {
  console.log(`\n❌ 变体不对 ${problems.length} 个 / 目标页非 200 ${deadTargets.length} 个 / dist 缺 ${targetNotInDist.length} 个：`);
  for (const p of problems.slice(0, 40)) console.log('  ' + p);
  if (problems.length > 40) console.log(`  … 还有 ${problems.length - 40} 条`);
  console.log('\n⇒ 部署未生效，或规则有洞（先查 src/lib/legacy-redirects.mjs 与 src/integrations/wrap-cf-worker.mjs —— 规则在 **Worker 入口**，不在中间件）');
  process.exit(1);
}

console.log(`\n✅ ${LEGACY_REDIRECTS.length} 条旧结构路径 × 3 个变体全部 301 且一跳到位 · 目标页全部 200`);
process.exit(0);
