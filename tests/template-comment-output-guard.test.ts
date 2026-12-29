#!/usr/bin/env node
// P168 批次 9 —— 「模板注释不进产物」（source-only 守卫）。
//
// ⭐ 为什么需要它：
//   Astro 模板里写 `<!-- ... -->` ⇒ 注释**原样进 HTML**（批次 8 实测：单个工具页
//   21 条模板注释 ≈ 2.5 KB，其中一条 ads.txt 说明就 976 B）⇒ 每页凭空多出那几行
//   字节 × 100 页 = 几十 KB ⇒ 直接顶爆 page-size 守卫（批次 8 时余量只剩 456 B）。
//   而「模板词测量」那两把尺**都看不见它**（注释不是可见正文）⇒ 这一整面无人看守。
//   ⇒ 本守卫把「模板里不许写 HTML 注释」钉成一条**可执行的不变量**。
//
// ⚠️ 只卡 `<!-- ... -->` 这一种：
//   `{/* ... */}` **不进产物** —— 实测构建后的工具页里「Preset buttons」
//   「Token estimator」「P168：决策支持区块」等标记串出现 **0 次**
//   ⇒ Astro 把 `{/* */}` 当 JS 表达式求值成 undefined ⇒ 渲染为空。
//   （批次 8 的 note 写「两种模板注释都会渲染」，那半句实测不成立 —— 见 AGENTS.md
//    批次 9 note 的更正。⇒ 卡错形态 = 逼后来人搬 30+ 条**零字节成本**的注释。）
//
// 判据（两条）：
//   ① **源码级**（永远跑）：src/**/*.astro 的**模板区**（frontmatter 之后）不得含 `<!--`
//   ② **产物级**（dist 存在且不比 src 旧时跑）：dist/**/*.html 里 `<!--` 出现 **0** 次
//      —— ⚠️ **陈旧的产物量不出东西**（改完 src 没重建就量 = 量的是上一版）
//      ⇒ 产物比 src 旧 ⇒ 跳过而不是报红。
//
// ⚠️ 产物层不等于源码层：① 挡住「在模板里写注释」，② 挡住「别的路径把注释注进产物」
//   （例如 set:html 塞进去的字符串）⇒ 两条都要。

import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { templateRegion } from './_astro-template-region';

const root = resolve(import.meta.dirname, '..');

function walk(dir: string, ext: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = resolve(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === '_worker.js') continue;
      walk(full, ext, out);
    } else if (entry.name.endsWith(ext)) out.push(full);
  }
  return out;
}

test('P168b9 源码级：.astro 模板区不得含 HTML 注释（它会原样进产物）', () => {
  const files = walk(resolve(root, 'src'), '.astro');
  const violations: string[] = [];
  for (const f of files) {
    const region = templateRegion(readFileSync(f, 'utf8'));
    if (region.includes('<!--')) {
      const rel = f.slice(root.length + 1).replaceAll('\\', '/');
      const line = region.split(/\r?\n/).findIndex((l) => l.includes('<!--')) + 1;
      violations.push(`${rel} (模板区第 ${line} 行附近)`);
    }
  }
  assert.equal(
    violations.length,
    0,
    `模板里出现 HTML 注释（会原样进 HTML ⇒ 每页多出那几行字节）：${violations.length} 处\n` +
      violations.slice(0, 10).map((v) => `  - ${v}`).join('\n') +
      `\n\n说明要写在组件里 ⇒ 挪进 frontmatter 的 // 注释（绝不进产物）。`
  );
});

test('P168b9 产物级：dist/**/*.html 里零 HTML 注释', (t) => {
  const probe = resolve(root, 'dist', 'en', 'about', 'index.html');
  if (!existsSync(probe)) {
    t.skip('dist/ 不存在（无产物可量）');
    return;
  }
  const srcNewest = Math.max(
    ...walk(resolve(root, 'src'), '.astro').map((f) => statSync(f).mtimeMs)
  );
  if (srcNewest > statSync(probe).mtimeMs) {
    t.skip('dist/ 比 src/ 旧（产物是陈的 ⇒ 量它没有意义）⇒ 先重新构建');
    return;
  }
  const violations: string[] = [];
  for (const f of walk(resolve(root, 'dist'), '.html')) {
    const n = (readFileSync(f, 'utf8').match(/<!--/g) ?? []).length;
    if (n > 0) violations.push(`${f.slice(root.length + 1).replaceAll('\\', '/')} (${n} 处)`);
  }
  assert.equal(
    violations.length,
    0,
    `产物 HTML 里出现 HTML 注释：${violations.length} 个页面\n` +
      violations.slice(0, 10).map((v) => `  - ${v}`).join('\n')
  );
});
