#!/usr/bin/env node
// P168 批次 9 —— URL 规范化的**线上验收脚本**（入库存档，可复算）。
//
// 它验的是「部署之后线上还剩不剩同一个页面的第二个入口」：
//   对**每个活页面**（从 dist 取全量：工具页 + 分类页 + 主题页 + 静态页 × en/zh）
//   构造两个变体 ——
//     ① 无尾部斜杠形式  https://forgeflowkit.com/en/<slug>
//     ② www 形式        https://www.forgeflowkit.com/en/<slug>/
//   逐个 HEAD ⇒ **只要还有一个返回 200，就说明那个页面的第二个入口还活着**
//   （这正是 GSC「备用网页（有适当的规范标记）」那 355 条的成因）。
//
// ⚠️ 必须在**部署之后**跑。未部署时它会报红（那是预期的，不是脚本坏了）。
//   —— 实测 2026-12-29 未部署时：两个变体都返回 200 ⇒ 脚本确实有牙。
// ⚠️ 需要先 `pnpm build`（活页面清单取自 dist/）。
// ⚠️ 本文件不是 test（文件名不带 .test.ts）⇒ 不进 walkTestSuites 的套件计数。
//
// ⚠️ **批次 10（2026-12-29）**：规则已从 Astro 中间件搬到 **CF Worker 入口**
//   （src/lib/url-normalization.mjs + src/integrations/wrap-cf-worker.mjs）——
//   批次 9 把规则写在中间件里，而**预渲染页根本不经过中间件** ⇒ 那两条规则从未执行。
//   ⇒ 本脚本的判定口径不变（变体不得返回 200），但**排错要看新的两处**。
//
// 跑法（从仓库根）：
//   pnpm build
//   node tests/scripts/p168b9-index-normalization-check.mjs
//   node tests/scripts/p168b9-index-normalization-check.mjs --limit 20   # 抽样快跑

import { readdirSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..', '..');
const DIST = resolve(root, 'dist');
const ORIGIN = 'https://forgeflowkit.com';
const WWW = 'https://www.forgeflowkit.com';

const limitArg = process.argv.indexOf('--limit');
const LIMIT = limitArg > -1 ? Number(process.argv[limitArg + 1]) : Infinity;

if (!existsSync(DIST)) {
  console.error('找不到 dist/ ⇒ 活页面清单取自产物 ⇒ 先跑 pnpm build');
  process.exit(1);
}

/** 产物里真实存在的页面路径（工具页 + 分类页 + 主题页 + 静态页） */
function livePaths() {
  const out = [];
  const walk = (dir) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const full = resolve(dir, e.name);
      if (e.isDirectory()) {
        if (e.name !== '_worker.js') walk(full);
      } else if (e.name === 'index.html') {
        const rel = full.slice(DIST.length + 1).replaceAll('\\', '/');
        out.push('/' + rel.replace(/index\.html$/, ''));
      }
    }
  };
  walk(DIST);
  return out.sort();
}

const paths = livePaths();
const variants = [];
for (const p of paths) {
  // 根页 / 语言根不产生「第二入口」（canonical 已自指），跳过以免噪音
  if (p === '/' || !/^\/(en|zh)\//.test(p)) continue;
  variants.push({ url: ORIGIN + p.slice(0, -1), kind: 'no-slash' });
  variants.push({ url: WWW + p, kind: 'www' });
}
const targets = variants.slice(0, LIMIT);

/**
 * HEAD ⇒ 状态码。
 *
 * ⚠️ **status = 0 表示请求本身失败了**（网络/超时），不是「站点返回了 0」。
 *   实测：872 个变体并发压测时会偶发几次连接失败 ⇒ 若把 0 当「200 之外的第二入口」
 *   就会误报；重试一次后仍失败才记 0。
 */
async function head(url) {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const r = await fetch(url, { method: 'HEAD', redirect: 'manual' });
      return r.status;
    } catch {
      if (attempt === 0) await new Promise((res) => setTimeout(res, 500));
    }
  }
  return 0;
}

const counts = new Map();
const alive = [];
let done = 0;
const CONCURRENCY = 8;

async function worker(idx) {
  while (idx < targets.length) {
    const v = targets[idx];
    idx += CONCURRENCY;
    const status = await head(v.url);
    counts.set(status, (counts.get(status) ?? 0) + 1);
    if (status === 200) alive.push(`${v.url}  (${v.kind})`);
    done += 1;
    if (done % 100 === 0) console.log(`  … ${done}/${targets.length}`);
  }
}

console.log(`== P168 批次 9 · 线上 URL 规范化验收（${targets.length} 个变体 · 活页面 ${paths.length} 个）==`);
await Promise.all(Array.from({ length: CONCURRENCY }, (_, i) => worker(i)));

console.log('\n状态码分布：');
for (const [status, n] of [...counts.entries()].sort((a, b) => b[1] - a[1])) {
  console.log(`  ${status === 0 ? 'ERR（网络失败 · 重试后仍连不上 · 非站点返回）' : status}  ${n}`);
}

if (alive.length) {
  console.log(`\n❌ 还有 ${alive.length} 个「同一个页面的第二个入口」返回 200：`);
  for (const a of alive.slice(0, 40)) console.log('  ' + a);
  if (alive.length > 40) console.log(`  … 还有 ${alive.length - 40} 条`);
  console.log('\n⇒ 部署未生效，或规则有洞（先查 src/lib/url-normalization.mjs 与 src/integrations/wrap-cf-worker.mjs —— 批次 10 起规则在 **Worker 入口**，不在中间件了）');
  process.exit(1);
}

console.log('\n✅ 没有变体返回 200 ⇒ 同一个页面只剩一个可访问入口');
process.exit(0);
