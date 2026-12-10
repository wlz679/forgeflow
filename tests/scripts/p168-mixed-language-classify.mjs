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
//     ⚠️ **加厚后**（2026-11-27 复审 I4）：不只比**长度**，还逐行核对**内容**
//       (a) raw[i] 的 token code 的 zh 模板**字面片段**必须出现在 card[i]
//       (b) 该模板**引用到的** params 的**数值**必须出现在 card[i]
//     ⇒ 能发现「行数不变但内容错位」（如两行对调）⇒ 该情形 **exit 1 且不输出任何数字**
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
// ⭐⭐⭐ 口径告警（2026-11-27 复审 I1）—— **TERM_LOCALE = 0 不等于「locale 是干净的」**
//   保留词表规则①（zh locale 的 calc_out.* 值里的英文词一律算「站内保留」）
//   ⇒ **模板字面部分的英文永远进不了 translatable** ⇒ fromTmpl 恒 0
//   ⇒ **TERM_LOCALE 分支在当前规则下不可达** ⇒ TERM_LOCALE = 0 是**结构性的**，不是巧合。
//   ⇒ 所以结论要降级表述：**本工具结构上测不出 locale 侧债务**；
//     「需改 src/engines/** = 102 行 / 36 引擎」是**下限**，不是上限。
//   ⇒ locale 侧残留英文（例：brrrr 的「Rental Yield 计算器」· activation_rate 的「aha 时刻」
//     · content_marketing_roi 的「first-touch/last-touch/linear」· ai_image_cost 的「logo」）
//     **只登记不修**（超出本批授权的 83 行）⇒ 清单见 LOCALE_DEBT 常量与人读汇总输出。
//
// 用法（**必须从仓库根运行**；纯 .mjs ⇒ **不要**加 --import tsx）：
//      node tests/scripts/p168-mixed-language-classify.mjs
//      node tests/scripts/p168-mixed-language-classify.mjs --json
//      node tests/scripts/p168-mixed-language-classify.mjs --ledger            # 输出实测台账
//      node tests/scripts/p168-mixed-language-classify.mjs --ledger-check=<f>  # 核对一份台账文件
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
// ⚠️ **对齐异常时不输出任何数字**（2026-11-27 复审 C1）—— 只打印问题清单 ⇒ exit 1。
//
import { existsSync, readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';

import { countCJK, countEnglishWords, staticCard, rawLines as rawLinesOf, cardTemplates } from './p168-card-text.mjs';
import { TOKENIZED } from './p168-tokenized-engines.mjs';

const ROOT = resolve(import.meta.dirname, '..', '..');
// ── 覆盖入口（**给变异台子用**：让它改影子副本，不碰仓库）─────────────────
//
// ⭐ 为什么要有（2026-11-27 复审 ⚠️6）
//   变异台子必须在**影子沙箱**里改 locale / dist ⇒ 才不会写坏仓库（且还原可校验 sha256）。
//   ⇒ 本工具支持把数据源指到影子副本：
//      node tests/scripts/p168-mixed-language-classify.mjs --dist-root=tmp/xxx/dist --locale-dir=tmp/xxx/locale
//   ⚠️ **只影响数据源**（dist 产物 + locale 文件）⇒ 判据本身（保留词表 / 归因规则）**不变**。
const ARGV = process.argv.slice(2);
function opt(name, envName) {
  const hit = ARGV.find((a) => a.startsWith('--' + name + '='));
  if (hit) return hit.slice(name.length + 3);
  return process.env[envName] || null;
}
const DIST_ROOT = resolve(ROOT, opt('dist-root', 'P168_DIST_ROOT') || 'dist');
const LOCALE_DIR = resolve(ROOT, opt('locale-dir', 'P168_LOCALE_DIR') || 'src/i18n/locales');

/** locale 读取（**缺文件 / 坏 JSON 给可读报错**，不抛栈 —— M1） */
function readLocale(file) {
  const p = resolve(LOCALE_DIR, file);
  if (!existsSync(p)) {
    console.error('⚠️ 找不到 locale 文件：' + p + ' ⇒ 无法判定混排（退出码 1）');
    process.exit(1);
  }
  try {
    return JSON.parse(readFileSync(p, 'utf8'));
  } catch (e) {
    console.error('⚠️ locale 文件不是合法 JSON：' + p + ' ⇒ ' + e.message + '（退出码 1）');
    process.exit(1);
  }
}
const LOCALES = { en: readLocale('en.json'), zh: readLocale('zh.json') };

const NL = String.fromCharCode(10);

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
  //   ⚠️ 读的是 **LOCALE_DIR**（影子沙箱时是影子副本）⇒ 与下面 LOCALES.zh 同一份 ⇒ 台子的 locale 变异才有效
  const zh = LOCALES.zh;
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
if (!existsSync(resolve(DIST_ROOT, 'zh'))) {
  console.error('⚠️ ' + resolve(DIST_ROOT, 'zh') + ' 不存在 ⇒ 先跑 pnpm build:full（本工具测 SSR 产物；没构建就量不到任何东西）');
  process.exit(1);
}

// ── 对齐核对（**逐行内容**，不只数长度）────────────────────────────────
//
// ⭐ 为什么要加厚（2026-11-27 复审 I4）
//   旧判据**只比长度** ⇒ 把一页 raw 的两行**对调**（行数不变）也照样 exit 0
//   ⇒ 「逐行 1:1」根本没被验证 ⇒ 而 Task 4 的台账正是按 (slug + 行号 + kind) 比对
//   ⇒ 行号漂了不会红。
//
// ⭐ 判据（两项在基线语料上都是 **0 误报** —— 实测 3360 行 / 3080 个被校验参数）：
//   (a) raw[i] 里 token code 的模板**字面片段**必须出现在 card[i]
//       （⇔「raw[i] 的 token 渲染后应出现在 card[i]」）
//   (b) 该模板**引用到的** params 的**数值**必须出现在 card[i] 里
//       （枚举型 params 没有数值 ⇒ 不做约束 ⇒ 改枚举值不会误报对齐异常）
//   ⭐ 模板取**页面自带的那一份**（data-calc-output-templates = 构建时注入的那份）
//     ⇒ 与渲染同源；也不会把「locale 改了但没重新构建」误报成对齐异常。
const normWs = (s) => String(s).replace(/\s+/g, ' ').trim();
/** raw 行里的 token（code + **它自己的** params，按出现顺序配对） */
function tokensWithParams(raw) {
  const out = [];
  const re = /\$([a-z][a-z0-9_]*(?:\.[a-z][a-z0-9_]*)+)(\{([^{}]*)\})?/g;
  let m;
  while ((m = re.exec(raw))) {
    let params = {};
    if (m[2]) { try { params = JSON.parse('{' + m[3] + '}'); } catch { params = {}; } }
    out.push({ code: m[1], params });
  }
  return out;
}
/** 模板里的字面片段（去掉占位符；只留**含中文**且 ≥2 字符的 ⇒ 避免标点级弱匹配） */
function templateLiterals(tpl) {
  return tpl.split(/\{[^}]*\}/).map(normWs).filter((s) => s.length >= 2 && /[\u3400-\u9fff]/.test(s));
}
/** 模板引用到的占位符名 */
function templatePlaceholders(tpl) {
  return new Set([...tpl.matchAll(/\{([^{}]*)\}/g)].map((m) => m[1].split(':')[0].trim()));
}
/** 字符串里的数值（归一化成数字） */
function numberValues(s) {
  return [...String(s).matchAll(/\d[\d,]*(?:\.\d+)?/g)].map((m) => parseFloat(m[0].replace(/,/g, '')));
}
/** card[i] 与 raw[i] 内容对不对得上（对不上 ⇒ 返回原因） */
function rowMismatch(cardLine, rawLine, tplTable) {
  const c = normWs(cardLine);
  const cardNums = new Set(numberValues(cardLine));
  for (const t of tokensWithParams(rawLine)) {
    const tpl = tplTable[t.code];
    if (typeof tpl !== 'string') continue;
    for (const lit of templateLiterals(tpl)) {
      if (!c.includes(lit)) return { reason: '模板 ' + t.code + ' 的字面片段「' + lit + '」不在 card 行里' };
    }
    const phs = templatePlaceholders(tpl);
    for (const [k, v] of Object.entries(t.params)) {
      if (!phs.has(k)) continue;
      for (const n of numberValues(v)) {
        if (!cardNums.has(n)) return { reason: '模板 ' + t.code + ' 的 params.' + k + ' 数值 ' + n + ' 不在 card 行里' };
      }
    }
  }
  return null;
}
/** 第一个对不上的行（{ i, reason } 或 null） */
function firstMismatch(card, rawLines, tplTable) {
  for (let i = 0; i < card.length; i++) {
    const mm = rowMismatch(card[i], rawLines[i], tplTable);
    if (mm) return { i, reason: mm.reason };
  }
  return null;
}

const rows = [];
const alignProblems = [];
const ALL_CODES = new Set();
for (const it of TOKENIZED) {
  const p = resolve(DIST_ROOT, 'zh', it.slug, 'index.html');
  if (!existsSync(p)) { alignProblems.push(it.slug + '（缺页：' + p + '）'); continue; }
  const html = readFileSync(p, 'utf8');
  const card = staticCard(html);
  const rawLines = rawLinesOf(html);
  // 对齐不变式 ①：raw（去空行）与 card **等长**
  if (rawLines.length !== card.length) {
    alignProblems.push(it.slug + '（raw ' + rawLines.length + ' 行 vs card ' + card.length + ' 行）');
    continue;
  }
  // 对齐不变式 ②（**加厚**：逐行核对**内容** ⇒ 能发现「行内容错位」）
  //   模板取**页面自带的那一份**（构建时注入 ⇒ 与渲染同源）
  const tplTable = cardTemplates(html) || LOCALES.zh;
  const mm = firstMismatch(card, rawLines, tplTable);
  if (mm) {
    alignProblems.push(it.slug + ' 第 ' + (mm.i + 1) + ' 行**内容**与 raw 对不上（' + mm.reason + '）');
    continue;
  }
  for (const r of rawLines) for (const t of tokensWithParams(r)) ALL_CODES.add(t.code);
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
    const p = resolve(DIST_ROOT, 'zh', it.slug, 'index.html');
    if (!existsSync(p)) continue;
    h.update(it.slug + '|' + createHash('sha256').update(new Uint8Array(readFileSync(p))).digest('hex') + NL);
    files++;
    const mt = statSync(p).mtimeMs;
    if (mt > maxMtime) maxMtime = mt;
  }
  return { stamp: maxMtime ? new Date(maxMtime).toISOString() : '未知', hash: h.digest('hex').slice(0, 12), files };
})();

// ── I1：locale 侧英文债务（本工具**不可见**）—— 只登记，不修 ─────────────
//
// ⭐⭐ 为什么必须显式登记（2026-11-27 复审 I1）
//   保留词表规则①（zh locale 的 calc_out.* 值里的英文词一律算「站内保留」）
//   ⇒ **模板字面部分的英文永远进不了 translatable** ⇒ fromTmpl 恒 0
//   ⇒ **TERM_LOCALE 分支在当前规则下不可达** ⇒ TERM_LOCALE = 0 是**结构性的**，不是巧合。
//   ⇒ 所以「TERM_LOCALE = 0」**不得**被解读成「locale 是干净的」：
//   **本工具结构上测不出 locale 侧债务** ⇒ 需改引擎的 102 行 / 36 引擎是**下限**，不是上限。
//
// ⚠️ 下面 4 条是**实测**到的 locale 侧残留英文（超出本批授权的 83 行 ⇒ 只登记不修）
const LOCALE_DEBT = [
  { key: 'calc_out.brrrr.row.whatif_term', why: '专名未译（Rental Yield）' },
  { key: 'calc_out.activation_rate.row.milestone_aha_definition', why: '术语未译（aha）' },
  { key: 'calc_out.content_marketing_roi.row.tip_healthy', why: '归因术语未译（first-touch/last-touch/linear）' },
  { key: 'calc_out.ai_image_cost.row.use_case_text', why: '术语未译（logo）' },
];
const WARNINGS = [
  'locale 侧英文债务本工具**不可见**：保留词表规则①把 zh locale calc_out.* 里的英文词全收进「站内保留」⇒ 模板字面部分的英文永远进不了 translatable ⇒ fromTmpl 恒 0 ⇒ **TERM_LOCALE 分支在当前规则下不可达**（TERM_LOCALE = 0 是结构性的，不是巧合）。',
  '⇒ **TERM_LOCALE = 0 不得被解读成「locale 是干净的」** —— 本工具结构上测不出 locale 侧债务。',
  '⇒ 「需改 src/engines/**」的行数/引擎数是**下限**，不是上限。',
];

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

// ⭐⭐ 对齐异常 ⇒ **不给任何数字**（2026-11-27 复审 C1）
//   旧写法把 exit 1 放在**打印之后** ⇒ 对齐异常时照样输出一份「看起来很正常」的汇总 + JSON
//   ⇒ 而出问题的引擎已被整页剔除 ⇒ 汇总**静默缩水**（实测 783 → 760）却无人察觉。
//   ⇒ 现在：先查对齐 ⇒ 有问题就**只打印问题清单**（不打印汇总数字、不输出 JSON）⇒ exit 1。
if (alignProblems.length) {
  console.error('⚠️ 对齐异常 ⇒ 分类不可信（口径变了）⇒ **不输出任何数字**（退出码 1）');
  for (const p of alignProblems) console.error('   · ' + p);
  process.exit(1);
}
const enHit = [...ALL_CODES].filter((c) => typeof LOCALES.en[c] === 'string').length;

// ── 台账核对模式（--ledger / --ledger-check=<file>）──────────────────────
//
// ⭐ 为什么要有它（Task 4 第 3 件事）
//   Task 4 的守卫（tests/scripts/p168-mixed-language-ledger.ts）消费的是本工具的 rows[]
//   ⇒ 两边**必须共用同一份口径**，否则「台账」与「实测」会各说各话。
//   ⇒ 本模式让分类器**独立**做同一件事（输出台账 / 核对台账）⇒
//     · --ledger            —— 输出**实测**台账（与守卫 --emit-ledger 同构 ⇒ 可直接 diff）
//     · --ledger-check=<f>  —— 拿一份台账文件与**实测**逐条比对 ⇒ 不一致即 exit 1
//   ⇒ 于是「台账 vs 实测」有**两条独立路径**（守卫那条 + 本模式这条）⇒ 口径漂移会立刻暴露。
//
// ⚠️ 台账口径（**唯一**）：**VAR 之外**的行（slug + 卡片行号 + kind）——
//   VAR（变量型：英文落在保留词表里 ⇒ 不该译）**不进台账** ⇒ 逐条登记 VAR 会把台账变成噪音。
// ⚠️ 形状与守卫的 --emit-ledger **完全一致** ⇒ 两边可以逐字节 diff。
const ledgerView = (() => {
  const bySlug = {};
  for (const r of rows) {
    if (r.kind === 'VAR') continue;
    (bySlug[r.slug] = bySlug[r.slug] || []).push({ line: r.line, kind: r.kind });
  }
  for (const s of Object.keys(bySlug)) bySlug[s].sort((a, b) => a.line - b.line);
  // slug 按字典序（与守卫 --emit-ledger 的输出顺序一致 ⇒ 两边可逐字节 diff）
  const sorted = {};
  for (const s of Object.keys(bySlug).sort()) sorted[s] = bySlug[s];
  return sorted;
})();
const ledgerPayload = {
  var_lines: byKind.VAR.length,
  non_var_lines: rows.length - byKind.VAR.length,
  ledger: ledgerView,
};

const ledgerOpt = ARGV.find((a) => a.startsWith('--ledger-check='));
if (process.argv.includes('--ledger') || ledgerOpt) {
  if (process.argv.includes('--ledger')) {
    console.log(JSON.stringify(ledgerPayload, null, 2));
  }
  if (ledgerOpt) {
    const file = resolve(ROOT, ledgerOpt.slice('--ledger-check='.length));
    if (!existsSync(file)) {
      console.error('⚠️ 台账文件不存在：' + file + ' ⇒ 无法核对（退出码 1）');
      process.exit(1);
    }
    let given;
    try {
      given = JSON.parse(readFileSync(file, 'utf8'));
    } catch (e) {
      console.error('⚠️ 台账文件不是合法 JSON：' + file + ' ⇒ ' + e.message + '（退出码 1）');
      process.exit(1);
    }
    const key = (s, l, k) => s + '|' + l + '|' + k;
    const measured = new Set();
    for (const [s, arr] of Object.entries(ledgerView)) for (const e of arr) measured.add(key(s, e.line, e.kind));
    const declared = new Set();
    for (const [s, arr] of Object.entries(given.ledger || {})) for (const e of arr) declared.add(key(s, e.line, e.kind));
    const missing = [...measured].filter((k) => !declared.has(k)).sort();
    const extra = [...declared].filter((k) => !measured.has(k)).sort();
    const probs = [];
    if (missing.length) probs.push('未登记（实测有、台账无）：' + missing.join('、'));
    if (extra.length) probs.push('已不存在（台账有、实测无）：' + extra.join('、'));
    if (given.var_lines !== undefined && Number(given.var_lines) !== byKind.VAR.length) {
      probs.push('VAR 行数变了：台账 ' + given.var_lines + ' · 实测 ' + byKind.VAR.length);
    }
    if (given.non_var_lines !== undefined && Number(given.non_var_lines) !== rows.length - byKind.VAR.length) {
      probs.push('非 VAR 行数变了：台账 ' + given.non_var_lines + ' · 实测 ' + (rows.length - byKind.VAR.length));
    }
    if (probs.length) {
      console.error('⚠️ 台账 ≠ 实测（退出码 1）');
      for (const p of probs) console.error('   · ' + p);
      process.exit(1);
    }
    console.log('台账 ≡ 实测 · ' + measured.size + ' 条（VAR ' + byKind.VAR.length + ' 行 · 非 VAR ' + (rows.length - byKind.VAR.length) + ' 行）');
  }
  process.exit(0);
}

if (process.argv.includes('--json')) {
  console.log(JSON.stringify({
    build, alignProblems, totals, rows,
    warnings: WARNINGS,
    locale_debt: LOCALE_DEBT.map((d) => ({ key: d.key, why: d.why, zh: LOCALES.zh[d.key] })),
    locale_codes: { total: ALL_CODES.size, en_hit: enHit, en_missing: ALL_CODES.size - enHit },
  }, null, 2));
} else {
  console.log('== 口径：zh 产物页静态卡片（含标题行）· 一行内 countCJK>0 且 countEnglishWords>=1 ==');
  console.log('== 分类：VAR=变量型（不该译）· TERM_LOCALE=只改 locale · TERM_ENGINE_TEXT=引擎整句 · TERM_ENGINE_ENUM=引擎枚举值 ==');
  console.log('');
  console.log('⚠️ 口径告警（locale 侧英文债务本工具**不可见**）');
  for (const w of WARNINGS) console.log('   · ' + w);
  console.log('   · locale 侧已知债务（**只登记，不修** —— 超出本批授权的 83 行）：');
  for (const d of LOCALE_DEBT) console.log('       - ' + d.key + '：' + (LOCALES.zh[d.key] || '(缺)') + '　〔' + d.why + '〕');
  console.log('');
  console.log('混排行合计 ' + totals.mixed + ' 行');
  console.log('  VAR（变量型 · 不该译） = ' + totals.VAR + ' 行 · ' + bySlug('VAR').length + ' 个引擎');
  console.log('  TERM_LOCALE（只改 zh locale） = ' + totals.TERM_LOCALE + ' 行 · ' + totals.locale_only_engines + ' 个引擎');
  console.log('  TERM_ENGINE_TEXT（引擎整句） = ' + totals.TERM_ENGINE_TEXT + ' 行 · ' + bySlug('TERM_ENGINE_TEXT').length + ' 个引擎');
  console.log('  TERM_ENGINE_ENUM（引擎枚举值） = ' + totals.TERM_ENGINE_ENUM + ' 行 · ' + bySlug('TERM_ENGINE_ENUM').length + ' 个引擎');
  console.log('');
  console.log('⇒ **需改 src/engines/** = ' + totals.needs_engine_lines + ' 行 / ' + totals.needs_engine_engines + ' 个引擎（**下限**，不是上限 —— locale 侧债务本工具测不出）');
  console.log('⇒ **只改 zh locale** = ' + totals.locale_only_lines + ' 行 / ' + totals.locale_only_engines + ' 个引擎　⚠️（**不等于「locale 是干净的」** —— 见上方口径告警）');
  console.log('');
  for (const kind of ['TERM_ENGINE_TEXT', 'TERM_ENGINE_ENUM', 'TERM_LOCALE']) {
    console.log('── ' + kind + ' · 词频 top 40 ──');
    for (const [w, c] of freq(kind).slice(0, 40)) console.log('   ' + String(c).padStart(3) + '  ' + w);
    console.log('── ' + kind + ' · 按引擎 ──');
    for (const [s, c] of bySlug(kind).slice(0, 40)) console.log('   ' + String(c).padStart(3) + '  ' + s);
    console.log('');
  }
  console.log('en locale 命中 ' + enHit + ' / ' + ALL_CODES.size + ' 个 code（缺 ' + (ALL_CODES.size - enHit) + ' ⇒ en/zh 键不对齐）');
  console.log('被审计的 dist 构建：构建时间 ' + build.stamp + '（UTC） · 内容哈希 sha256:' + build.hash + '（' + build.files + ' 个 zh 页）');
  console.log('—— 对齐异常 ' + alignProblems.length + ' 个' + (alignProblems.length ? '：' + alignProblems.join('、') : ''));
}
if (alignProblems.length) { console.error('⚠️ 对齐异常 ⇒ 分类不可信（口径变了）⇒ exit 1'); process.exit(1); }
