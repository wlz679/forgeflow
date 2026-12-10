#!/usr/bin/env node
// P168 B3-18 —— 中英混排**行级**台账 + 守卫（新增未登记混排行即红）。
//
// ⭐ 为什么要有它（B3-15 之后「行内混排」一直没被机械守）
//   B3-15 把「zh 整行英文」清零了，但「一行内中英混排」这个口径一直只是「作者说过」的数字
//   ⇒ 下一批还会照着一个无法复算的数字去修。
//   ⇒ 本台账把混排行逐条登记（slug + 行号 + kind）⇒ 新增一行未登记的混排 ⇒ 立刻红。
//
// ⭐ 台账只登记 **VAR 之外**的行（31 行 / 20 引擎）
//   VAR = 变量型（英文落在**保留词表**里）⇒ **不该译** ⇒ 逐条登记 VAR 会让台账变成噪音。
//   ⇒ 台账 = 31 条（TERM_ENGINE_TEXT 19 + TERM_ENGINE_ENUM 12）—— 本批未修、留给下一批的行。
//
// ⚠️ VAR 行数**不是单调不增量**（VAR_LINES = 706 是「实测现值」，**不是**「上限」）
//   保留词表规则①的输入是 **zh locale 现值** ⇒ 补译一个词会让保留词表**缩**一个词
//   ⇒ VAR 分类随之漂移（本批实测 VAR 681 → 709 → 706）⇒ VAR 行数**变了就红**
//     （涨或跌都要**如实登记并写明原因**；⛔ 不得为了让红变绿而放宽判据）。
//
// ⭐ 三条断言（彼此独立 ⇒ 变异能精确「只红一条」）
//   ① 实测非 VAR 行集合（slug + 行号 + kind **逐条相等**）== 台账集合
//   ② 实测 VAR 行数 == VAR_LINES
//   ③ 实测非 VAR 行数 == NON_VAR_LINES
//   ⚠️ ③ 判的是「**实测**行数 vs 常量」，**不是**「台账条数 vs 常量」
//     ⇒ 删/加台账条目只红 ①（台账变了但实测没变）⇒ 变异隔离成立。
//
// ⭐ 测量口径**不另写一份** —— 本文件只消费分类器（Task 1）的 rows[]
//   （spawn `node tests/scripts/p168-mixed-language-classify.mjs --json` ⇒ 解析 rows[]）
//   ⇒ 守卫与工具共用**一份真相源**；自写更宽的判据必然假阳性（口径宽于工具 ⇒ 判绿是假的）。
//   ⇒ 分类器侧另有「台账核对模式」（--ledger / --ledger-check）可独立输出/校验同一份台账口径。
//
// 用法（**必须从仓库根跑**）：
//   node node_modules/tsx/dist/cli.mjs tests/scripts/p168-mixed-language-ledger.ts
//   node node_modules/tsx/dist/cli.mjs tests/scripts/p168-mixed-language-ledger.ts --emit-ledger
//   ⇒ 退出码 0 = 台账与实测一致 · 1 = 不一致（打印差集）
//
// ⚠️ 本文件**不是** test（文件名不带 .test.ts）⇒ 不进 walkTestSuites 的套件计数。
// ⚠️ 环境变量 P168_DIST_ROOT / P168_LOCALE_DIR 由分类器自己读（本文件继承 env ⇒ 自动生效）。

import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

/**
 * 实测 VAR 行数 —— **实测现值**，不是上限。
 *
 * ⚠️ 涨或跌都要如实登记并写明原因（见文件头「VAR 行数不是单调不增量」）。
 */
export const VAR_LINES = 706;

/**
 * 实测非 VAR 行数 —— 台账的规模基线（只能变小不能变大）。
 *
 * ⚠️ 判的是「**实测**行数」⇒ 台账条目数变化不影响本条断言。
 */
export const NON_VAR_LINES = 31;

export interface LedgerEntry {
  /** 卡片行号（1-based）—— 与分类器 rows[].line 同源 */
  line: number;
  /** 分类：VAR | TERM_LOCALE | TERM_ENGINE_TEXT | TERM_ENGINE_ENUM（台账只登 VAR 之外） */
  kind: string;
  /** 为什么这一行留在台账里（人读说明，不参与判定） */
  why: string;
}

/**
 * P168 B3-18 —— 中英混排**行级**台账（**只能变小不能变大**）。
 *
 * ⭐ 为什么要有它
 *   B3-15 把「zh 整行英文」清零了，但「一行内中英混排」一直没被机械守
 *   ⇒ 下一批还会照着一个无法复算的数字去修。
 *   ⇒ 本台账把混排行逐条登记 ⇒ 新增一行未登记的混排 ⇒ 立刻红。
 *
 * ⭐ 条目按 slug 字典序登记（与分类器 --ledger 输出顺序一致 ⇒ 贴回即可，不产生无谓 diff）。
 *
 * ⚠️ 行号会随卡片结构**漂移** ⇒ 每批修完都要用
 *   `node tests/scripts/p168-mixed-language-classify.mjs --json` 的 rows[] 逐条重算。
 *
 * 📌 与控制器给的表相比**多一条**（实测为准，如实登记）：
 *   `solopreneur-cmp-roi-calculator` L2 / TERM_ENGINE_ENUM ——
 *   控制器给的表里列了 31 条，但逐条核对只列出 30 条（少这一条）；
 *   实测 rows[] 明确有这一行（params 带 verb=climb to · band=Excellent），
 *   且控制器的**总数**（31 = 19 TEXT + 12 ENUM / 20 引擎）与实测一致 ⇒ 是表的**漏列**，不是口径分歧。
 *   ⇒ 按「以实测为准」补入 ⇒ 台账与实测集合相等。
 */
export const MIXED_LEDGER: Record<string, LedgerEntry[]> = {
  'solopreneur-breach-notification-cost-calculator': [
    { line: 2, kind: 'TERM_ENGINE_ENUM', why: 'params 带英文运行时值（verb=drops to/stays at · band=Good）⇒ 与 <h3> Health 行同源 ⇒ 本批遗留' },
  ],
  'solopreneur-cmp-roi-calculator': [
    { line: 2, kind: 'TERM_ENGINE_ENUM', why: 'params 带英文运行时值（verb=climb to · band=Excellent）⇒ 与 <h3> Health 行同源 ⇒ 本批遗留' },
  ],
  'solopreneur-consent-revenue-impact-calculator': [
    { line: 2, kind: 'TERM_ENGINE_ENUM', why: 'params 带英文运行时值（band=Good）⇒ 与 <h3> Health 行同源 ⇒ 本批遗留' },
  ],
  'solopreneur-cost-per-support-ticket-calculator': [
    { line: 2, kind: 'TERM_ENGINE_ENUM', why: 'params 带英文运行时值（band=Good）⇒ 与 <h3> Health 行同源 ⇒ 本批遗留' },
  ],
  'solopreneur-csat-calculator': [
    { line: 2, kind: 'TERM_ENGINE_ENUM', why: 'params 带英文运行时值（band=Excellent）⇒ 与 <h3> Health 行同源 ⇒ 本批遗留' },
  ],
  'solopreneur-deflection-rate-calculator': [
    { line: 2, kind: 'TERM_ENGINE_ENUM', why: 'params 带英文运行时值（band=Excellent）⇒ 与 <h3> Health 行同源 ⇒ 本批遗留' },
  ],
  'solopreneur-dpa-cost-calculator': [
    { line: 2, kind: 'TERM_ENGINE_ENUM', why: 'params 带英文运行时值（verb=drops to · band=Good）⇒ 与 <h3> Health 行同源 ⇒ 本批遗留' },
  ],
  'solopreneur-dsar-cost-calculator': [
    { line: 2, kind: 'TERM_ENGINE_ENUM', why: 'params 带英文运行时值（band=Good）⇒ 与 <h3> Health 行同源 ⇒ 本批遗留' },
  ],
  'solopreneur-first-response-time-calculator': [
    { line: 2, kind: 'TERM_ENGINE_ENUM', why: 'params 带英文运行时值（band=Good）⇒ 与 <h3> Health 行同源 ⇒ 本批遗留' },
  ],
  'solopreneur-freelance-tax-calculator': [
    { line: 1, kind: 'TERM_ENGINE_TEXT', why: '申报身份枚举（SINGLE / Self-Employed, approx）未译 —— 下一批' },
    { line: 7, kind: 'TERM_ENGINE_TEXT', why: '「(single)」未译 —— 下一批' },
    { line: 16, kind: 'TERM_ENGINE_TEXT', why: '「/quarter」未译 —— 该行曾被保留词表规则①降级成 VAR 洗掉，下一批必须手工带上' },
    { line: 45, kind: 'TERM_ENGINE_TEXT', why: '「married」未译 —— 下一批' },
  ],
  'solopreneur-fully-loaded-employee-cost-calculator': [
    { line: 2, kind: 'TERM_ENGINE_ENUM', why: 'params 带英文运行时值（trend=improvement/worsening）⇒ 与 <h3> Health 行同源 ⇒ 本批遗留' },
  ],
  'solopreneur-inventory-turnover-calculator': [
    { line: 5, kind: 'TERM_ENGINE_TEXT', why: '行业基准枚举「general」未译 —— 下一批' },
    { line: 12, kind: 'TERM_ENGINE_TEXT', why: '行业枚举「general」未译 —— 下一批' },
  ],
  'solopreneur-market-size-estimator': [
    { line: 2, kind: 'TERM_ENGINE_TEXT', why: '市场名「US dental clinics」未译 —— 下一批' },
    { line: 3, kind: 'TERM_ENGINE_TEXT', why: '市场阶段「Growing」未译 —— 下一批' },
  ],
  'solopreneur-pipeline-coverage-calculator': [
    { line: 16, kind: 'TERM_ENGINE_TEXT', why: '「good」档位标签未译 —— 下一批' },
    { line: 17, kind: 'TERM_ENGINE_TEXT', why: '「warning」档位标签未译 —— 下一批' },
    { line: 18, kind: 'TERM_ENGINE_TEXT', why: '「good」档位标签未译 —— 下一批' },
  ],
  'solopreneur-quota-attainment-calculator': [
    { line: 17, kind: 'TERM_ENGINE_TEXT', why: '「onTrack」枚举未译 —— 下一批' },
  ],
  'solopreneur-resolution-time-calculator': [
    { line: 2, kind: 'TERM_ENGINE_ENUM', why: 'params 带英文运行时值（band=Excellent）⇒ 与 <h3> Health 行同源 ⇒ 本批遗留' },
  ],
  'solopreneur-revenue-projector': [
    { line: 53, kind: 'TERM_ENGINE_TEXT', why: '「profitable」状态标签未译 —— 下一批' },
    { line: 73, kind: 'TERM_ENGINE_TEXT', why: '「currentMrr」变量名未译 —— 下一批' },
  ],
  'solopreneur-saas-pricing-planner': [
    { line: 50, kind: 'TERM_ENGINE_TEXT', why: '定价模型名「Flat-Rate」未译 —— 下一批' },
    { line: 52, kind: 'TERM_ENGINE_TEXT', why: '定价模型名「Tiered」未译 —— 下一批' },
    { line: 54, kind: 'TERM_ENGINE_TEXT', why: '定价模型名「Usage-Based」未译 —— 下一批' },
    { line: 56, kind: 'TERM_ENGINE_TEXT', why: '定价模型名「Freemium」未译 —— 下一批' },
  ],
  'solopreneur-time-to-productivity-calculator': [
    { line: 2, kind: 'TERM_ENGINE_ENUM', why: 'params 带英文运行时值（band=Good）⇒ 与 <h3> Health 行同源 ⇒ 本批遗留' },
  ],
  'solopreneur-time-value-calculator': [
    { line: 18, kind: 'TERM_ENGINE_TEXT', why: '「30 min refocus」未译（英文单位短语）—— 下一批' },
  ],
};

const CLASSIFIER_REL = 'tests/scripts/p168-mixed-language-classify.mjs';

/** 分类器输出的行（只取本守卫需要的字段） */
export interface MeasuredRow {
  slug: string;
  line: number;
  kind: string;
}

/**
 * 仓库根 —— 从脚本所在目录**向上找**（package.json + 分类器同时存在）。
 *
 * ⭐ 为什么向上找而不是固定 '..'/'..'
 *   本文件要被**影子副本**跑（变异台子在 tmp/ 里改副本 ⇒ 不碰仓库文件）
 *   ⇒ 固定路径会让影子副本指向错误的数据源 ⇒ 变异会改到仓库本体。
 */
export function findRepoRoot(start: string): string {
  let dir = resolve(start);
  for (let i = 0; i < 10; i++) {
    if (existsSync(resolve(dir, 'package.json')) && existsSync(resolve(dir, CLASSIFIER_REL))) return dir;
    const parent = dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return resolve(start, '..', '..');
}

/**
 * 实测 —— **只消费分类器的 rows[]**（不另写一份判据）。
 *
 * ⚠️ 分类器 exit 1（对齐异常 / 缺产物）⇒ 本守卫必须**红**且**不报任何数字**
 *   （对齐异常时分类器不输出 JSON ⇒ 拿不到数字 ⇒ 宁可红，不要假绿）。
 */
export function measure(root: string): MeasuredRow[] {
  const out = execFileSync(process.execPath, [resolve(root, CLASSIFIER_REL), '--json'], {
    cwd: root,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });
  const j = JSON.parse(out);
  if (!Array.isArray(j.rows)) throw new Error('分类器输出里没有 rows[] ⇒ 口径变了');
  return j.rows as MeasuredRow[];
}

/** 行级键（slug + 行号 + kind 逐条相等） */
export function rowKey(slug: string, line: number, kind: string): string {
  return slug + '|' + line + '|' + kind;
}

/** 台账展平（逐条 slug+行号+kind） */
export function flattenLedger(ledger: Record<string, LedgerEntry[]>): { key: string; slug: string; line: number; kind: string }[] {
  const out: { key: string; slug: string; line: number; kind: string }[] = [];
  for (const slug of Object.keys(ledger)) {
    for (const e of ledger[slug]) {
      out.push({ key: rowKey(slug, e.line, e.kind), slug, line: e.line, kind: e.kind });
    }
  }
  return out.sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
}

/** 三条断言的判定结果 */
export interface Verdict {
  /** 断言编号（1/2/3） */
  n: number;
  /** 断言的人读描述 */
  what: string;
  ok: boolean;
  /** 不一致时的细节（人读） */
  detail: string[];
}

/**
 * 三条断言 —— 彼此独立 ⇒ 变异能精确「只红一条」。
 *
 * ① 集合相等（实测非 VAR 行 vs 台账）· ② VAR 行数 · ③ 非 VAR 行数
 */
export function judge(rows: MeasuredRow[], ledger: Record<string, LedgerEntry[]>, varLines: number, nonVarLines: number): Verdict[] {
  const measuredVar = rows.filter((r) => r.kind === 'VAR');
  const measuredNonVar = rows.filter((r) => r.kind !== 'VAR');

  const measuredKeys = new Set(measuredNonVar.map((r) => rowKey(r.slug, r.line, r.kind)));
  const ledgerRows = flattenLedger(ledger);
  const ledgerKeys = new Set(ledgerRows.map((r) => r.key));

  const missing = [...measuredKeys].filter((k) => !ledgerKeys.has(k)).sort();  // 实测有、台账无
  const extra = [...ledgerKeys].filter((k) => !measuredKeys.has(k)).sort();    // 台账有、实测无

  const v1: Verdict = {
    n: 1,
    what: '实测非 VAR 行集合 == 台账集合（slug + 行号 + kind 逐条相等）',
    ok: missing.length === 0 && extra.length === 0,
    detail: [
      '实测非 VAR 行 ' + measuredNonVar.length + ' 行 / ' + new Set(measuredNonVar.map((r) => r.slug)).size + ' 引擎 · 台账 ' + ledgerRows.length + ' 条 / ' + Object.keys(ledger).length + ' 引擎',
      ...missing.map((k) => '未登记（实测有、台账无）：' + k),
      ...extra.map((k) => '已不存在（台账有、实测无）：' + k),
    ],
  };

  const v2: Verdict = {
    n: 2,
    what: '实测 VAR 行数 == VAR_LINES',
    ok: measuredVar.length === varLines,
    // ⚠️ 不一致时**点名「变了」**（涨或跌都要如实登记并写明原因）——
    //   VAR 行数不是单调不增量（保留词表规则①的输入是 zh locale 现值）⇒ 涨跌都要有人解释。
    detail: [
      '实测 VAR ' + measuredVar.length + ' 行 · 台账常量 VAR_LINES ' + varLines + ' 行',
      ...(measuredVar.length === varLines ? [] : [
        'VAR 行数变了：实测 ' + measuredVar.length + ' vs 台账 ' + varLines +
        '（' + (measuredVar.length > varLines ? '涨了 ' + (measuredVar.length - varLines) + ' 行' : '跌了 ' + (varLines - measuredVar.length) + ' 行') +
        ' ⇒ 涨或跌都要**如实登记并写明原因**；⛔ 不得为了让红变绿而放宽判据）',
      ]),
    ],
  };

  const v3: Verdict = {
    n: 3,
    what: '实测非 VAR 行数 == NON_VAR_LINES',
    ok: measuredNonVar.length === nonVarLines,
    detail: [
      '实测非 VAR ' + measuredNonVar.length + ' 行 · 台账常量 NON_VAR_LINES ' + nonVarLines + ' 行',
      ...(measuredNonVar.length === nonVarLines ? [] : [
        '非 VAR 行数变了：实测 ' + measuredNonVar.length + ' vs 台账 ' + nonVarLines +
        ' ⇒ 台账**只能变小不能变大**（多出来的行必须登记，少掉的行可以销账）',
      ]),
    ],
  };

  return [v1, v2, v3];
}

// ── CLI ────────────────────────────────────────────────────────────────
function isCli(): boolean {
  const self = resolve(import.meta.dirname, 'p168-mixed-language-ledger.ts');
  return resolve(process.argv[1] ?? '') === self;
}

function emitLedgerJson(): void {
  const bySlug: Record<string, { line: number; kind: string }[]> = {};
  for (const slug of Object.keys(MIXED_LEDGER).sort()) {
    bySlug[slug] = MIXED_LEDGER[slug]
      .map((e) => ({ line: e.line, kind: e.kind }))
      .sort((a, b) => a.line - b.line);
  }
  console.log(JSON.stringify({
    var_lines: VAR_LINES,
    non_var_lines: NON_VAR_LINES,
    ledger: bySlug,
  }, null, 2));
}

function main(): void {
  if (process.argv.includes('--emit-ledger')) {
    emitLedgerJson();
    return;
  }
  const root = findRepoRoot(import.meta.dirname);
  console.log('== P168 B3-18 中英混排行级台账守卫 ==');
  console.log('仓库根：' + root);
  console.log('测量来源：' + CLASSIFIER_REL + ' --json（rows[]）—— 与分类器同一份判据');
  let rows: MeasuredRow[];
  try {
    rows = measure(root);
  } catch (e) {
    console.error('⚠️ 测量失败 ⇒ **不报任何数字**（退出码 1）：' + (e instanceof Error ? e.message : String(e)));
    process.exit(1);
  }
  const byKind: Record<string, number> = {};
  for (const r of rows) byKind[r.kind] = (byKind[r.kind] || 0) + 1;
  console.log('实测：混排行 ' + rows.length + ' = VAR ' + (byKind.VAR || 0) + ' + TERM_LOCALE ' + (byKind.TERM_LOCALE || 0) + ' + TERM_ENGINE_TEXT ' + (byKind.TERM_ENGINE_TEXT || 0) + ' + TERM_ENGINE_ENUM ' + (byKind.TERM_ENGINE_ENUM || 0));
  console.log('');

  const verdicts = judge(rows, MIXED_LEDGER, VAR_LINES, NON_VAR_LINES);
  let red = 0;
  for (const v of verdicts) {
    const mark = v.ok ? '✅' : '❌';
    if (!v.ok) red++;
    console.log(mark + ' 断言 ' + v.n + ' · ' + v.what);
    for (const d of v.detail) console.log('     ' + d);
  }
  console.log('');
  console.log(red === 0
    ? 'ALL OK · 3 条断言全绿（台账 ' + flattenLedger(MIXED_LEDGER).length + ' 条）'
    : 'NOT YET · ' + red + ' 条断言红');
  process.exitCode = red === 0 ? 0 : 1;
}

if (isCli()) main();
