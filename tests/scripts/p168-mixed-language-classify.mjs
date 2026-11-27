#!/usr/bin/env node
// P168 批次 3 · B3-18 —— **行内中英混排分类器**（可复算工具，**入库**）。
//
// ⭐ 为什么要有它（B3-16 计划里「517 术语型 / 268 变量型」那句话的问题）
//   那句拆解**没有判据、没有脚本** ⇒ 只是「作者说过」⇒ 下一批会照着一个无法复算的数字去修。
//   ⇒ 本工具把「该不该译」变成**可机械判定**的四分类，并给出**逐行清单**。
//
// 口径（**唯一口径**，不要另写一份检测逻辑）：
//   · 行 = zh 产物页静态卡片的一行（**含标题行**；用 tests/scripts/p168-card-text.mjs 的 staticCard）
//   · 混排行 = countCJK(line) > 0 **且** countEnglishWords(line) >= 1
//     （检测函数全部复用 p168-card-text.mjs ⇒ 与 p168-mixed-language-recount.mjs 同一份实现）
//   · 行 ↔ 引擎原文（raw）的对齐：**raw 去掉空行后与 card 逐行 1:1**
//     ⚠️ 实测 100/100 个引擎对齐校验通过
//
// ⭐⭐ 四分类（判据 = 「英文落在哪一层 + 改 locale 够不够」）
//   VAR             —— 变量型：英文全部落在**保留词表**里
//                       （缩写 / 单位 / 月份 / 品牌型号 / 变量名 / 站内已判定保留的词）
//                       ⇒ **不该译**（例：MRR、CAC、units/day、Sep、Claude、GPT 5 Mini、target）
//   TERM_LOCALE     —— 术语型 · **只改 locale 就能修**
//                       该行 raw **有 token**，且行里的英文**全部来自 zh locale 模板的字面部分**
//                       ⇒ 把 zh 模板那部分译掉即可 ⇒ **不动 src/engines/**
//   TERM_ENGINE_TEXT —— 术语型 · **引擎整句**（raw **没有 token**）
//                       ⇒ 引擎压根没吐 token ⇒ locale 里没有对应词条
//                       ⇒ 修法 = 引擎整行 makeToken + locale 加 en/zh 词条 ⇒ **改 src/engines/**
//   TERM_ENGINE_ENUM —— 术语型 · **引擎枚举值**（raw **有 token**，但英文在 token 的 **params 值**里）
//                       例：dscr 的 {"tag":" fails"} · equity_refresh 的 {"crit":"Med"}
//                       ⇒ 改 zh 模板**不够**（模板只能把枚举值原样插出来）
//                       ⇒ 修法 = 引擎按判定分支选不同 code + locale 加中英枚举词条 ⇒ **改 src/engines/**
//
// ⭐ 为什么必须区分 TERM_ENGINE_TEXT / TERM_ENGINE_ENUM（2026-11-27 实测）
//   初版把「有 token ⇒ 只改 locale」当判据 ⇒ 实测 13 行 TERM_LOCALE **全部**要改引擎
//   （英文都在 params 的枚举值里）⇒ 判据必须是「英文是否全部来自 locale 模板字面部分」。
//
// 用法（**必须从仓库根运行**；纯 .mjs ⇒ **不要**加 --import tsx）：
//      node tests/scripts/p168-mixed-language-classify.mjs
//      node tests/scripts/p168-mixed-language-classify.mjs --json
//
// ⭐ --json 的 rows[] schema（**下游台账按这个字段名取数**）：
//      { slug, line, text, kind, code, raw, words, translatable, source_detail }
//      · line  = **卡片行号**（1-based，整数）—— Task 4 台账 { line: number; kind; why } 用它
//      · text  = 卡片行正文（用户看到的渲染文本）
//      · kind  = VAR | TERM_LOCALE | TERM_ENGINE_TEXT | TERM_ENGINE_ENUM
//      · code  = 该行 raw 里的 token code（raw 不是以 $ 开头的整行 token 时为 null）
//      · raw   = 引擎原文（data-calc-output-raw 的那一行）
//      · words / translatable = 该行英文词 / 其中**该译**的词（VAR 行恒为空数组）
//      · source_detail = { from, fromParam, fromTmpl, unknown }（from ∈ keep|engine_text|param|locale|unknown）
//
// ⚠️ 数据源是 dist/（SSR 产物）⇒ 没构建就量不到任何东西（显式 exit 1，不会给假数字）。
// ⚠️ 本文件**不是** test（文件名不带 .test.ts）⇒ 不进 walkTestSuites 的套件计数。
import { existsSync, readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';

import { countCJK, countEnglishWords, staticCard } from './p168-card-text.mjs';
import { TOKENIZED } from './p168-tokenized-engines.mjs';

const ROOT = resolve(import.meta.dirname, '..', '..');
const NL = String.fromCharCode(10);
const Q = String.fromCharCode(34);
const AMP = String.fromCharCode(38);

function englishWords(s) {
  const out = [];
  let run = '';
  for (const ch of String(s)) {
    const c = ch.codePointAt(0);
    const isL = (c >= 65 && c <= 90) || (c >= 97 && c <= 122);
    if (isL) run += ch;
    else { if (run.length >= 3) out.push(run); run = ''; }
  }
  if (run.length >= 3) out.push(run);
  return out;
}
const stripParams = (s) => String(s).replace(/\{[^}]*\}/g, ' ');

/** 从 zh 页 HTML 里取 data-calc-output-raw 的值（引擎原文 · token 形态） */
function rawAttr(html) {
  const key = 'data-calc-output-raw=';
  const i = html.indexOf(key);
  if (i < 0) return null;
  const start = i + key.length + 1;
  let out = '';
  let k = start;
  while (k < html.length) {
    const c = html[k];
    if (c === AMP && html.startsWith('&quot;', k)) { out += Q; k += 6; continue; }
    if (c === Q) break;
    out += c;
    k++;
  }
  return out
    .replace(/&#0?39;/g, "'").replace(/&#34;/g, Q)
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
}

// ── 保留词表（**站内既有口径** + 机械规则）──────────────────────────────
//
// ⭐ 原则：**不另发明「该不该译」的主观判断** ⇒ 复用站内已有的判定结果：
//   ① 站内既有口径：zh locale 的 calc_out.* 值里**已经被判定为保留**的英文词
//      （那些模板是站内审过的 ⇒ 保留是既定决策 ⇒ 本批不动）
//   ② 占位符名（变量名）：不该出现在用户可见文本里
//   ③ 全大写缩写（MRR / CAC / ROI / DSCR / TTL …）
//   ④ 单位（units / day / min / sec / mo / yr …）
//   ⑤ 月份（Jan…Dec / September…）
//   ⑥ 品牌与型号（从 src/data/ai-pricing.json 的 276 个型号名自动提取 + 站内品牌表）
//
// ⚠️ **大小写不敏感**（2026-11-27 实测修正）
//   初版按原样建表（'sep' / 'med'）⇒ 行里的 'Sep' / 'Med' 匹配不上
//   ⇒ 月份名与枚举档位被误判成「该译」⇒ 分类虚高。
//   ⇒ 现在一律**小写归一**后比对。
const UNITS = ['units','unit','day','days','week','weeks','month','months','min','mins','minute','minutes','sec','secs','second','seconds','hour','hours','hr','hrs','yr','yrs','year','years','per','req','reqs','tokens','token','times','call','calls','visit','visits','session','sessions','click','clicks','impression','impressions','query','queries','user','users','seat','seats','message','messages','email','emails','lead','leads','order','orders','item','items','sku','gb','mb','tb','kb','hz','kw','mw','mah','wh','img','image','px','fps','mbps','kbps','ms','us','ns','bit','bits','byte','bytes','sqft','sqm','m2','m3','km','mi','ft','lbs','kg','lb','oz','gal','lt','ml','kwh','score','scores','cad','roi','mrr','arr','ltv','cac','nrr','grr','dscr','ttl','roi'];
const MONTHS = ['jan','feb','mar','apr','may','jun','jul','aug','sep','sept','oct','nov','dec','january','february','march','april','may','june','july','august','september','october','november','december'];
// 词组级保留（**整组保留**：专名 / 缩写组合 / 站内术语）
const KEEP_PHRASES = [
  'Peak Performer', 'Ideal Solopreneur', 'Balanced Grinder', 'Side Hustler', 'Meeting-Heavy Founder',
  'Senior Software Engineer', 'Software Engineer', 'S-Curve', 'SQL', 'Opp', 'Lead', 'Qual',
  'Proposal', 'Nego', 'Closed', 'Very High', 'Newsletter', 'newsletter', 'Content Type',
  'Full-Time', 'Part-Time', 'Contractor', 'Break-Even', 'Key Metrics', 'Key Results',
  'Employee Cost Calculator', 'Meeting Cost Calculator', 'Equity Dilution Calculator',
  'SaaS Pricing Planner', 'Customer Lifetime Value', 'Cap Table', 'Exit Value',
  'Deep Work', 'Shallow Work', 'Async', 'Sync', 'Lever Impact', 'Unit Economics',
  'KB Coverage', 'Industry Benchmark', 'Next Step', 'Target', 'Current',
  // 支付方案名 / 卡组织名（2026-11-27 实测补：'International' 是 Stripe 定价方案名）
  'International', 'Square', 'Visa', 'Mastercard', 'American Express', 'PayPal', 'Wise',
  'Express Checkout', 'Card', 'ACH', 'SEPA', 'Invoice',
];
const BRANDS = ['stripe','openai','anthropic','google','microsoft','azure','aws','amazon','runpod','vastai','midjourney','leonardo','dall','dalle','stability','replicate','perplexity','deepseek','moonshot','zhipu','qwen','mistral','meta','huggingface','vercel','cloudflare','twilio','sendgrid','mailchimp','hubspot','salesforce','shopify','slack','notion','figma','canva','loom','zoom','grammarly','quora','reddit','youtube','tiktok','linkedin','twitter','facebook','instagram','netflix','supabase','firebase','railway','render','digitalocean','namecheap','godaddy','square','visa','mastercard','amex','paypal','wise','payoneer','adyen','worldpay','checkout','authorize','alipay','wechat','unionpay','gopay','razorpay','bitcoin','ethereum','solana','notion','airtable','asana','monday','zapier','gmail','outlook','excel','sheets','powerpoint','quickbooks','xero','plaid','snowflake','datadog','segment','amplitude','mixpanel','posthog','hotjar','zapier'];

function buildKeepList() {
  const keep = new Map(); // 小写词 -> reason
  const add = (w, why) => { const k = String(w).toLowerCase(); if (k && k.length >= 2 && !keep.has(k)) keep.set(k, why); };

  // ① 站内既有口径 + ② 占位符名
  const zh = JSON.parse(readFileSync(resolve(ROOT, 'src/i18n/locales/zh.json'), 'utf8'));
  for (const k of Object.keys(zh)) {
    if (!k.startsWith('calc_out.')) continue;
    const v = String(zh[k]);
    for (const w of englishWords(stripParams(v))) add(w, '站内既有口径：zh locale calc_out.* 已判定保留');
    for (const m of v.matchAll(/\{([^}]*)\}/g)) {
      for (const nm of m[1].split(',')) add(nm.trim().split(':')[0].trim(), '占位符名（变量名）');
    }
  }
  // ④ 单位 ⑤ 月份 ⑥ 品牌
  for (const w of UNITS) add(w, '单位/缩写');
  for (const w of MONTHS) add(w, '月份');
  for (const w of BRANDS) add(w, '品牌');
  // ⑥ 品牌/型号：从 ai-pricing.json 的型号名自动提取（276 个型号 ⇒ 覆盖 Haiku/Gemini/DeepSeek/…）
  const pricingPath = resolve(ROOT, 'src/data/ai-pricing.json');
  if (existsSync(pricingPath)) {
    const j = JSON.parse(readFileSync(pricingPath, 'utf8'));
    const names = new Set();
    (function walk(o) {
      if (Array.isArray(o)) return o.forEach(walk);
      if (o && typeof o === 'object') {
        for (const [k, v] of Object.entries(o)) {
          if ((k === 'name' || k === 'model' || k === 'id') && typeof v === 'string') names.add(v);
          else walk(v);
        }
      }
    })(j);
    for (const n of names) for (const w of englishWords(n)) add(w, '品牌/型号（ai-pricing.json 型号名）');
  }
  return keep;
}
const KEEP = buildKeepList();

/** 该英文词是否「站内保留」（不该译）—— 词组级保留优先 */
function keepWordsFor(line) {
  const keep = new Set();
  for (const p of KEEP_PHRASES) {
    if (line.toLowerCase().includes(p.toLowerCase())) for (const w of englishWords(p)) keep.add(w.toLowerCase());
  }
  return keep;
}
function isKeep(w, keepSet) {
  const lw = String(w).toLowerCase();
  if (keepSet && keepSet.has(lw)) return true;
  if (KEEP.has(lw)) return true;
  // 全大写缩写（≥2 个字母）：MRR / CAC / ROI / DSCR / TTL …
  if (w.length >= 2 && w === w.toUpperCase() && /^[A-Z]+$/.test(w)) return true;
  return false;
}

// ── 英文来源定位（2026-11-27 新增）───────────────────────────────────────
//
// ⭐ 为什么要定位来源：只判「有没有 token」不够
//   · token 的**模板**里的英文 ⇒ 改 zh locale 即可
//   · token 的 **params 值**里的英文（枚举值）⇒ 改 locale 不够（模板只能原样插出来）
//   ⇒ 必须逐词问「这个词是从哪来的」。
const TOKEN_HEAD_RE = /^\$([a-z][a-z0-9_]*(?:\.[a-z][a-z0-9_]*)+)/;

function parseToken(raw) {
  const m = TOKEN_HEAD_RE.exec(raw);
  if (!m) return null;
  const code = m[1];
  let rest = raw.slice(m[0].length);
  let params = {};
  const pm = /^\{([^{}]*)\}/.exec(rest);
  if (pm) {
    try { params = JSON.parse('{' + pm[1] + '}'); } catch { params = {}; }
    rest = rest.slice(pm[0].length);
  }
  let fallback = '';
  if (rest.startsWith('|')) {
    const p2 = rest.indexOf('|', 1);
    fallback = p2 >= 0 ? rest.slice(1, p2) : rest.slice(1);
  }
  return { code, params, fallback };
}

// ── 主流程 ───────────────────────────────────────────────────────────────
if (!existsSync(resolve(ROOT, 'dist', 'zh'))) {
  console.error('⚠️ dist/zh 不存在 ⇒ 先跑 pnpm build:full（本工具测 SSR 产物；没构建就量不到任何东西）');
  process.exit(1);
}

const LOCALES = {
  en: JSON.parse(readFileSync(resolve(ROOT, 'src/i18n/locales/en.json'), 'utf8')),
  zh: JSON.parse(readFileSync(resolve(ROOT, 'src/i18n/locales/zh.json'), 'utf8')),
};

const rows = [];
const alignProblems = [];
for (const it of TOKENIZED) {
  const p = resolve(ROOT, 'dist', 'zh', it.slug, 'index.html');
  if (!existsSync(p)) { alignProblems.push(it.slug + '（缺页）'); continue; }
  const html = readFileSync(p, 'utf8');
  const card = staticCard(html);
  const rawRaw = (rawAttr(html) || '').split(NL);
  const rawLines = rawRaw.filter((x) => x.trim());
  // 对齐不变式：raw（去空行）与 card **等长且 1:1**
  if (rawLines.length !== card.length) {
    alignProblems.push(it.slug + '（raw ' + rawLines.length + ' vs card ' + card.length + '）');
    continue;
  }
  card.forEach((line, i) => {
    if (!(countCJK(line) > 0 && countEnglishWords(line) >= 1)) return;
    const raw = rawLines[i];
    const tok = parseToken(raw);
    const ws = [...new Set(englishWords(line))];
    const keepSet = keepWordsFor(line);
    const translatable = ws.filter((w) => !isKeep(w, keepSet));

    let kind = 'VAR';
    let source = 'keep';
    let sourceDetail = { from: 'keep', fromParam: 0, fromTmpl: 0, unknown: 0 };
    if (translatable.length) {
      if (!tok) {
        kind = 'TERM_ENGINE_TEXT';
        source = 'engine_text';
        // 引擎整句：所有待译词都归因不到 params / 模板 ⇒ 全部算 unknown
        sourceDetail = { from: source, fromParam: 0, fromTmpl: 0, unknown: translatable.length };
      } else {
        // 逐词定位来源
        const paramWords = new Set();
        for (const v of Object.values(tok.params)) {
          for (const w of englishWords(String(v))) paramWords.add(w.toLowerCase());
        }
        const zhTmpl = LOCALES.zh[tok.code];
        const tmplWords = new Set();
        if (typeof zhTmpl === 'string') {
          for (const w of englishWords(stripParams(zhTmpl))) tmplWords.add(w.toLowerCase());
        }
        let fromParam = 0, fromTmpl = 0, unknown = 0;
        for (const w of translatable) {
          const lw = w.toLowerCase();
          if (paramWords.has(lw)) fromParam++;
          else if (tmplWords.has(lw)) fromTmpl++;
          else unknown++;
        }
        if (unknown > 0) { kind = 'TERM_ENGINE_TEXT'; source = 'unknown'; }
        else if (fromParam > 0) { kind = 'TERM_ENGINE_ENUM'; source = 'param'; }
        else { kind = 'TERM_LOCALE'; source = 'locale'; }
        sourceDetail = { from: source, fromParam, fromTmpl, unknown };
      }
    }
    rows.push({
      slug: it.slug,
      // ⭐ line = **卡片行号**（1-based）· text = 卡片行正文
      //   （Task 4 的台账 schema 是 { line: number; kind; why } ⇒ 行号必须是数字）
      line: i + 1,
      text: line,
      kind,
      code: tok ? tok.code : null,
      raw,
      words: ws, translatable,
      source_detail: sourceDetail,
    });
  });
}

const byKind = { VAR: [], TERM_LOCALE: [], TERM_ENGINE_TEXT: [], TERM_ENGINE_ENUM: [] };
for (const r of rows) byKind[r.kind].push(r);

const freq = (kind) => {
  const f = {};
  for (const r of byKind[kind]) for (const w of r.translatable) f[w] = (f[w] || 0) + 1;
  return Object.entries(f).sort((a, b) => b[1] - a[1]);
};
const bySlug = (kind) => {
  const f = {};
  for (const r of byKind[kind]) f[r.slug] = (f[r.slug] || 0) + 1;
  return Object.entries(f).sort((a, b) => b[1] - a[1]);
};
const NEEDS_ENGINE = (r) => r.kind === 'TERM_ENGINE_TEXT' || r.kind === 'TERM_ENGINE_ENUM';

const build = (() => {
  const h = createHash('sha256');
  let maxMtime = 0, files = 0;
  for (const it of TOKENIZED) {
    const p = resolve(ROOT, 'dist', 'zh', it.slug, 'index.html');
    if (!existsSync(p)) continue;
    h.update(it.slug + '|' + createHash('sha256').update(new Uint8Array(readFileSync(p))).digest('hex') + NL);
    files++;
    const mt = statSync(p).mtimeMs;
    if (mt > maxMtime) maxMtime = mt;
  }
  return { stamp: maxMtime ? new Date(maxMtime).toISOString() : '未知', hash: h.digest('hex').slice(0, 12), files };
})();

const engineRows = rows.filter(NEEDS_ENGINE);
const totals = {
  mixed: rows.length,
  VAR: byKind.VAR.length,
  TERM_LOCALE: byKind.TERM_LOCALE.length,
  TERM_ENGINE_TEXT: byKind.TERM_ENGINE_TEXT.length,
  TERM_ENGINE_ENUM: byKind.TERM_ENGINE_ENUM.length,
  needs_engine_lines: engineRows.length,
  needs_engine_engines: new Set(engineRows.map((r) => r.slug)).size,
  locale_only_lines: byKind.TERM_LOCALE.length,
  locale_only_engines: new Set(byKind.TERM_LOCALE.map((r) => r.slug)).size,
};

if (process.argv.includes('--json')) {
  console.log(JSON.stringify({ build, alignProblems, totals, rows }, null, 2));
} else {
  console.log('== 口径：zh 产物页静态卡片（含标题行）· 一行内 countCJK>0 且 countEnglishWords>=1 ==');
  console.log('== 分类：VAR=变量型（不该译）· TERM_LOCALE=只改 locale · TERM_ENGINE_TEXT=引擎整句 · TERM_ENGINE_ENUM=引擎枚举值 ==');
  console.log('');
  console.log('混排行合计 ' + totals.mixed + ' 行');
  console.log('  VAR（变量型 · 不该译） = ' + totals.VAR + ' 行 · ' + bySlug('VAR').length + ' 个引擎');
  console.log('  TERM_LOCALE（只改 zh locale） = ' + totals.TERM_LOCALE + ' 行 · ' + totals.locale_only_engines + ' 个引擎');
  console.log('  TERM_ENGINE_TEXT（引擎整句） = ' + totals.TERM_ENGINE_TEXT + ' 行 · ' + bySlug('TERM_ENGINE_TEXT').length + ' 个引擎');
  console.log('  TERM_ENGINE_ENUM（引擎枚举值） = ' + totals.TERM_ENGINE_ENUM + ' 行 · ' + bySlug('TERM_ENGINE_ENUM').length + ' 个引擎');
  console.log('');
  console.log('⇒ **需改 src/engines/** = ' + totals.needs_engine_lines + ' 行 / ' + totals.needs_engine_engines + ' 个引擎');
  console.log('⇒ **只改 zh locale** = ' + totals.locale_only_lines + ' 行 / ' + totals.locale_only_engines + ' 个引擎');
  console.log('');
  for (const kind of ['TERM_ENGINE_TEXT', 'TERM_ENGINE_ENUM', 'TERM_LOCALE']) {
    console.log('── ' + kind + ' · 词频 top 40 ──');
    for (const [w, c] of freq(kind).slice(0, 40)) console.log('   ' + String(c).padStart(3) + '  ' + w);
    console.log('── ' + kind + ' · 按引擎 ──');
    for (const [s, c] of bySlug(kind).slice(0, 40)) console.log('   ' + String(c).padStart(3) + '  ' + s);
    console.log('');
  }
  console.log('被审计的 dist 构建：构建时间 ' + build.stamp + '（UTC） · 内容哈希 sha256:' + build.hash + '（' + build.files + ' 个 zh 页）');
  console.log('—— 对齐异常 ' + alignProblems.length + ' 个' + (alignProblems.length ? '：' + alignProblems.join('、') : ''));
}
if (alignProblems.length) { console.error('⚠️ 对齐异常 ⇒ 分类不可信（口径变了）⇒ exit 1'); process.exit(1); }
