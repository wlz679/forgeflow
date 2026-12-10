# P168 批次 3 B3-18 —— 中英混排批次（中英混行 · 术语型）

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 把 zh 页结果卡片上「一行内中英混排」的**术语型**部分消掉 —— **形态① 72 行 / 24 引擎**（`🔄 假设分析` / `⚖️ 盈亏平衡` / `🎯 里程碑` 三段英文整句）+ **枚举值 11 行 / 6 引擎**（英文枚举值塞在 token 的 params 里）⇒ 合计 **83 行 / 29 引擎**，改 `src/engines/**` ⇒ zh 页这三段变中文，同时**英文页逐字不变**。

**Architecture:** 完全沿用 B3-13 / B3-14 / B3-15 已跑通并验证过的令牌化链路 —— 改引擎 `generate()` 吐 `makeToken(code, 英文兜底, params)` ⇒ `codegen-examples` 重生成 `staticExamples[0]`、`codegen-customfn` 重生成客户端副本 ⇒ `p168-locale-extract` 从源码推导 en 模板 ⇒ 翻译产出「code→中文」清单 ⇒ `p168-locale-merge` 落库 ⇒ G2 / G3 / G4c / G6 / G8 / G9 六个守卫同步覆盖 ⇒ 新增**混排台账 + 守卫**把「行内混排」也变成可机械判定、可销账的口径。

**Tech Stack:** TypeScript 5.6 · node:test（tsx 运行）· Astro 4 · JSON locale · 纯 JS codegen 脚本 · Chrome/Edge CDP（浏览器层）

## Global Constraints

- ⛔ **改 `src/engines/**` 的授权只覆盖本计划列明的 29 个引擎 / 83 行**（user 2026-11-27 拍板：「授权 83 行：形态① 72 + 枚举 11」）。**授权外的一行都不许碰。**
- **英文页必须逐字不变**：token 的英文兜底必须与改写前的原文**逐字相同**（含空格、标点、emoji）⇒ G9 守；兜底里多一个空格都算回归。
- **G9 基线钉在 `361e6cc`**（B3-15 令牌化之前的最后一个提交）⇒ **不得用 HEAD**（否则变成 token vs token 真空绿）。
- **兜底内联运行时数值 · locale 模板用占位符**（B3-14/B3-15 已验证配方）：`makeToken(code, <原文拼值>, { k: <同一表达式> })` ⇒ 兜底渲染 = 原文逐字 ⇒ 英文页不变；locale 模板由 `p168-locale-extract` 把 params 值替换成 `{k}` ⇒ **模板不得冻结数值**。
- ⭐ **params 必须覆盖该行里每一个运行时值** ⇒ 漏一个 ⇒ 模板里残留字面量数值 = 冻结 ⇒ 用户看到默认输入的旧数字。
- ⭐ **token 命名空间必须等于 `toolAlias(slug)`**：去 `solopreneur-` 前缀 + 去 `-calculator` 后缀 + 连字符换下划线。**每批必须先跑前置门禁 `tests/scripts/p168-token-namespace-alias.ts`**。
- **locale 只走工具落库**：`p168-locale-merge`（保键序 + 占位符守恒 + emoji 取源）⇒ **禁止手改 locale JSON**。
- **翻译 worker 只产出「code→中文」清单**：不碰引擎文件、不碰 locale JSON ⇒ 落库永远走工具。
- **模板不得冻结数值**：locale 模板里的数值会直接显示给用户 ⇒ 一切运行时数值必须走 `{param}`。
- **`staticExamples[0]` 由 codegen 重生成**：不许手写（`codegen-examples --check` 会报漂移）；customFn 副本同理（FFK-SERVER-DERIVED 段不许手改）。
- **目标状态型守卫必须与修复同 commit 落库**。
- **一条变异只红一条断言**；变异必须真的改到文件；还原无条件执行 + sha256 逐字节校验。
- 提交前 `git fetch` + 确认 0 behind；禁止 force-push；commit 信息 = `type(scope): 中文标题` + 正文含实测数字 + **维度 3 scan 声明**；不得含 `[CI Skip]` 类标记。
- ⛔ `bing-block-urls.csv` 是无关文件，**不得提交**。
- **不新增 `.test.ts`** ⇒ 测试套件计数 **301 / 68 / 233** 三个数字不变；验收脚本一律放 `tests/scripts/`（文件名**不带** `.test.ts`）。

---

## 实测基线（2026-11-27 @ `f3810cd`，dist 构建 `2026-11-26T08:02:16.097Z`，内容哈希 `sha256:caefaec753d7`）

### ⭐⭐ 本批的取证实测：上一轮口径被**推翻并订正**

上一轮（取证中）用三分类工具得出「112 行需处理 = 形态① 72 + TERM_LOCALE 13 + 形态② 27」。**升级为四分类后实测：TERM_LOCALE = 0 行** ⇒ 那 13 行**没有一行是「只改 locale 就能修」**。

**根因**：判据「raw 行有 token ⇒ 已令牌化 ⇒ 改 zh locale 即可」是**错的** —— 英文可能落在三个不同层：
1. **引擎整句**（raw 里**没有** token）⇒ 引擎压根没吐 token ⇒ locale 里没有对应词条 ⇒ **必须改引擎**（形态① 72 行）
2. **引擎枚举值**（raw **有** token，但英文在 token 的 **params 值**里）⇒ 改 locale 模板**不够**（模板只能把枚举值原样插出来）⇒ **必须改引擎**（11 行）
3. **locale 模板字面部分** ⇒ 改 locale 即可 ⇒ **本批实测 0 行**

⇒ **订正后需改引擎 = 102 行 / 36 引擎**，user 拍板授权 **83 行 / 29 引擎**（形态① 72 + 枚举 11），其余 **19 行**（8 引擎的零散项）**另批**。

### 四分类实测结果（`tests/scripts/p168-mixed-language-classify.mjs`，口径可复算）

| 分类 | 行数 | 引擎 | 本批处理 |
| --- | --- | --- | --- |
| VAR 变量型（缩写/单位/月份/品牌/型号 ⇒ 不该译） | **681** | 84 | ❌ 不动 |
| TERM_ENGINE_TEXT 引擎整句英文 | **91** | 32 | ✅ 其中形态① **72** 行 / 24 引擎 |
| TERM_ENGINE_ENUM 枚举值在 params 里 | **11** | 6 | ✅ 全部 |
| TERM_LOCALE 只改 locale 就够 | **0** | 0 | — |
| **合计混排行** | **783** | — | 本批销账 **83** ⇒ 余 700 |

**口径钉死**（`tests/scripts/p168-mixed-language-classify.mjs`，**已入库**）：
- 行 = zh 产物页静态卡片的一行（含标题行），用 `tests/scripts/p168-card-text.mjs` 的 `staticCard`
- 混排行 = `countCJK(line) > 0` **且** `countEnglishWords(line) >= 1`
- ⭐ **实体解码**：dist 里卡片正文是 HTML 转义文本 ⇒ 审计工具必须**先解码实体再判英文**（本批实测修掉：785 → **783**，原数虚高 2 行，`S&amp;P 500` 的 `amp` 被误算成英文词）
- **对齐不变式**：raw（去空行）与 card 逐行 1:1 ⇒ **100/100 引擎校验通过，0 异常**；不对齐即 exit 1
- **保留词表**（不该译的判据，**不另发明主观判断**）：站内既有口径（zh locale `calc_out.*` 已判定保留的词 157 个）+ 占位符名 + 全大写缩写 + 单位 + 月份 + 品牌 + `src/data/ai-pricing.json` 的 276 个型号名 + 词组级 `KEEP_PHRASES`
- ⭐ **大小写不敏感**（本批实测修正）：初版按原样建表 ⇒ 行里的 `Sep` / `Med` 匹配不上 `sep` / `med` ⇒ 月份名与枚举档位被误判成「该译」

### 形态① 的形态（72 行 / 24 引擎 —— **24 × 3 整整齐齐，零例外**）

zh 页现状（小节头已中文、冒号后整句英文）：

```
🔄 假设分析: if 12mo freshness climbs to 80.0% (Excellent), 75 more articles reviewed (~10/mo cadence)
⚖️ 盈亏平衡: to hit 80.0% (Excellent), need 75 more articles reviewed; at 10/mo cadence = ~8 months
🎯 里程碑: audit stale articles quarterly - products that change >2x/year need reviews every 6mo
```

**形态完全统一**：24 个引擎 × 3 段（`whatif` / `break_even` / `milestone`）= **72 行，0 例外** ⇒ 一套配方覆盖全部。

**修法**：把**整行**（含 emoji + 小节头 + 正文）包成一个 token ⇒ zh 模板给出「中文小节头 + 中文正文」；英文兜底 = 原文逐字 ⇒ 英文页不变。

⚠️ **为什么必须整行包、不能只包正文**（客户端渲染实测决定）：
- 客户端 v3 区块识别靠 `splitCalcOutputV3Line` 的 emoji-led 形态（`^([emoji])\s+([^:]+):\s*(.*)$`）⇒ **行首 emoji 必须留在行首**
- 只包正文 ⇒ 行首变成 `$calc_out.…` ⇒ 客户端匹配不到 emoji-led ⇒ 该行**降级成纯文本 div**（B3-17 刚修好的「动态卡片形态退化」会复发）
- ⇒ **整行令牌化**，代码名 `calc_out.<alias>.row.<kind>_body`（`kind` ∈ `whatif` / `break_even` / `milestone`）

### 枚举值 11 行 / 6 引擎（修法：**按分支拆 code**）

| slug | code | params 里的英文枚举 | 分支数 |
| --- | --- | --- | --- |
| `solopreneur-dscr-calculator` | `calc_out.dscr.row.comparison` | `tag`: ` qualifies` / ` marginal` / ` fails` | 3 |
| `solopreneur-burn-multiple-rule-of-40-calculator` | `calc_out.burn_multiple_rule_of_40.row.comparison` | `verdict`: `borderline` 等 4 值 | 4 |
| `solopreneur-supplier-scorecard-calculator` | `calc_out.supplier_scorecard.row.composite` | `preset`: `balanced` | 1 |
| `solopreneur-customer-health-score-calculator` | `calc_out.customer_health_score.row.health_score` | `preset`: `balanced` | 1 |
| `solopreneur-deflection-quality-calculator` | `calc_out.deflection_quality.row.snapshot` | `source`: `Both` | 1 |
| `solopreneur-saas-pricing-planner` | `calc_out.saas_pricing_planner.row.whatif_drop_tier` | `tier`: `none` | 1 |

**修法**：同引擎**已有现成范式**（B3-15 建过）—— `dscr` 的健康度就是 `health_qualifies` / `health_marginal` / `health_fails` / `health_trivial` 四个 code 各写一份模板 ⇒ 枚举值分支**各自一个 code**，params 里不再带英文枚举值。

⚠️ **拆 code ⇒ 旧 code 变死键** ⇒ G2 双向守恒会红（locale 有键、引擎不声明）⇒ **必须同时从 locale 删除旧键**（`en.json` + `zh.json` 各一处）⇒ 用 `p168-locale-merge` 落库时**删除**与**新增**必须同批。

### ⭐ 本批的零风险预检（控制器 2026-11-27 实测，形态① 72 行全量扫描）

- **含半角 `|` 的行 = 0** ⇒ `makeToken` 的竖线净化（→ 全角）**不会**改动英文页
- **含花括号 `{` `}` 的行 = 0** ⇒ params 的 JSON 组不会被截断
- **含 `$` + 字母的行 = 0** ⇒ 兜底不会在 `$` 处被截断
- **行首形态 = 100% `🔄 What-If:` / `⚖️ Break-Even:` / `🎯 Milestone:`** ⇒ 整行令牌化的边界一致
- **24 个引擎的 `clientConfig` 全部是 `custom`、`BIZ_CONFIG_MAP` 全部映射到 `BIZ_V3`** ⇒ 客户端走 v3 区块分支 ⇒ 整行令牌化后客户端仍按 emoji-led 形态识别
- **页面体积余量充足**：24 个引擎的 zh 页 127–161 KB、en 页 127–162 KB，阈值 200 KB ⇒ 加 token 后仍在阈值内（B3-17 教训：内联脚本注释字节 = 每个用户的下载成本，长解释一律放服务端模块）

---

## Task 1: 混排分类工具入库（口径可复算）+ 修审计工具实体解码

**Files:**
- Modify: `tests/scripts/p168-card-text.mjs`（新增 `decodeEntities()`；`staticCard()` 改为解码实体后返回）
- Create: `tests/scripts/p168-mixed-language-classify.mjs`（四分类器，**不是 test** ⇒ 不进套件计数）
- Modify: `docs/superpowers/plans/INDEX.md`

**Interfaces:**
- Consumes: `tests/scripts/p168-card-text.mjs` 的 `countCJK` / `countEnglishWords` / `staticCard`；`tests/scripts/p168-tokenized-engines.mjs` 的 `TOKENIZED`
- Produces: `node tests/scripts/p168-mixed-language-classify.mjs`（人读汇总）/ `--json`（机器读清单，含 `rows[]`：`{slug,line,kind,code,line,raw,words,translatable,source_detail}`）；退出码 0 = 分类可信，1 = 对齐异常

- [ ] **Step 1: 修 `p168-card-text.mjs` 的实体解码**

在 `staticCard` 之前加：

```js
/**
 * HTML 实体解码（**审计口径必须与浏览器一致**）——
 *  2026-11-26（B3-18）实测：dist 里的卡片正文是 **HTML 转义**文本（例：'S&amp;P 500'）
 *  ⇒ 浏览器渲染出来是 'S&P 500'（用户看到的是对的）
 *  ⇒ 但本工具用正则截取原始文本 ⇒ 'amp' 被 countEnglishWords 当成一个英文词
 *  ⇒ **审计工具把实体残留算成了混排**（虚高）。
 *  ⇒ 判据必须问「用户看到什么」⇒ 截取后先解码实体。
 */
export function decodeEntities(s) {
  return String(s)
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&#0?39;/g, "'").replace(/&#34;/g, '"')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
}
```

并把 `staticCard` 的返回改为 `decodeEntities(body).split(NL).map(s=>s.trim()).filter(Boolean)`。

- [ ] **Step 2: 写四分类器 `tests/scripts/p168-mixed-language-classify.mjs`**

判据**只有一份**，四类：

```
VAR              英文全部落在保留词表里 ⇒ 不该译
TERM_LOCALE      raw 有 token 且英文全部来自 zh locale 模板字面部分 ⇒ 只改 locale 就够
TERM_ENGINE_TEXT raw 没有 token ⇒ 引擎整句 ⇒ 必须改 src/engines/**
TERM_ENGINE_ENUM raw 有 token 但英文在 token 的 params 值里 ⇒ 必须改 src/engines/**
```

保留词表构建（**不另发明主观判断**）：
```js
function buildKeepList() {
  const keep = new Map();                       // ⭐ 小写词 -> reason（大小写不敏感）
  const add = (w, why) => { const k = String(w).toLowerCase(); if (k && k.length >= 2 && !keep.has(k)) keep.set(k, why); };
  // ① 站内既有口径：zh locale 的 calc_out.* 值里已被判定保留的英文词
  // ② 占位符名（变量名）
  // ③ 全大写缩写（MRR / CAC / ROI / DSCR / TTL …）—— isKeep 里判 w === w.toUpperCase()
  // ④ 单位 ⑤ 月份 ⑥ 品牌
  // ⑥ 品牌/型号：从 src/data/ai-pricing.json 的 name/model/id 字段自动提取
  return keep;
}
```

英文来源定位（**逐词问「这个词是从哪来的」**）：
```js
function parseToken(raw) {
  const m = /^\$([a-z][a-z0-9_]*(?:\.[a-z][a-z0-9_]*)+)/.exec(raw);
  if (!m) return null;
  const code = m[1];
  let rest = raw.slice(m[0].length);
  let params = {};
  const pm = /^\{([^{}]*)\}/.exec(rest);
  if (pm) { try { params = JSON.parse('{' + pm[1] + '}'); } catch { params = {}; } rest = rest.slice(pm[0].length); }
  let fallback = '';
  if (rest.startsWith('|')) { const p2 = rest.indexOf('|', 1); fallback = p2 >= 0 ? rest.slice(1, p2) : rest.slice(1); }
  return { code, params, fallback };
}
// 逐词判定：paramWords（params 值里的词）> tmplWords（zh 模板去掉占位符后的词）> unknown
// unknown > 0 ⇒ TERM_ENGINE_TEXT（判不出来 ⇒ 保守按「要改引擎」算）
// fromParam > 0 ⇒ TERM_ENGINE_ENUM
// else ⇒ TERM_LOCALE
```

⚠️ **对齐不变式必须硬守**：raw（去空行）与 card **等长且 1:1** ⇒ 不等即 `alignProblems.push` ⇒ **exit 1**（分类不可信时绝不给出数字）。

- [ ] **Step 3: 跑分类器验证基线**

Run: `node tests/scripts/p168-mixed-language-classify.mjs`
Expected: `混排行合计 783 行` · `VAR 681` · `TERM_ENGINE_TEXT 91` · `TERM_ENGINE_ENUM 11` · `TERM_LOCALE 0` · `—— 对齐异常 0 个` · exit 0

- [ ] **Step 4: JSON 输出自检**

Run: `cmd.exe /c "node tests/scripts/p168-mixed-language-classify.mjs --json > tmp/b318-rows.json"`
Expected: 退出码 0；JSON 里 `totals.mixed === 783`、`totals.VAR === 681`、`totals.TERM_LOCALE === 0`；每条 `rows[]` 有 `kind` 与 `translatable[]`

⚠️ PowerShell 的 `>` 会写 UTF-16LE ⇒ **必须用 `cmd.exe /c`** 或写脚本文件。

- [ ] **Step 5: 变异自检（证明判据有牙）**

临时把某行的 zh 模板改一个字词（如给 `calc_out.article_freshness.row.snapshot` 的 zh 值加一个英文词 `foo`）⇒ 重跑 ⇒ 该行应从 VAR 变 TERM_ENGINE_TEXT ⇒ 还原 ⇒ 重跑应回到 681/91/11/0 ⇒ **sha256 逐字节一致**。

- [ ] **Step 6: 提交**

```bash
git add tests/scripts/p168-card-text.mjs tests/scripts/p168-mixed-language-classify.mjs
git commit -m "test(p168): P168 B3-18 取证 —— 中英混排四分类器入库（783 行可复算）+ 修审计工具实体解码（785→783）"
```

正文须含实测数字（783 / 681 / 91 / 11 / 0 / 对齐 100/100）与维度 3 scan 声明。

---

## Task 2: 形态① 令牌化（72 行 / 24 引擎）

**Files:**
- Modify: 24 个引擎文件（清单见下表）
- Modify: `src/i18n/locales/en.json` + `src/i18n/locales/zh.json`（各 +72 键，走 `p168-locale-merge`）
- Create: `tmp/b318-form1-zh.json`（翻译清单，**临时文件，不入库**）

**Interfaces:**
- Consumes: `makeToken(code, fallback, params)`（`src/lib/calc-output-i18n.ts`）；`toolAlias(slug)`（`src/lib/calc-output-templates.ts`）
- Produces: 每个引擎 3 个新 code —— `calc_out.<alias>.row.whatif_body` / `.row.break_even_body` / `.row.milestone_body`；locale en/zh 各 72 个新键

### 24 个引擎与 code 命名空间（**命名空间必须等于 `toolAlias(slug)`**）

| # | slug | 引擎文件 | token 命名空间 |
| --- | --- | --- | --- |
| 1 | `solopreneur-article-freshness-calculator` | `src/engines/knowledge/article-freshness-calculator.ts` | `calc_out.article_freshness.*` |
| 2 | `solopreneur-article-helpfulness-calculator` | `src/engines/knowledge/article-helpfulness-calculator.ts` | `calc_out.article_helpfulness.*` |
| 3 | `solopreneur-deflection-quality-calculator` | `src/engines/knowledge/deflection-quality-calculator.ts` | `calc_out.deflection_quality.*` |
| 4 | `solopreneur-documentation-roi-calculator` | `src/engines/knowledge/documentation-roi-calculator.ts` | `calc_out.documentation_roi.*` |
| 5 | `solopreneur-search-effectiveness-calculator` | `src/engines/knowledge/search-effectiveness-calculator.ts` | `calc_out.search_effectiveness.*` |
| 6 | `solopreneur-kb-coverage-rate-calculator` | `src/engines/knowledge/kb-coverage-rate-calculator.ts` | `calc_out.kb_coverage_rate.*` |
| 7 | `solopreneur-breach-notification-cost-calculator` | `src/engines/legal-compliance/breach-notification-cost-calculator.ts` | `calc_out.breach_notification_cost.*` |
| 8 | `solopreneur-cmp-roi-calculator` | `src/engines/legal-compliance/cmp-roi-calculator.ts` | `calc_out.cmp_roi.*` |
| 9 | `solopreneur-consent-revenue-impact-calculator` | `src/engines/legal-compliance/consent-revenue-impact-calculator.ts` | `calc_out.consent_revenue_impact.*` |
| 10 | `solopreneur-dpa-cost-calculator` | `src/engines/legal-compliance/dpa-cost-calculator.ts` | `calc_out.dpa_cost.*` |
| 11 | `solopreneur-dsar-cost-calculator` | `src/engines/legal-compliance/dsar-cost-calculator.ts` | `calc_out.dsar_cost.*` |
| 12 | `solopreneur-gdpr-fine-calculator` | `src/engines/legal-compliance/gdpr-fine-calculator.ts` | `calc_out.gdpr_fine.*` |
| 13 | `solopreneur-cost-per-support-ticket-calculator` | `src/engines/customer-support/cost-per-support-ticket-calculator.ts` | `calc_out.cost_per_support_ticket.*` |
| 14 | `solopreneur-deflection-rate-calculator` | `src/engines/customer-support/deflection-rate-calculator.ts` | `calc_out.deflection_rate.*` |
| 15 | `solopreneur-first-response-time-calculator` | `src/engines/customer-support/first-response-time-calculator.ts` | `calc_out.first_response_time.*` |
| 16 | `solopreneur-resolution-time-calculator` | `src/engines/customer-support/resolution-time-calculator.ts` | `calc_out.resolution_time.*` |
| 17 | `solopreneur-support-capacity-planning-calculator` | `src/engines/customer-support/support-capacity-planning-calculator.ts` | `calc_out.support_capacity_planning.*` |
| 18 | `solopreneur-csat-calculator` | `src/engines/customer-support/csat-calculator.ts` | `calc_out.csat.*` |
| 19 | `solopreneur-attrition-cost-calculator` | `src/engines/hiring-team/attrition-cost-calculator.ts` | `calc_out.attrition_cost.*` |
| 20 | `solopreneur-equity-refresh-calculator` | `src/engines/hiring-team/equity-refresh-calculator.ts` | `calc_out.equity_refresh.*` |
| 21 | `solopreneur-fully-loaded-employee-cost-calculator` | `src/engines/hiring-team/fully-loaded-employee-cost-calculator.ts` | `calc_out.fully_loaded_employee_cost.*` |
| 22 | `solopreneur-productivity-ramp-curve-calculator` | `src/engines/hiring-team/productivity-ramp-curve-calculator.ts` | `calc_out.productivity_ramp_curve.*` |
| 23 | `solopreneur-time-to-productivity-calculator` | `src/engines/hiring-team/time-to-productivity-calculator.ts` | `calc_out.time_to_productivity.*` |
| 24 | `solopreneur-comp-banding-calculator` | `src/engines/hiring-team/comp-banding-calculator.ts` | `calc_out.comp_banding.*` |

### 修法（**整行令牌化**，以 `article_freshness` 为例）

改前（`src/engines/knowledge/article-freshness-calculator.ts` 的 `generate()`）：

```ts
'🔄 What-If: if 12mo freshness climbs to ' + fmtPct(altFresh) + ' (Excellent), ' + fmtInt(lift) + ' more articles reviewed (~10/mo cadence)',
'⚖️ Break-Even: to hit ' + fmtPct(HEALTH_BANDS.excellent.threshold) + ' (Excellent), need ' + fmtInt(lift) + ' more articles reviewed; at 10/mo cadence = ~' + monthsAt10 + ' months',
'🎯 Milestone: audit stale articles quarterly - products that change >2x/year need reviews every 6mo',
```

改后（**兜底 = 原文逐字**，params 与兜底同源）：

```ts
// ⭐⭐ P168 B3-18：这三行整行令牌化 —— zh 页上「🔄 假设分析:」小节头已中文、冒号后整句英文
//   ⇒ 整行包成一个 token（**行首 emoji 必须留在行首** ⇒ 客户端 v3 的 emoji-led 识别才不会失效）。
//   ⚠️ 兜底 = 改写前的原文**逐字** ⇒ 英文页逐字不变（G9）；params 与兜底同源 ⇒ 模板不冻结数值。
const whatIfPct = fmtPct(altFresh);
const breakEvenPct = fmtPct(HEALTH_BANDS.excellent.threshold);
const liftLabel = fmtInt(lift);
const monthsLabel = String(monthsAt10);
return [
  ...,
  makeToken(
    'calc_out.article_freshness.row.whatif_body',
    '🔄 What-If: if 12mo freshness climbs to ' + whatIfPct + ' (Excellent), ' + liftLabel + ' more articles reviewed (~10/mo cadence)',
    { pct: whatIfPct, n: liftLabel },
  ),
  makeToken(
    'calc_out.article_freshness.row.break_even_body',
    '⚖️ Break-Even: to hit ' + breakEvenPct + ' (Excellent), need ' + liftLabel + ' more articles reviewed; at 10/mo cadence = ~' + monthsLabel + ' months',
    { pct: breakEvenPct, n: liftLabel, months: monthsLabel },
  ),
  makeToken(
    'calc_out.article_freshness.row.milestone_body',
    '🎯 Milestone: audit stale articles quarterly - products that change >2x/year need reviews every 6mo',
  ),
  ...
];
```

⚠️ **三条硬要求**：
1. **兜底逐字等于改写前的原文**（含 `🔄 ` / `⚖️ ` / `🎯 ` 与冒号后的空格）⇒ G9 绿
2. **params 覆盖该行每一个运行时值**（示例里 `whatif` 有 `pct` + `n`；`break_even` 有 `pct` + `n` + `months`；`milestone` **无运行时值 ⇒ 不传 params**）
3. **code 是裸字面量**（静态扫描器认得）⇒ 不许动态拼码

- [ ] **Step 1: 前置门禁 —— 命名空间别名必须先绿**

Run: `cmd.exe /c "node node_modules/tsx/dist/cli.mjs tests/scripts/p168-token-namespace-alias.ts"`
Expected: `已令牌化引擎 100 个 · 命名空间别名不一致 0 个` · `ALL OK` · exit 0

- [ ] **Step 2: 改 24 个引擎的 `generate()`**

按上表逐个改。**每个引擎 3 行** ⇒ 共 72 个 `makeToken` 调用。
⚠️ 每个引擎的**措辞不同** ⇒ 兜底必须**逐字抄该引擎现有的英文原文**，**不许套用别的引擎的句子**。
⚠️ 每个引擎的**运行时值不同** ⇒ params 键名按该行实际用到的值命名（同一引擎内三个 code 的 params 键可以不同）。

- [ ] **Step 3: 跑两个 codegen**

Run: `node scripts/codegen-examples.mjs` **且** `node scripts/codegen-customfn.mjs`
⚠️ **两个都必须跑**（漏 `codegen-examples` ⇒ `check:examples` 报 DRIFT；漏 `codegen-customfn` ⇒ 客户端副本与服务器漂移 ⇒ G6 红）。

- [ ] **Step 4: 从源码推导 en 模板**

Run: `cmd.exe /c "node node_modules/tsx/dist/cli.mjs tests/scripts/p168-locale-extract.ts --print"`
Expected: 72 个 `newKeys`（形如 `calc_out.<alias>.row.whatif_body`），每行 `code<TAB>英文模板`

⚠️ 推导出来的 en 模板**必须与兜底渲染逐字相同**（G8 守）⇒ 若不一致 ⇒ 说明 params 没覆盖某个运行时值 ⇒ 回 Step 2 补 params。

- [ ] **Step 5: 产出中文翻译清单**

按 `code→英文模板` 逐条产出中文，写入 `tmp/b318-form1-zh.json`（**临时文件**）：
```json
{
  "calc_out.article_freshness.row.whatif_body": "🔄 假设分析：如果 12 个月的新鲜度提升到 {pct}（优秀），还需多复核 {n} 篇文章（约每月 10 篇的节奏）",
  "calc_out.article_freshness.row.break_even_body": "⚖️ 盈亏平衡：要达到 {pct}（优秀），需多复核 {n} 篇文章；按每月 10 篇的节奏约需 {months} 个月",
  "calc_out.article_freshness.row.milestone_body": "🎯 里程碑：每季度复核过期文章 —— 每年变化超过 2 次的产品需每 6 个月复核一次"
}
```

⚠️ **三条要求**：
1. **占位符集合必须与 en 模板完全一致**（`p168-locale-merge` 会校验，不一致即 exit 1）
2. **数值不得冻结**（运行时值一律走 `{param}`；**合法常量**如 `12 个月` / `10 篇` / `2 次` / `6 个月` 留在模板里是可以的 —— AGENTS.md 同族教训四：「模板里的字面量」不全是缺陷）
3. **中文必须信息量足够**（G1 判据：`zh` 信息量 ≥ `en` × 0.7；`zh === en` 会红）

- [ ] **Step 6: locale 落库**

Run: `cmd.exe /c "node node_modules/tsx/dist/cli.mjs tests/scripts/p168-locale-merge.ts tmp/b318-form1-zh.json"`
Expected: `待落库 72 键 · 缺中文 0 · 占位符不一致 0 · 中文文件里多余的键 0` ⇒ `已落库 72 键（en.json + zh.json）`

⚠️ **locale 只走这个工具落库** ⇒ 禁止手改 JSON ⇒ 键序、占位符守恒、emoji 取源由工具保证。

- [ ] **Step 7: 六道守卫全绿**

Run（逐条，**必须全绿**）：
```
node scripts/codegen-examples.mjs --check
node scripts/codegen-customfn.mjs --check
node scripts/check-i18n-completeness.mjs
node scripts/check-engine-coverage.mjs
cmd.exe /c "node node_modules/tsx/dist/cli.mjs tests/scripts/p168-token-namespace-alias.ts"
cmd.exe /c "node node_modules/tsx/dist/cli.mjs tests/scripts/p168-locale-token-parity.ts"
cmd.exe /c "node node_modules/tsx/dist/cli.mjs tests/scripts/p168-locale-roundtrip-nonratio.ts --strict"
cmd.exe /c "node node_modules/tsx/dist/cli.mjs tests/scripts/p168-en-page-parity.ts"
```
Expected: 全部 exit 0；G9 报 `100 试点 · 未记录差异 0`

⚠️ **G9 基线必须仍是 `361e6cc`** ⇒ 任何一条 `未记录差异` 都是真回归 ⇒ 停下查。

- [ ] **Step 8: 构建 + 复算混排行数**

Run: `cmd.exe /c "set SKIP_INDEXNOW=1&& pnpm build:full"`（**构建期间不跑任何测试**）
Then: `node tests/scripts/p168-mixed-language-classify.mjs`
Expected: 构建 438 页；混排行 **783 → 711**（销账 72 行）；`TERM_ENGINE_TEXT 91 → 19`；`TERM_ENGINE_ENUM 11`（Task 3 再销）；`VAR 681` 不变

> ⚠️ **口径订正（2026-12-10 实测 · 计划原口径作废）**：本步实测 **783 → 749**（销账 **34** 行）· `TERM_ENGINE_TEXT 91 → 19` · `TERM_ENGINE_ENUM 11 → 21` · `VAR 681 → 709`（VAR **不是**「不变」：保留词表规则①的输入 = zh locale 现值 ⇒ 补译后分类漂移）。

⚠️ **构建产物哈希会变**（zh 页内容变了）⇒ 复算脚本输出的 dist 哈希是**新基线**，不是回归。

- [ ] **Step 9: 浏览器层验证**

Run: `cmd.exe /c "node node_modules/tsx/dist/cli.mjs tests/scripts/p168-browser-verify.ts"`
Expected: `49 个页面检查完毕 · 问题 0 类 · 0 处`

⚠️ **24 个形态① 引擎里只有 `kb-coverage-rate` 在浏览器守卫的 DYNAMIC 清单里** ⇒ 其余 23 个的动态卡片形态**浏览器层没覆盖** ⇒ 本批**必须把 24 个引擎全部加进 DYNAMIC 清单**（Task 4 一起做）⇒ 否则「动态卡片形态退化」会静默复发。

- [ ] **Step 10: 提交**

```bash
git add src/engines src/i18n/locales/en.json src/i18n/locales/zh.json
git commit -m "fix(p168): P168 B3-18 —— 形态① 72 行中英混排令牌化（24 引擎 · zh 页三段变中文 · 英文页逐字不变）"
```

---

## Task 3: 枚举值 11 行 / 6 引擎（按分支拆 code）

**Files:**
- Modify: 6 个引擎文件（清单见下表）
- Modify: `src/i18n/locales/en.json` + `zh.json`（**删旧键 + 加新键**，同批）
- Create: `tmp/b318-enum-zh.json`（临时文件）

**Interfaces:**
- Consumes: 同 Task 2
- Produces: 每个枚举分支一个 code（params 里不再带英文枚举值）

### 6 个引擎与拆法

| slug | 引擎文件 | 旧 code（**要删**） | 新 code（**要加**） |
| --- | --- | --- | --- |
| `solopreneur-dscr-calculator` | `src/engines/real-estate/dscr-calculator.ts` | `calc_out.dscr.row.comparison` | `calc_out.dscr.row.comparison_qualifies` / `_marginal` / `_fails` |
| `solopreneur-burn-multiple-rule-of-40-calculator` | `src/engines/valuation/burn-multiple-rule-of-40-calculator.ts` | `calc_out.burn_multiple_rule_of_40.row.comparison` | `calc_out.burn_multiple_rule_of_40.row.comparison_pass` / `_borderline` / `_below` / `_fail` |
| `solopreneur-supplier-scorecard-calculator` | `src/engines/operations/supplier-scorecard-calculator.ts` | `calc_out.supplier_scorecard.row.composite` | `calc_out.supplier_scorecard.row.composite_balanced` / `_quality` / `_speed` / `_cost` |
| `solopreneur-customer-health-score-calculator` | `src/engines/retention/customer-health-score-calculator.ts` | `calc_out.customer_health_score.row.health_score` | `calc_out.customer_health_score.row.health_score_balanced` / `_quality` / `_speed` / `_cost` |
| `solopreneur-deflection-quality-calculator` | `src/engines/knowledge/deflection-quality-calculator.ts` | `calc_out.deflection_quality.row.snapshot` | `calc_out.deflection_quality.row.snapshot_kb` / `_chatbot` / `_both` |
| `solopreneur-saas-pricing-planner` | `src/engines/cost/saas-pricing-planner.ts` | `calc_out.saas_pricing_planner.row.whatif_drop_tier` | `calc_out.saas_pricing_planner.row.whatif_drop_tier_none` |

⚠️ **分支名必须与引擎里实际的枚举字面量一致**（例如 `dscr` 的 `lenderTag` 是 `' qualifies'` / `' marginal'` / `' fails'`，**带前导空格** ⇒ 拆 code 后兜底里那个空格必须**保留在兜底里**，否则英文页变了 ⇒ G9 红）。

⚠️ **每个分支的兜底 = 该分支改写前的原文逐字**（例：dscr 的 `qualifies` 分支兜底 = `Comparison: at DSCR 1.25x → max loan $371,846 qualifies`）⇒ **一个分支都不能漏、不能改**。

⚠️ **英文页行数不变**（一行仍是一行，只是 code 不同）⇒ **行数守恒**是本 Task 的关键断言。

- [ ] **Step 1: 改 6 个引擎**

参照**同引擎已有范式**（dscr 的 `health_qualifies` / `health_marginal` / `health_fails` / `health_trivial` 四分支已存在）：

```ts
// ⭐⭐ P168 B3-18：枚举值不能塞在 params 里 —— 模板只能把枚举值原样插出来
//   ⇒ zh 页上「... $581,009 fails」这种混排改不掉。
//   ⇒ 按分支拆 code（与同引擎 health_qualifies/health_marginal/health_fails 同款范式）。
const lenderTag = t >= 1.25 ? ' qualifies' : t >= 1.0 ? ' marginal' : ' fails';
const comparisonCode = t >= 1.25
  ? 'calc_out.dscr.row.comparison_qualifies'
  : t >= 1.0
    ? 'calc_out.dscr.row.comparison_marginal'
    : 'calc_out.dscr.row.comparison_fails';
results.push(
  makeToken(
    comparisonCode,
    'Comparison: at DSCR ' + dscrLabel + 'x → max loan ' + maxLoanLabel + lenderTag,
    { dscr: dscrLabel, loan: maxLoanLabel },
  ),
);
```

⚠️ **params 里不再有 `tag`** ⇒ 中文模板里对应位置写中文（如「达标」/「勉强」/「不通过」）⇒ 英文枚举值彻底不出现在 zh 页。

⚠️ **静态扫描器认裸字面量** ⇒ 上面这种三元里三个 code 都是**字面量** ⇒ 静态扫描认得 ⇒ G2 守恒成立。若某引擎的分支无法写成字面量三元 ⇒ 改用**映射表**（形如 `{ qualifies: 'calc_out.x.row.comparison_qualifies', ... }`，B3-13 协议「code 必须来自字符串字面量映射表」）。

- [ ] **Step 2: 跑两个 codegen + 删旧 locale 键**

Run: `node scripts/codegen-examples.mjs` **且** `node scripts/codegen-customfn.mjs`

⚠️ **删旧键**：`p168-locale-merge` 只**增**不删 ⇒ 旧键（`calc_out.dscr.row.comparison` 等 6 个）在 en.json + zh.json 里**必须手工删掉**（各 1 处，共 12 处）。
⚠️ **删的理由**：G2 双向守恒 —— locale 有键、引擎不声明 ⇒ 死键 ⇒ G2 立刻红。
⚠️ 删时**保持 calc_out.* 段连续**（`p168-locale-order.ts` 的 `normalizeCalcOut` 规则：calc_out.* 恒为连续一段）⇒ 删完跑一次 `node node_modules/tsx/dist/cli.mjs tests/scripts/p168-locale-order.ts`（或直接确认 `insertCalcOut` 的连续性断言不报）。

- [ ] **Step 3: 产出中文清单 + 落库**

翻译清单写 `tmp/b318-enum-zh.json` ⇒ 跑 `p168-locale-merge` 落新键（删旧键已在 Step 2 完成）。

⚠️ `p168-locale-merge` 会报「中文文件里多余的键」⇒ **旧键已删 ⇒ 不会报多余**；若报多余 ⇒ 说明某个旧键没删干净 ⇒ 回 Step 2。

- [ ] **Step 4: 六道守卫 + 行数守恒**

Run: 同 Task 2 Step 7 的 8 条命令
Extra: `node tests/scripts/p168-mixed-language-classify.mjs` ⇒ 混排行 **711 → 700**；`TERM_ENGINE_ENUM 11 → 0`

> ⚠️ **口径订正（2026-12-10 实测 · 计划原口径作废）**：本步实测 **749 → 740**（销账 **9** 行）· `TERM_ENGINE_ENUM 21 → 12`（**不是 0** —— 12 行是「params 带英文运行时值」的形态，**留给下一批**）· `VAR 709` 不变。

⚠️ **行数守恒断言**：6 个引擎的 zh 页卡片**行数必须与改前一致**（一行仍是一行）⇒ 构建后对比 `staticCard` 的行数。

- [ ] **Step 5: 构建 + 复算 + 浏览器验证**

Run: `cmd.exe /c "set SKIP_INDEXNOW=1&& pnpm build:full"` ⇒ `node tests/scripts/p168-mixed-language-classify.mjs` ⇒ 浏览器守卫
Expected: 混排行 **700**；`TERM_ENGINE_ENUM 0`；浏览器守卫 0 类 0 处

> ⚠️ **口径订正（2026-12-10 实测 · 计划原口径作废）**：本步实测 **740** · `TERM_ENGINE_ENUM 12` · `TERM_ENGINE_TEXT 19` · `VAR 709` ⇒ 浏览器守卫 0 类 0 处。

- [ ] **Step 6: 提交**

```bash
git add src/engines src/i18n/locales/en.json src/i18n/locales/zh.json
git commit -m "fix(p168): P168 B3-18 —— 枚举值 11 行中英混排按分支拆 code（6 引擎 · params 不再带英文枚举）"
```

---

## Task 4: 混排台账 + 守卫（把「行内混排」变成可机械判定、可销账的口径）

**Files:**
- Create: `tests/scripts/p168-mixed-language-ledger.ts`（**不是 test** ⇒ 不进套件计数）
- Modify: `tests/scripts/p168-browser-verify.ts`（DYNAMIC 清单扩到含 24 个形态① 引擎）
- Modify: `tests/scripts/p168-mixed-language-classify.mjs`（增加台账核对模式）

**Interfaces:**
- Consumes: Task 1 的分类器输出（`rows[]`）
- Produces: `node node_modules/tsx/dist/cli.mjs tests/scripts/p168-mixed-language-ledger.ts` ⇒ 报「台账 vs 实测」差异；退出码 0 = 一致，1 = 不一致

### 台账的形态（**和 B3-17 的 `ENGLISH_DEBT` 同款思路，但落在源码层**）

台账登记**每个混排行的 slug + 行号 + 分类**：

```ts
// P168 B3-18 —— 中英混排**行级**台账（**只能变小不能变大**）
//
// ⭐ 为什么要有它
//   B3-15 把「zh 整行英文」清零了，但「一行内中英混排」一直没被机械守
//   ⇒ 下一批还会照着一个无法复算的数字去修。
//   ⇒ 本台账把混排行逐条登记 ⇒ 新增一行未登记的混排 ⇒ 立刻红。
export const MIXED_LEDGER: Record<string, { line: number; kind: string; why: string }[]> = {
  // —— 未修的零散项（8 引擎 / 19 行）—— 下一批处理
  'solopreneur-freelance-tax-calculator': [
    { line: 3, kind: 'TERM_ENGINE_TEXT', why: '申报身份枚举（US (Self-Employed, approx) / SINGLE）—— 下一批' },
  ],
  // …
};
```

⚠️ **台账必须与实测一致**（行号会随卡片结构变化而漂 ⇒ 每批修完要**重算行号**）。

- [ ] **Step 1: 生成本批之后的台账**

Run: `node tests/scripts/p168-mixed-language-classify.mjs --json` ⇒ 取 `kind !== 'VAR'` 的 **31 行**（实测：VAR 706 + 非 VAR 31 = 737）⇒ 按 slug 分组 ⇒ 写进 `MIXED_LEDGER`（每条含 `line` / `kind` / `why`）。

⚠️ **737 行**里绝大多数是 VAR 类的合法保留 ⇒ 台账只登记 **VAR 之外**的 **31 行**。⚠️ 但 VAR 行**不是单调不增量**（保留词表规则①的输入 = zh locale 现值 ⇒ 补译会让它缩/涨）⇒ 台账同时登记 **VAR 行的总数**（`VAR_LINES = 706`，**实测现值、不是上限**）⇒ VAR 行数变了 ⇒ 也要红 ⇒ 涨或跌都要**如实登记并写明原因**（⛔ 不得为了让红变绿而放宽判据）。

- [ ] **Step 2: 写守卫断言**

判定：
1. **实测非 VAR 行集合 == 台账集合**（slug + 行号 + kind 逐条相等）⇒ 不一致即 exit 1
2. **实测 VAR 行数 == `VAR_LINES`** ⇒ 涨了即 exit 1（新增缩写/单位/品牌 ⇒ 必须登记）
3. **非 VAR 行数 == `NON_VAR_LINES`** ⇒ 少了即 exit 1（**只能变小不能变大**）

- [ ] **Step 3: 变异自检（三条变异各只红一条）**

| 变异 | 期望 |
| --- | --- |
| 台账里删一条 | 红「集合不相等」 |
| 台账里加一条不存在的 | 红「集合不相等」 |
| `VAR_LINES` 改成 682 | 红「VAR 行数涨了」 |

⚠️ 还原后 sha256 逐字节一致。

- [ ] **Step 4: 浏览器 DYNAMIC 清单扩到 24 个形态① 引擎**

Modify: `tests/scripts/p168-browser-verify.ts` 的 `DYNAMIC` 数组 ⇒ 加入本批 24 个引擎的 slug。
⚠️ 清单**硬编码**（不从 dist 运行时推导）⇒ 否则变异会让清单自己变空 ⇒ 真空绿（B3-17 同族教训四）。

- [ ] **Step 5: 浏览器守卫全绿 + 负对照**

Run: `cmd.exe /c "node node_modules/tsx/dist/cli.mjs tests/scripts/p168-browser-verify.ts"`
Expected: 页数从 49 增加（24 个引擎里除已覆盖的 1 个外新增 23 个）· **问题 0 类 · 0 处** · ALL OK

- [ ] **Step 6: 提交**

```bash
git add tests/scripts/p168-mixed-language-ledger.ts tests/scripts/p168-browser-verify.ts tests/scripts/p168-mixed-language-classify.mjs
git commit -m "test(p168): P168 B3-18 —— 中英混排行级台账 + 守卫（新增未登记混排行即红）"
```

---

## Task 5: 收尾 —— 全量验收 + CHANGELOG / AGENTS 回填 + 提交推送 + CI 核对

**Files:**
- Modify: `CHANGELOG.md`
- Modify: `AGENTS.md`
- Modify: `docs/superpowers/plans/INDEX.md`

- [ ] **Step 1: 全量套件**

Run: `cmd.exe /c "set RUN_BUILD_TESTS=1&& pnpm test:unit"`
Expected: **301 套件 / 11 批 / `# fail 0` × 11**
⚠️ 超时须 ≥3600s（1800s 会被腰斩）；⚠️ **跑套件期间禁止任何 build**（`tests/run.mjs` 并发重建 dist 会让 dist 依赖套件崩成 `ERR_MODULE_NOT_FOUND`）

- [ ] **Step 2: 构建**

Run: `cmd.exe /c "set SKIP_INDEXNOW=1&& pnpm build:full"`
Expected: 438 页

- [ ] **Step 3: CHANGELOG 回填**

新增 B3-18 段落，须含：
- **口径订正**：上一轮「112 行」的三分类判据被推翻 ⇒ 四分类实测 **TERM_LOCALE = 0** ⇒ 真实需改引擎 = **102 行 / 36 引擎**（user 拍板授权 83 行 / 29 引擎）
- **实体解码修正**：审计工具实测 **785 → 783**（原数虚高 2 行）
- **混排行复算**：783 → **700**（销账 83 行）
- **实测数字**：locale `calc_out.*` 3151 → 3151 + 新增键数；守卫全绿数；套件数；构建页数
- **同族教训**：①「有 token ⇒ 只需改 locale」是错的判据（英文可能落在 params 值里）② 审计工具必须与浏览器同口径（先解码 HTML 实体）③ 保留词表必须大小写不敏感 ④ 客户端区块识别靠行首 emoji ⇒ 令牌化必须整行
- `Total commits` 与 `active days` 按实测更新

- [ ] **Step 4: AGENTS.md 回填**

新增 P168 B3-18 段落 + 同族教训（写清四分类判据与实体解码口径）。

- [ ] **Step 5: 提交**

```bash
git add CHANGELOG.md AGENTS.md docs/superpowers/plans/INDEX.md
git commit -m "chore(p168): P168 B3-18 收尾 —— 全量验收 + CHANGELOG/AGENTS 回填"
```

- [ ] **Step 6: 推送**

Run: `git fetch origin` → 确认 `git status -sb` 显示 **0 behind** → `git push origin master` **且** `git push github master`
⚠️ **behind 时先 `git pull --rebase` 同步再 push**；⛔ 禁止 force-push。

- [ ] **Step 7: CI 核对**

Run: `https://api.github.com/repos/wlz679/forgeflow/actions/runs?head_sha=<sha>&t=<cache-buster>`
Expected: 对应 SHA 的 run `completed` / `success`（Unit tests 与 Build 全 success）
⚠️ 只核对**本批 SHA** 的 run；远端 run 有排队延迟。

---

## 自检（计划写完后逐条核对）

1. **规格覆盖**：取证工具（Task 1）· 形态① 令牌化（Task 2）· 枚举值拆 code（Task 3）· 台账+守卫（Task 4）· 验收+文档（Task 5）—— user 授权的 83 行全部有归属 ✓
2. **占位符扫描**：无 TBD / TODO / 「类似 Task N」/ 「补充错误处理」等 ✓
3. **类型一致性**：code 命名 `calc_out.<alias>.row.<kind>_body`（形态①）· `calc_out.<alias>.row.<base>_<branch>`（枚举）在 Task 2 / Task 3 / Task 4 三处一致 ✓
4. **口径一致性**：混排行数 783 → **749** → **740** → **737** 在 Task 2 Step 8 / Task 3 Step 4 / 复审修复轮 1 / Task 5 四处一致 ✓（⚠️ 计划原写的「783 → 711 → 700」**作废** —— 那个口径假设 params 不含英文运行时值）

## 维度 3 scan 声明

- **信号 ①**：`src/data/ai-pricing.json` 已含 **249 个模型条目**（2026-12-10 实测；计划原写的「276」是未复核的估计） ⇒ 保留词表必须从该文件**自动提取**型号名 ⇒ 否则新型号上线时混排行数会虚增 ⇒ 本批分类器已按此实现。
- **信号 ②**：`scripts/sync-pricing.yml` 每周一 06:00 UTC **就地重生成**客户端 customFn ⇒ 引擎 customFn 是**生成副本** ⇒ 改引擎后**必须跑 `codegen-customfn`** ⇒ 否则客户端副本漂移 ⇒ G6 立刻红。
- **信号 ③**：页面体积逼近 **200 KB/页** 阈值（本批 24 个引擎的 zh 页 127–161 KB）⇒ 长解释一律放服务端模块（不随页面下发）⇒ 客户端内联脚本只放**判据**，不放解释。
- **信号 ④**：GitHub Actions 单 job timeout 30 min、`paths-ignore: docs/**` ⇒ 计划文档提交**不触发 CI** ⇒ 代码提交**必须** CI 绿才算完。
