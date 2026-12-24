#!/usr/bin/env node
// P158 — editorial content 的价格单一真相源守卫（build-dep）。
//
// 为什么需要 build-dep 版本
// -------------------------
// 源码守卫盯的是「源文件里还有没有手写单价」「token 引用的 key 存不存在」。
// 但**页面最终长什么样**只有产物知道：
//
//   1. **token 必须真的被解析** —— 三个模板里只要有一个漏接解析器，
//      页面就会把 `{{live:openai/gpt-5}}` 原样印给用户。这在源码层看不出来。
//   2. **渲染值必须等于实时数据集的值** —— 解析器写错了（比如把每 1M 的价
//      又乘了一次 1e6），页面会安静地显示一个错得离谱的数字。
//   3. **旧价格必须消失** —— P158 修掉的正是那批已经漂移的价格；
//      产物里还留着它们，就说明页面没真正走到新数据上。
//
// 本守卫直接读 dist/ 的 HTML，断言：
//   · 全站 dist 里没有未解析的 `{{live*}}` token；
//   · 基准页 / 对比页 / guide 页（en + zh）渲染出的价格 == 数据集实时值；
//   · P158 修掉的那批过期价格串在产物里已经消失。
//
// ⚠️ 期望值**从数据集现值派生**（P168 批次 6，见 tests/helpers/derived-price-expectations.ts）：
//    直接读它比对 —— 不调 `live-price.ts` 的导出函数（那会让判据与实现同源）。
//
// Build dependency:
//   - RUN_BUILD_TESTS=1 required (P23b skip-guard pattern)

import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { spawnSync } from 'node:child_process';

import PRICING from '../src/data/ai-pricing.json';
import {
  TOPIC_BENCHMARK_CONTENT,
  TOPIC_COMPARE_CONTENT,
  TOPIC_GUIDE_CONTENT,
} from '../src/data/topic-content.ts';
import { derivedExpected, derivedValuesIn, staleIsCurrent } from './helpers/derived-price-expectations.ts';

const root = resolve(import.meta.dirname, '..');

// P23b: skip cleanly when build-dep gate not set.
if (!process.env.RUN_BUILD_TESTS) {
  process.exit(0);
}

/**
 * 期望的实时价格 —— **从数据集现值派生**（P168 批次 6）。
 *
 * ⚠️ **不再写死价格**：写死一次（哪怕今天是对的）⇒ bot 的下一次**合法**刷新就把
 *   CI 弄红 ⇒ bot PR 卡死 ⇒ **定价数据停更**（11-09 → 12-21 停更 42 天的事故形态）。
 *   ⇒ 这里只写**型号**（钉住「必须出现哪几个型号的价格」），价格由派生器现算。
 *
 *   P158 修掉的漂移（历史事实）：gpt-5 曾写 $2.50/$10.00、gemini-2.5-pro 曾写
 *   $1.25/$5.00、gemini-2.5-flash 曾写 $0.075/$0.30（输出差 8.33×）、claude-sonnet-5
 *   曾写 $3/$15、gemini-3.1-pro 曾写 $2.50/$10、deepseek-v4-flash 曾写 $0.14/$0.28。
 */
const BENCHMARK_ROW_MODELS = [
  'openai/gpt-5',
  'anthropic/claude-sonnet-4-5',
  'google/gemini-2.5-pro',
  'openai/gpt-4o',
  'anthropic/claude-haiku-4-5',
  'deepseek/deepseek-v3',
  'deepseek/deepseek-r1',
  'google/gemini-2.5-flash',
] as const;
const BENCHMARK_ROW_PRICES = BENCHMARK_ROW_MODELS.map((m) => derivedExpected(`{{live:${m}}}`));

const COMPARE_MODELS = [
  'anthropic/claude-sonnet-5',
  'openai/gpt-5',
  'google/gemini-3.1-pro',
  'deepseek/deepseek-v4-flash',
] as const;
const COMPARE_PRICING_CELLS = COMPARE_MODELS.map((m) => derivedExpected(`{{live:${m}}}`));

/** P158 修掉后必须从产物里消失的过期串 */
const STALE_BENCHMARK_PRICES = ['$0.075 / $0.30', '$1.25 / $5.00'];
/**
 * 对比页那 4 格 —— 只留**价格本体**（" per 1M" 是散文，不参与数字比对）。
 *
 * ⚠️ 为什么要截短：产物里那一格是「$X / $Y per 1M (型号)」，过期串若带
 *   " per 1M"，它的数字序列就多出一个 1（"1M" 的 1）⇒ 与现值（只有两个数）
 *   对不上 ⇒ refresh 防护失效 ⇒ bot 的合法刷新会红。
 */
const STALE_COMPARE_CELLS = [
  '$3 / $15',
  '$5 / $15',
  '$2.50 / $10',
  '$0.14 / $0.28',
];
/** 旧文案里那些按旧价格算出来的倍数说法 */
const STALE_RATIO_CLAIMS = ['40x cheaper', '50x cheaper', '10-40x cheaper', '3-7x', '20x pricing differential'];
/**
 * guide 正文里被修掉的旧单价（en / zh 分开 —— zh 用全角括号和「入」）。
 * guide 行的括注是「模型名（单价）」形态，所以括号内的单价必须逐语言断言。
 */
/** guide 正文里带括注单价的那几个型号 + 主力对照型号（价格派生，型号写死） */
const GUIDE_INPUT_MODELS = [
  'google/gemini-2.5-flash',
  'openai/gpt-4o-mini',
  'deepseek/deepseek-v3',
  'anthropic/claude-haiku-4-5',
  'openai/gpt-5',
  'anthropic/claude-sonnet-4-5',
] as const;
const GUIDE_MAIN = 'anthropic/claude-sonnet-4-5';

const GUIDE_EXPECTATIONS: Record<string, { live: string[]; stale: string[] }> = {
  en: {
    live: [
      ...GUIDE_INPUT_MODELS.map((m) => `(${derivedExpected(`{{liveIn:${m}}}`)} in)`),
      `costs ${derivedExpected(`{{liveOut:${GUIDE_MAIN}}}`)}/M vs ${derivedExpected(`{{liveIn:${GUIDE_MAIN}}}`)}/M input`,
    ],
    stale: ['($0.075 in)', '($0.075/$0.30)', 'costs $3.00/M vs $0.30/M input'],
  },
  zh: {
    live: [
      ...GUIDE_INPUT_MODELS.map((m) => `（${derivedExpected(`{{liveIn:${m}}}`)} 入）`),
      `每百万 ${derivedExpected(`{{liveOut:${GUIDE_MAIN}}}`)}，输入仅 ${derivedExpected(`{{liveIn:${GUIDE_MAIN}}}`)}`,
    ],
    stale: ['（$0.075 入）', '（$0.075/$0.30）', '每百万 $3.00，输入仅 $0.30'],
  },
};

// ─────────────────────────────────────────────────────────────
// refresh 防护用的「本页现值」全集
// ─────────────────────────────────────────────────────────────

/** P158 覆盖的两个主题 id（与源守卫一致） */
const LLM_GUIDE_TOPIC = 'llm-api-cost-optimization';
const LLM_COMPARE_TOPIC = 'llm-provider-comparison';

/**
 * 某一页的**现值**全集：把该主题内容里所有 live token 都解析成现值。
 *
 * ⚠️ 这不是「期望值」，只是**判过期串的参照系**：一条过期串若与本页某个现值
 *   数字相同（合法的刷新把旧价带回来了）⇒ 就不该再判它过期 ⇒ 跳过那条断言。
 *   （否则 bot 的合法刷新把 CI 弄红 ⇒ bot PR 卡死 ⇒ 定价数据停更 —— 11-09 → 12-21
 *   停更 42 天的同款形态，只是这次藏在守卫里。）
 *
 * ⚠️ 用**整页**的 token（不是只钉几个型号）：页面上任何一处 live token 都可能
 *   渲染出那条过期串 ⇒ 只钉型号会漏。
 */
function pageValues(content: unknown): string[] {
  return derivedValuesIn(JSON.stringify(content));
}
const BENCHMARK_VALUES = pageValues(TOPIC_BENCHMARK_CONTENT[LLM_GUIDE_TOPIC]);
const COMPARE_VALUES = pageValues(TOPIC_COMPARE_CONTENT[LLM_COMPARE_TOPIC]);
const GUIDE_VALUES = pageValues(TOPIC_GUIDE_CONTENT[LLM_GUIDE_TOPIC]);

/** 价格现值（渲染成 "$…"）—— 判价格类过期串用 */
const prices = (values: string[]): string[] => values.filter((v) => v.startsWith('$'));
/** 倍数现值（渲染成裸数字 / 数字带）—— 判倍数类过期串用 */
const ratios = (values: string[]): string[] => values.filter((v) => !v.startsWith('$'));

const BENCHMARK_PAGES = [
  '/en/ai-cost-tools/llm-api-cost-optimization-benchmark',
  '/zh/ai-cost-tools/llm-api-cost-optimization-benchmark',
];
const COMPARE_PAGES = [
  '/en/ai-cost-tools/llm-provider-comparison-compare',
  '/zh/ai-cost-tools/llm-provider-comparison-compare',
];
const GUIDE_PAGES = [
  '/en/ai-cost-tools/llm-api-cost-optimization-guide',
  '/zh/ai-cost-tools/llm-api-cost-optimization-guide',
];

function ensureBuilt(): void {
  const probe = resolve(root, 'dist', 'en', 'ai-cost-tools', 'index.html');
  if (existsSync(probe)) return;
  console.log('[p158] dist/ missing — running pnpm build...');
  const r = spawnSync('pnpm', ['build'], {
    cwd: root,
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });
  assert.equal(r.status, 0, `pnpm build failed with status ${r.status}`);
}

function readPage(path: string): string {
  for (const rel of [`dist${path}/index.html`, `dist${path}.html`]) {
    const abs = resolve(root, rel);
    if (existsSync(abs)) return readFileSync(abs, 'utf-8');
  }
  assert.fail(`page not found in dist/: ${path}`);
}

function stripTags(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<svg[\s\S]*?<\/svg>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&[a-z]+;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** 递归列出 dist 下的所有 html */
function htmlFiles(dir: string, acc: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) htmlFiles(full, acc);
    else if (entry.endsWith('.html')) acc.push(full);
  }
  return acc;
}

// ---------------------------------------------------------------------------
// 1. 全站没有未解析的 token
// ---------------------------------------------------------------------------

test('P158: no page in dist/ prints an unresolved live token', () => {
  ensureBuilt();
  const offenders: string[] = [];
  for (const file of htmlFiles(resolve(root, 'dist'))) {
    const html = readFileSync(file, 'utf-8');
    const hits = html.match(/\{\{live[^}]*\}\}/g);
    if (hits) offenders.push(`${file.replace(root, '.')}: ${hits.slice(0, 3).join(', ')}`);
  }
  assert.deepEqual(
    offenders,
    [],
    'these pages still print raw {{live*}} tokens — a template is missing the resolver, ' +
      'or the token kind is not implemented',
  );
});

// ---------------------------------------------------------------------------
// 2. 基准页：渲染值 == 数据集实时值
// ---------------------------------------------------------------------------

test('P158: the LLM benchmark page publishes the live dataset prices', () => {
  ensureBuilt();
  for (const page of BENCHMARK_PAGES) {
    const text = stripTags(readPage(page));
    for (const price of BENCHMARK_ROW_PRICES) {
      assert.ok(
        text.includes(price),
        `${page} must publish the live price "${price}" (from src/data/ai-pricing.json, lastUpdated ${(PRICING as any).lastUpdated})`,
      );
    }
  }
});

test('P158: the drifted LLM benchmark prices are gone from the product', () => {
  ensureBuilt();
  for (const page of BENCHMARK_PAGES) {
    const text = stripTags(readPage(page));
    for (const stale of STALE_BENCHMARK_PRICES) {
      // ⚠️ refresh 防护：过期值若又变回数据集的现值（合法变更）⇒ 不该再判它过期
      if (staleIsCurrent(stale, prices(BENCHMARK_VALUES))) continue;
      assert.ok(
        !text.includes(stale),
        `${page} still shows the stale price "${stale}" — the benchmark rows must be rendered from the live dataset`,
      );
    }
    for (const claim of STALE_RATIO_CLAIMS) {
      // ⚠️ 倍数说法是 **live 模板形态**（正文里就是「{{liveRatioIn:…}}x cheaper than …」）
      //   ⇒ 一次合法刷新就能让它变成任意倍数 ⇒ 同样要防护，否则刷新即红。
      if (staleIsCurrent(claim, ratios(BENCHMARK_VALUES))) continue;
      assert.ok(
        !text.includes(claim),
        `${page} still claims "${claim}" — that multiple was computed from the stale prices and must be derived too`,
      );
    }
  }
});

// ---------------------------------------------------------------------------
// 3. 对比页：4 个定价格 == 数据集实时值
// ---------------------------------------------------------------------------

test('P158: the comparison page publishes the live dataset prices', () => {
  ensureBuilt();
  for (const page of COMPARE_PAGES) {
    const text = stripTags(readPage(page));
    for (const price of COMPARE_PRICING_CELLS) {
      assert.ok(text.includes(price), `${page} must publish the live price "${price}"`);
    }
  }
});

test('P158: the drifted comparison pricing cells are gone from the product', () => {
  ensureBuilt();
  for (const page of COMPARE_PAGES) {
    const text = stripTags(readPage(page));
    for (const stale of STALE_COMPARE_CELLS) {
      // ⚠️ refresh 防护（与基准页同一条纪律）
      if (staleIsCurrent(stale, prices(COMPARE_VALUES))) continue;
      assert.ok(
        !text.includes(stale),
        `${page} still shows the stale pricing cell "${stale}" — all four cells were wrong before P158`,
      );
    }
    for (const claim of STALE_RATIO_CLAIMS) {
      // ⚠️ 对比页正文里也有倍数说法（「Nx cheaper」「Nx pricing differential」）
      //   ⇒ 断言必须**落在这个页面**上，否则等于没断言（过期串压根不会出现在基准页）。
      if (staleIsCurrent(claim, ratios(COMPARE_VALUES))) continue;
      assert.ok(
        !text.includes(claim),
        `${page} still claims "${claim}" — that multiple was computed from the stale prices and must be derived too`,
      );
    }
  }
});

// ---------------------------------------------------------------------------
// 4. guide 页：正文单价 == 数据集实时值
// ---------------------------------------------------------------------------

test('P158: the LLM guide page publishes the live dataset prices', () => {
  ensureBuilt();
  for (const page of GUIDE_PAGES) {
    const lang = page.startsWith('/en/') ? 'en' : 'zh';
    const text = stripTags(readPage(page));
    for (const price of GUIDE_EXPECTATIONS[lang].live) {
      assert.ok(text.includes(price), `${page} must publish the live price "${price}"`);
    }
  }
});

test('P158: the drifted guide prices are gone from the product', () => {
  ensureBuilt();
  for (const page of GUIDE_PAGES) {
    const lang = page.startsWith('/en/') ? 'en' : 'zh';
    const text = stripTags(readPage(page));
    for (const stale of GUIDE_EXPECTATIONS[lang].stale) {
      // ⚠️ refresh 防护：guide 行的括注单价是 live 模板形态
      //   （「{{liveIn:…}} in」）⇒ 一次合法刷新就能让它变回旧值 ⇒ 同样要防护。
      if (staleIsCurrent(stale, prices(GUIDE_VALUES))) continue;
      assert.ok(
        !text.includes(stale),
        `${page} still shows the stale price "${stale}" — the guide body must be rendered from the live dataset`,
      );
    }
  }
});

// ---------------------------------------------------------------------------
// 5. 数据集日期必须出现在基准页的 source 行里
// ---------------------------------------------------------------------------

test('P158: the benchmark page states the live dataset date', () => {
  ensureBuilt();
  const date = String((PRICING as any).lastUpdated);
  for (const page of BENCHMARK_PAGES) {
    const text = stripTags(readPage(page));
    assert.ok(
      text.includes(date),
      `${page} must state the live dataset date "${date}" so a reader can tell how fresh the table is`,
    );
  }
});
