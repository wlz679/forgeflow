#!/usr/bin/env node
// P168 批次 7 —— 工具正文 token 化的**逐文件体检**（入库存档）。
//
// 为什么需要它
// ------------
// 本批把 5 个 AI 成本工具的正文（10 个文件）里的**手写单价**换成 `{{live*}}` token。
// 验收要能回答三个问题（每个文件）：
//   ① 还剩哪些**手写单价**（`$` + 数字，且没有 K/M/B 后缀）⇒ 必须是 0
//   ② live token 有多少个 / 有没有解析不了的（型号 key 不在数据集里 ⇒ 构建期会炸）
//   ③ en / zh 用的是不是**同一套 token 种类**（改了一边没改另一边 ⇒ zh 页会单独过期）
//
// 跑法（必须从**仓库根**跑）：
//   node --import tsx tests/scripts/p168b7-tool-prose-check.ts <file.md> [file.md ...]
//
// ⚠️ 期望值一律**从数据集现值派生**（本脚本只报「还剩什么」，不写死任何期望值）——
//   纪律与所有价格守卫一致：期望值写死 ⇒ bot 的合法刷新就把 CI 弄红。
//
// Build dependency: none (source-only).

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { resolveLiveTokens } from '../../src/lib/live-price.ts';

/** `$` + 数字；带 K/M/B 后缀的是**聚合支出**（年耗 / 月耗），不是单价 ⇒ 放行 */
const PRICE_RE = /\$[ ]?\d+(?:[.,]\d+)?([KMBkmb])?/g;
const TOKEN_RE = /\{\{(live[A-Za-z]*)(?::([^{}]+))?\}\}/g;

const files = process.argv.slice(2);
if (files.length === 0) {
  console.error('用法：node --import tsx tests/scripts/p168b7-tool-prose-check.ts <file.md> [file.md ...]');
  process.exit(2);
}

interface Report {
  rel: string;
  tokens: number;
  kinds: string[];
  left: string[];
  offenders: string[];
}

const reports: Report[] = [];
for (const rel of files) {
  const src = readFileSync(resolve(rel), 'utf8');
  const offenders: string[] = [];
  src.split(/\r?\n/).forEach((line, i) => {
    for (const m of line.matchAll(PRICE_RE)) {
      if (m[1]) continue;
      offenders.push(`  ${rel}:${i + 1}: ${m[0]}  |  ${line.trim().slice(0, 120)}`);
    }
  });
  const tokens = [...src.matchAll(TOKEN_RE)];
  let resolved = '';
  try {
    resolved = resolveLiveTokens(src);
  } catch (e) {
    resolved = 'THROW ' + (e instanceof Error ? e.message : String(e));
  }
  const left = [...resolved.matchAll(/\{\{live[^}]*\}\}/g)].map((m) => m[0]);
  reports.push({
    rel,
    tokens: tokens.length,
    kinds: [...new Set(tokens.map((m) => m[1]!))].sort(),
    left,
    offenders,
  });
}

let bad = 0;
for (const r of reports) {
  console.log(`\n=== ${r.rel} ===`);
  console.log(`  live token：${r.tokens} 个 · 种类：${r.kinds.join(', ') || '（无）'}`);
  console.log(`  未解析 token：${r.left.length ? r.left.join(', ') : '无'}`);
  if (r.offenders.length) {
    console.log(`  ❌ 剩余手写单价 ${r.offenders.length} 处：`);
    for (const o of r.offenders) console.log(o);
    bad += r.offenders.length;
  } else {
    console.log('  ✔ 没有手写单价');
  }
  if (r.left.length) bad += r.left.length;
}

// en / zh 的 token 种类必须一致（守卫里也有这条，这里提前报）
const byBase = new Map<string, Report[]>();
for (const r of reports) {
  const base = r.rel.replace(/\.zh\.md$/, '.md');
  byBase.set(base, [...(byBase.get(base) ?? []), r]);
}
for (const [base, group] of byBase) {
  if (group.length < 2) continue;
  const [a, b] = group;
  const onlyA = a.kinds.filter((k) => !b.kinds.includes(k));
  const onlyB = b.kinds.filter((k) => !a.kinds.includes(k));
  if (onlyA.length || onlyB.length) {
    console.log(`\n❌ en / zh 的 token 种类不一致（${base}）：仅 en 有 ${onlyA.join(',')} · 仅 zh 有 ${onlyB.join(',')}`);
    bad += 1;
  } else {
    console.log(`\n✔ en / zh token 种类一致（${base}）：${a.kinds.join(', ')}`);
  }
}

if (bad > 0) {
  console.error(`\n❌ ${bad} 处问题（见上）`);
  process.exit(1);
}
console.log('\n✅ 全部文件：无手写单价 · token 全部可解析 · en/zh 种类一致');
