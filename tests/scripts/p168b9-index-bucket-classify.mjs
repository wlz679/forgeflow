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

if (sum !== total) {
  console.error('✗ 桶计数之和不等于总数：' + sum + ' ≠ ' + total);
  process.exit(1);
}
console.log('✓ 桶计数合计 ' + sum + ' == 清单总数 ' + total);
