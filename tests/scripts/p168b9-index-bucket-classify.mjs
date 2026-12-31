#!/usr/bin/env node
// P168 批次 9 —— GSC「未编入索引」URL 清单的**桶归类**（可复算工具）。
//
// 为什么需要它：
//   CHANGELOG / 计划文档 / AGENTS.md 都引用「622 条里 355 条是同一个页面的第二个
//   入口」这个数字 ⇒ 它必须**可复算**，否则只是「作者说过」。
//   ⇒ 清单本身作为 fixture 入库，桶归类的判据写在这里 ⇒ 谁都能重跑复算。
//
// 用法（**必须从仓库根跑**）：
//   pnpm build                                          ← 需要 dist 来判定「活页面」
//   node tests/scripts/p168b9-index-bucket-classify.mjs
//
// ⚠️ 三个坑（都踩过）：
//   ① GSC 表格单元格里混进 Material Icons 私用区字形（U+E14D / U+E89E / U+E8B6）。
//      ⇒ 必须**先剥字形再解析 URL** —— new URL() 会把私用区字符百分号编码成
//        %EE%A2%9E ⇒ 先解析后剥 = 剥不掉（我在这上面白绕了三轮）。
//   ② 归一化 = 补尾部斜杠（无斜杠形式与带斜杠版是**同一个页面**）。
//   ③ 「旧结构路径」的三段式判据（/{lang}/{分类}/{旧slug}/）会把 /{lang}/blog/…
//      也算进去 ⇒ 必须先排掉 blog 桶。
//
// ⚠️ 本文件**不是** test（文件名不带 .test.ts）⇒ 不进 walkTestSuites 的套件计数。
//
// ⚠️ **它是取证工具，不是守卫** —— 输出是**快照口径**：GSC 清单停在 2026-12-25，
//   而「活页面集合」取自**当前** dist ⇒ 站点一长大（新增工具页/主题页）数字就会漂
//   ⇒ **不进 CI**（否则每次加页面都要重钉一个「现状断言」）。
//   ⇒ 想复算「当时那批 URL 怎么归的」就重跑它；数字对不上时先看口径有没有变。

import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..', '..');
const FIXTURE = resolve(root, 'tests/fixtures/p168-gsc/index-url-lists-2026-12-25.json');
const DIST = resolve(root, 'dist');

/** 活页面集合（从构建产物取 —— 产物就是「真正能被访问到」的页面） */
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

const stripGlyphs = (s) => s.replace(/[\uE000-\uF8FF]/g, '');

/** 归一化：取 pathname + 补尾部斜杠 */
function normalize(raw) {
  let p;
  try {
    p = new URL(stripGlyphs(raw)).pathname;
  } catch {
    return null;
  }
  return p !== '/' && !p.endsWith('/') ? p + '/' : p;
}

const isBlog = (p) => p.includes('/blog/') || /^\/(en|zh)\/blog\/?$/.test(p);
const isOldStruct = (p) => /^\/(en|zh)\/[a-z-]+\/[a-z0-9-]+\/$/.test(p);

if (!existsSync(FIXTURE)) {
  console.error('找不到 fixture：' + FIXTURE);
  process.exit(1);
}
if (!existsSync(DIST)) {
  console.error('找不到 dist/ ⇒ 无法判定「活页面」⇒ 先跑 pnpm build');
  process.exit(1);
}

const live = livePaths();
const fx = JSON.parse(readFileSync(FIXTURE, 'utf8'));
const all = [
  ...fx.lists.alternate.map((u) => ['alternate', u]),
  ...fx.lists.crawledNotIndexed.map((u) => ['crawledNotIndexed', u]),
  ...fx.lists.notFound.map((u) => ['notFound', u]),
];

const buckets = { liveDup: 0, blog: 0, oldStruct: 0, spam: 0 };
const liveByBucket = { alternate: 0, crawledNotIndexed: 0, notFound: 0 };
const samples = { oldStruct: [], spam: [] };

for (const [b, u] of all) {
  const p = normalize(u);
  if (p && live.has(p)) {
    buckets.liveDup++;
    liveByBucket[b]++;
  } else if (p && isBlog(p)) {
    buckets.blog++;
  } else if (p && isOldStruct(p)) {
    buckets.oldStruct++;
    if (samples.oldStruct.length < 5) samples.oldStruct.push(p);
  } else {
    buckets.spam++;
    if (samples.spam.length < 8) samples.spam.push(p);
  }
}

const total = all.length;
const sum = Object.values(buckets).reduce((a, b) => a + b, 0);

console.log('清单总数 =', total, '（alternate', fx.lists.alternate.length, '+ crawled', fx.lists.crawledNotIndexed.length, '+ notFound', fx.lists.notFound.length, '）');
console.log('活页面集合 =', live.size);
console.log('');
console.log('| 桶 | 条数 | 含义 |');
console.log('| --- | --- | --- |');
console.log('| liveDup | ' + buckets.liveDup + ' | 去掉 www / 补上尾部斜杠后**就是一个活着的页面** ⇒ 同一页两个入口 |');
console.log('| blog | ' + buckets.blog + ' | P155 的中间件规则已覆盖 |');
console.log('| oldStruct | ' + buckets.oldStruct + ' | 旧结构路径（需历史 slug→新 slug 映射）⇒ 欠账 |');
console.log('| spam | ' + buckets.spam + ' | 站外垃圾链接 ⇒ 修不了 |');
console.log('');
console.log('liveDup 在 GSC 桶里的分布 =', JSON.stringify(liveByBucket));
console.log('oldStruct 样本 =', samples.oldStruct.join(', '));
console.log('spam 样本 =', samples.spam.join(', '));
console.log('');

// ---- P168 批次 13 追加：批次 12/13 的文档里引用的几个数字，必须能从**入库 fixture**复算 ----
// ① 404 桶（notFound）内部的拆分
const nfSplit = { blog: 0, oldStruct: 0, spam: 0 };
for (const [b, u] of all) {
  if (b !== 'notFound') continue;
  const p = normalize(u);
  if (p && isBlog(p)) nfSplit.blog++;
  else if (p && isOldStruct(p)) nfSplit.oldStruct++;
  else nfSplit.spam++;
}
console.log('404 桶（' + fx.lists.notFound.length + '）内部拆分 = blog ' + nfSplit.blog + ' + 旧结构 ' + nfSplit.oldStruct + ' + 垃圾外链 ' + nfSplit.spam + ' = ' + (nfSplit.blog + nfSplit.oldStruct + nfSplit.spam));

// ② 已抓取-未收录里指向活页的 URL 数 ⇒ 去重成「**不同的页**」（同页的 www/无斜杠只算一次）
const cniLiveUrls = [
  ...new Set(
    all
      .filter(([b]) => b === 'crawledNotIndexed')
      .map(([, u]) => normalize(u))
      .filter((p) => p && live.has(p)),
  ),
];
console.log('已抓取-未收录里指向活页：' + liveByBucket.crawledNotIndexed + ' 条 URL ⇒ 去重成 ' + cniLiveUrls.length + ' 个不同的页');

// ③ 页面级真实收录率**上界** = (活页数 − 被抓取未收录的不同页数) / 活页数
//   ⚠️ 分母用「构建页数」（dist 里的 .html 总数）= 文档口径；换成 index.html 计数结论相同（都四舍五入到 87.9%）。
let htmlCount = 0;
const countHtml = (dir) => {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const full = resolve(dir, e.name);
    if (e.isDirectory()) { if (e.name !== '_worker.js') countHtml(full); }
    else if (e.name.endsWith('.html')) htmlCount++;
  }
};
countHtml(DIST);
const rate = (n) => (((n - cniLiveUrls.length) / n) * 100).toFixed(1);
console.log('页面级真实收录率上界 = (' + htmlCount + ' − ' + cniLiveUrls.length + ') / ' + htmlCount + ' = ' + rate(htmlCount) + '%   ← 构建页数口径（文档口径）');
console.log('  （同一算法按 index.html 计数 ' + live.size + ' ⇒ ' + rate(live.size) + '% ⇒ 三种分母结论一致）');

// ④ 未编入 743 的分解 —— 必须用**同一份导出**（覆盖率「严重问题.csv」），不能跨快照相加
const COVERAGE_CSV = resolve(root, 'tests', 'fixtures', 'p168-gsc', 'postlaunch-export-2026-12-17', 'coverage-2026-12-17', '严重问题.csv');
if (existsSync(COVERAGE_CSV)) {
  const rows = readFileSync(COVERAGE_CSV, 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l.trim());
  const head = rows[0].split(',').map((h) => h.trim());
  const countIdx = head.findIndex((h) => /网页/.test(h));
  const parts = [];
  let sum743 = 0;
  for (const r of rows.slice(1)) {
    const cells = r.split(',');
    const name = cells[0].trim();
    const n = Number((cells[countIdx] || '0').replace(/[^0-9]/g, ''));
    if (!Number.isFinite(n)) continue;
    parts.push(name + ' ' + n);
    sum743 += n;
  }
  console.log('未编入 743 的分解（2026-12-17 覆盖率导出 · 同一份数据）= ' + parts.join(' + ') + ' = ' + sum743);
  if (sum743 !== 743) {
    console.error('✗ 覆盖率分解之和 ' + sum743 + ' ≠ 743');
    process.exit(1);
  }
} else {
  console.error('✗ 找不到覆盖率导出 fixture ⇒ 743 的分解复算不出来');
  process.exit(1);
}

// ⑤ 那 53 个「被 Google 抓取过却未收录」的活页，在两个 GSC 窗口里的展示量分布
//   基线窗口 = tests/fixtures/p168-gsc/baseline-export/perf-pages.csv
//   上线后窗口 = tests/fixtures/p168-gsc/postlaunch-export-2026-12-17/网页.csv（2026-11-19 → 12-14）
// ⚠️ shortcut: CSV 按逗号/分号裸切（不解析引号内分隔符）—— 现在这两个 fixture 没有引号内分隔符
//   ⇒ 何时该升级：GSC 导出换成会带引号字段的那版
function readImpressions(file) {
  if (!existsSync(file)) return null;
  const raw = readFileSync(file, 'utf8').replace(/^\uFEFF/, '');
  const rows = raw.split(/\r?\n/).filter((l) => l.trim());
  if (!rows.length) return null;
  const delim = rows[0].includes(';') ? ';' : ',';
  const head = rows[0].split(delim).map((h) => h.trim());
  const urlIdx = head.findIndex((h) => /网页|网址|url/i.test(h));
  const impIdx = head.findIndex((h) => /展示|impression/i.test(h));
  if (urlIdx < 0 || impIdx < 0) return null;
  const map = new Map();
  for (const r of rows.slice(1)) {
    const cells = r.split(delim);
    const cell = (cells[urlIdx] ?? '').trim();
    if (!cell) continue;
    const abs = /^https?:\/\//i.test(cell) ? cell : 'https://forgeflowkit.com' + (cell.startsWith('/') ? cell : '/' + cell);
    const p = normalize(abs);
    const n = Number((cells[impIdx] ?? '0').replace(/[^0-9]/g, ''));
    if (p && Number.isFinite(n)) map.set(p, (map.get(p) || 0) + n);
  }
  return map;
}
const baseImp = readImpressions(resolve(root, 'tests', 'fixtures', 'p168-gsc', 'baseline-export', 'perf-pages.csv'));
const postImp = readImpressions(resolve(root, 'tests', 'fixtures', 'p168-gsc', 'postlaunch-export-2026-12-17', '网页.csv'));
if (baseImp && postImp) {
  let both = 0, baseOnly = 0, postOnly = 0, never = 0;
  const neverList = [];
  for (const p of cniLiveUrls) {
    const b = (baseImp.get(p) || 0) > 0;
    const q = (postImp.get(p) || 0) > 0;
    if (b && q) both++;
    else if (b) baseOnly++;
    else if (q) postOnly++;
    else { never++; neverList.push(p); }
  }
  console.log('那 ' + cniLiveUrls.length + ' 个「被抓取却未收录」的活页在两个 GSC 窗口的展示量：两窗口都有 ' + both + ' · 只在基线 ' + baseOnly + ' · 只在上线后 ' + postOnly + ' · 从未有过 ' + never + ' ⇒ 曾有展示量 ' + (both + baseOnly + postOnly) + ' / ' + cniLiveUrls.length);
  console.log('  从未有过展示量的页 = ' + neverList.join(', '));
} else {
  console.error('✗ 找不到（或解析不了）两个窗口的展示量 fixture ⇒ 45/53 这个数复算不出来');
  process.exit(1);
}

if (sum !== total) {
  console.error('✗ 桶计数之和不等于总数：' + sum + ' ≠ ' + total);
  process.exit(1);
}
console.log('✓ 桶计数合计 ' + sum + ' == 清单总数 ' + total);
