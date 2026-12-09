#!/usr/bin/env node
// P168 B3-18 —— 混排分类器的**变异自检台子**（**入库** · 不是 test ⇒ 不进套件计数）。
//
// ⭐ 为什么台子要入库（2026-11-27 复审 ⚠️6）
//   验收台子只躺在 tmp/ ⇒ 别人 checkout 后**复算不了** ⇒ 数字又变成「作者说过」。
//   ⇒ 本台子入 tests/scripts/（**文件名不带 .test.ts** ⇒ walkTestSuites 不收 ⇒ 套件计数不变）。
//
// ⭐ 台子**不写仓库**（2026-11-27 复审 ⚠️6 第 2 点）
//   旧台子直接改仓库的 src/i18n/locales/zh.json，且还原代码**没有 try/finally**
//   ⇒ runClassify 一抛错，locale 就留在被改坏的状态。
//   ⇒ 现在：全部改动都发生在**影子沙箱** tmp/p168-b318-shadow/ 里
//     · locale 副本  = tmp/p168-b318-shadow/locale/{zh,en}.json
//     · dist 副本    = tmp/p168-b318-shadow/dist/zh/<slug>/index.html
//   ⇒ 分类器通过 --locale-dir / --dist-root 指到影子（**只换数据源，判据不变**）
//   ⇒ 每个场景 try/finally **无条件还原**（还原 = 从仓库重新拷一份）⇒ 还原后 sha256 逐字节一致
//   ⇒ 仓库自己的 zh.json / dist 全程**只读**（台子开跑前后各校验一次 sha256）。
//
// 用法（**必须从仓库根运行**；脚本内所有 src/ 相对路径都按仓库根算）：
//      node tests/scripts/p168-mixed-language-mutation.mjs
//
// ⚠️ 断言分层（这是「每个变异恰好红 1 条」能成立的关键）
//   · G1~G6 = **全局结构断言**（任何场景下都必须绿）
//   · S<n>  = **场景断言**（每个场景只评估它自己那一条）
//   · B1~B5 = **基线数字断言**（只在**未变异**的基线跑里评估）
//   ⇒ 变异场景里 totals 的变化记作**后果（delta）**，不作为断言 ⇒ 不会连坐成「一片红」。
import { existsSync, readFileSync, writeFileSync, mkdirSync, rmSync, cpSync, copyFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';

const ROOT = resolve(import.meta.dirname, '..', '..');
const CLASSIFIER = 'tests/scripts/p168-mixed-language-classify.mjs';
const SANDBOX = resolve(ROOT, 'tmp', 'p168-b318-shadow');
const SHADOW_DIST = resolve(SANDBOX, 'dist');
const SHADOW_LOCALE = resolve(SANDBOX, 'locale');
const REPO_LOCALE = resolve(ROOT, 'src', 'i18n', 'locales');
const KINDS = ['VAR', 'TERM_LOCALE', 'TERM_ENGINE_TEXT', 'TERM_ENGINE_ENUM'];

const sha = (p) => createHash('sha256').update(readFileSync(p)).digest('hex');
const safeParse = (s) => { try { return JSON.parse(s); } catch { return null; } };

/** 跑分类器（**不抛**；把 exit code / stdout / stderr 都收回来） */
function runClassify(scriptRel, extraArgs = []) {
  const args = [scriptRel, '--json', ...extraArgs];
  try {
    const stdout = execFileSync('node', args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    return { code: 0, stdout, stderr: '', json: safeParse(stdout) };
  } catch (e) {
    const stdout = e.stdout ? String(e.stdout) : '';
    const stderr = e.stderr ? String(e.stderr) : '';
    return { code: typeof e.status === 'number' ? e.status : 1, stdout, stderr, json: safeParse(stdout) };
  }
}
const shadowArgs = () => ['--dist-root=' + SHADOW_DIST, '--locale-dir=' + SHADOW_LOCALE];

// ── 影子沙箱 ─────────────────────────────────────────────────────────────
function makeSandbox() {
  rmSync(SANDBOX, { recursive: true, force: true });
  mkdirSync(SHADOW_DIST, { recursive: true });
  mkdirSync(SHADOW_LOCALE, { recursive: true });
  cpSync(resolve(ROOT, 'dist', 'zh'), resolve(SHADOW_DIST, 'zh'), { recursive: true });
  for (const f of ['zh.json', 'en.json']) copyFileSync(resolve(REPO_LOCALE, f), resolve(SHADOW_LOCALE, f));
}
/** 还原：把影子文件从仓库重新拷一份（= 逐字节回到基线） */
function restoreSandboxFiles(files) {
  for (const f of files) {
    if (f.kind === 'locale') copyFileSync(resolve(REPO_LOCALE, f.name), resolve(SHADOW_LOCALE, f.name));
    else copyFileSync(resolve(ROOT, 'dist', 'zh', f.slug, 'index.html'), resolve(SHADOW_DIST, 'zh', f.slug, 'index.html'));
  }
}

// ── 影子里的改动工具 ─────────────────────────────────────────────────────
/** 往 locale 副本的某个键的**值**里插一个英文词 */
function insertIntoValue(txt, key, word) {
  const k = '"' + key + '": ';
  const i = txt.indexOf(k);
  if (i < 0) throw new Error('找不到 ' + key);
  let j = i + k.length + 1;
  while (j < txt.length) {
    if (txt[j] === '\\') { j += 2; continue; }
    if (txt[j] === '"') break;
    j++;
  }
  if (j >= txt.length) throw new Error('键 ' + key + ' 的值没闭合');
  return txt.slice(0, j) + ' ' + word + txt.slice(j);
}
/** 从 locale 副本里删掉一个键（连整行） */
function deleteKey(txt, key) {
  const k = '"' + key + '": ';
  const i = txt.indexOf(k);
  if (i < 0) throw new Error('找不到 ' + key);
  const lineStart = txt.lastIndexOf('\n', i) + 1;
  const lineEnd = txt.indexOf('\n', i);
  return txt.slice(0, lineStart) + txt.slice(lineEnd + 1);
}
/** dist 页里 data-calc-output-raw 属性的字节范围 */
function rawAttrRange(html) {
  const key = 'data-calc-output-raw="';
  const i = html.indexOf(key);
  if (i < 0) return null;
  const start = i + key.length;
  let k = start;
  while (k < html.length) {
    if (html[k] === '&' && html.startsWith('&quot;', k)) { k += 6; continue; }
    if (html[k] === '"') return { start, end: k };
    k++;
  }
  return null;
}
/** 把一页 raw 的前两个**非空行**对调（行数不变 ⇒ 旧的长度判据抓不到） */
function swapFirstTwoRawLines(html) {
  const r = rawAttrRange(html);
  if (!r) throw new Error('页面里找不到 data-calc-output-raw');
  const lines = html.slice(r.start, r.end).split('\n');
  const idx = lines.map((l, i) => (l.trim() ? i : -1)).filter((i) => i >= 0);
  if (idx.length < 2) throw new Error('这一页的非空行不足 2 行');
  const a = idx[0], b = idx[1];
  const t = lines[a]; lines[a] = lines[b]; lines[b] = t;
  return html.slice(0, r.start) + lines.join('\n') + html.slice(r.end);
}
/** 把 dist 页 raw 里某一处 params 的枚举值换掉（改 raw，不改渲染卡片） */
function replaceRawParam(html, from, to) {
  const r = rawAttrRange(html);
  if (!r) throw new Error('页面里找不到 data-calc-output-raw');
  const body = html.slice(r.start, r.end);
  const i = body.indexOf(from);
  if (i < 0) throw new Error('raw 里找不到 ' + from);
  const body2 = body.slice(0, i) + to + body.slice(i + from.length);
  return html.slice(0, r.start) + body2 + html.slice(r.end);
}

// ── 断言 ─────────────────────────────────────────────────────────────────
function globalAsserts(data) {
  const t = data.totals;
  return [
    { id: 'G1 mixed == 四类之和', ok: t.mixed === t.VAR + t.TERM_LOCALE + t.TERM_ENGINE_TEXT + t.TERM_ENGINE_ENUM, got: t.mixed + ' vs ' + (t.VAR + t.TERM_LOCALE + t.TERM_ENGINE_TEXT + t.TERM_ENGINE_ENUM) },
    { id: 'G2 VAR 行 translatable 为空', ok: data.rows.every((r) => r.kind !== 'VAR' || r.translatable.length === 0), got: '' },
    { id: 'G3 非 VAR 行 translatable 非空', ok: data.rows.every((r) => r.kind === 'VAR' || r.translatable.length > 0), got: '' },
    { id: 'G4 对齐无异常', ok: data.alignProblems.length === 0, got: data.alignProblems.length + ' 个' },
    { id: 'G5 rows schema 完整（line=行号/text=正文/…）', ok: data.rows.every((r) => typeof r.slug === 'string' && typeof r.line === 'number' && typeof r.text === 'string' && typeof r.kind === 'string' && Array.isArray(r.words) && Array.isArray(r.translatable) && typeof r.raw === 'string' && r.source_detail && typeof r.source_detail === 'object'), got: '' },
    { id: 'G6 kind 取值合法', ok: data.rows.every((r) => KINDS.includes(r.kind)), got: '' },
  ];
}
// ⭐⭐ 基线台账（B1~B5）—— 钉的是**当前**分类器基线，改基线必须写明理由（不许无声改数）。
//
// ⭐ 谱系（每一跳都写明「哪一行为什么动」；断言 = 最后一行）：
//   · B3-17 基线（783）：VAR 681 · TEXT 91 · ENUM 11 · LOCALE 0
//   · c7253ab 形态①（24 引擎 / 72 行整行令牌化 + 81 条 zh 模板落库）⇒ 749：VAR 708 · TEXT 18 · ENUM 23
//     - 34 行离榜（zh 卡片该行一个英文词都不剩）；26 行改判 VAR（只剩 ROI / CTR / KB 等站内保留缩写）；
//       12 行改判 ENUM（params 里带英文运行时值 {band} / {verb} / {trend} / {tier}）。
//   · cac90a2 Task 3（枚举拆 code，6 引擎）⇒ 740：VAR 709 · TEXT 19 · ENUM 12
//     - ENUM 23 → 12：11 行的英文枚举值从 params 挪进「按分支选不同 code」⇒ 改判 / 离榜。
//   · **本轮（复审修复轮 1：3 条枚举字面量补译）⇒ 737：VAR 706 · TEXT 19 · ENUM 12 · LOCALE 0**
//     - **-3 行**：attrition_cost L2（Manager → 经理层）、equity_refresh L2 / L3（High → 高）
//       这 3 行的 zh 卡片**一个英文词都不剩** ⇒ 离开混排行 ⇒ VAR 709 → 706。
//     - 其余三类不变（TEXT 19 / ENUM 12 / LOCALE 0）⇒ 本轮补译只影响这 3 行。
//     - 连带效应：保留词表规则①（zh locale 现值里的英文词 ⇒ 站内保留）少了 "manager"（635 → 634 词）；
//       余下含 "High" 的行（ai-image-cost L2）因 "high" 仍被其它模板保留 ⇒ 分类不变。
//
// ⚠️ 为什么曾经出现「注释 708/18、断言 707/19」这种自相矛盾（2026-11-27 复审指出，已对齐）：
//   · 708/18 是**第一次 build**（2 条漏译修复后、**尚未重建 dist**）的实测值；
//   · 707/19 是**第二次 build**（重建 dist 后）的实测值。
//   · 差别来自**保留词表规则①**：「quarter」译成「季度」后它退出保留词表
//     ⇒ freelance_tax L16 从 VAR 回到 TERM_ENGINE_TEXT ⇒ VAR −1 / TEXT +1。
//   · ⇒ 混排的**四分类拆分**会随落库内容漂移 ⇒ **必须以「最终 dist 构建」上的实测值为准**，
//     且落库后**必须重建 dist 再复算**，否则报出来的数字别人 checkout 后复算不出来。
//
// ⚠️ TERM_LOCALE 仍 = 0（结构性不可达，见分类器口径告警：保留词表规则①让模板字面英文进不了 translatable）。
const baseAsserts = (data) => [
  { id: 'B1 totals.mixed = 737', ok: data.totals.mixed === 737, got: data.totals.mixed },
  { id: 'B2 totals.VAR = 706', ok: data.totals.VAR === 706, got: data.totals.VAR },
  { id: 'B3 totals.TERM_ENGINE_TEXT = 19', ok: data.totals.TERM_ENGINE_TEXT === 19, got: data.totals.TERM_ENGINE_TEXT },
  { id: 'B4 totals.TERM_ENGINE_ENUM = 12', ok: data.totals.TERM_ENGINE_ENUM === 12, got: data.totals.TERM_ENGINE_ENUM },
  { id: 'B5 totals.TERM_LOCALE = 0', ok: data.totals.TERM_LOCALE === 0, got: data.totals.TERM_LOCALE },
];
const deltas = (a, b) => {
  const out = {};
  for (const k of Object.keys(a.totals)) if (a.totals[k] !== b.totals[k]) out[k] = a.totals[k] + ' → ' + b.totals[k];
  return out;
};
const kindOf = (data, slug, line) => { const r = data.rows.find((x) => x.slug === slug && x.line === line); return r ? r.kind : '(该行不在 rows[] 里)'; };
/** 基线 → 现在：**改判了分类的行**（slug + 行号 + kind 逐条比） */
const changedRows = (baseData, nowData) => {
  const bm = new Map(baseData.rows.map((r) => [r.slug + '|' + r.line, r.kind]));
  return nowData.rows.filter((r) => { const k = bm.get(r.slug + '|' + r.line); return k !== undefined && k !== r.kind; });
};

// ── 场景 ─────────────────────────────────────────────────────────────────
const SCENARIOS = [
  {
    id: 'M1',
    name: '删一条台账类条目（删 zh locale 的 calc_out.ai_image_cost.row.use_case_budget）',
    expectFail: ['SM1 目标行分类 = VAR'],
    files: [{ kind: 'locale', name: 'zh.json' }],
    assertRow: { slug: 'solopreneur-ai-image-cost-calculator', line: 64, kind: 'VAR' },
    apply() {
      const p = resolve(SHADOW_LOCALE, 'zh.json');
      const txt = deleteKey(readFileSync(p, 'utf8'), 'calc_out.ai_image_cost.row.use_case_budget');
      JSON.parse(txt);
      writeFileSync(p, txt, 'utf8');
    },
  },
  {
    id: 'M2',
    name: '加一个不存在的英文词（给 zh locale 的 calc_out.label.cost_per_context_switch 加 "refocus"）',
    expectFail: ['SM2 目标行分类 = TERM_ENGINE_TEXT'],
    files: [{ kind: 'locale', name: 'zh.json' }],
    assertRow: { slug: 'solopreneur-time-value-calculator', line: 18, kind: 'TERM_ENGINE_TEXT' },
    apply() {
      const p = resolve(SHADOW_LOCALE, 'zh.json');
      const txt = insertIntoValue(readFileSync(p, 'utf8'), 'calc_out.label.cost_per_context_switch', 'refocus');
      JSON.parse(txt);
      writeFileSync(p, txt, 'utf8');
    },
  },
  {
    id: 'M2b',
    name: '【负对照】加一个卡片里根本不存在的词 foo（brief Step 5 的字面例子）',
    expectFail: [],
    files: [{ kind: 'locale', name: 'zh.json' }],
    assertRow: null,
    apply() {
      const p = resolve(SHADOW_LOCALE, 'zh.json');
      const txt = insertIntoValue(readFileSync(p, 'utf8'), 'calc_out.article_freshness.row.snapshot', 'foo');
      JSON.parse(txt);
      writeFileSync(p, txt, 'utf8');
    },
  },
  {
    id: 'M3',
    name: '改保留词表的大小写判定（isKeep 去掉 toLowerCase ⇒ 大小写不再不敏感）',
    expectFail: ['SM3 目标行分类 = VAR'],
    files: [],
    assertRow: { slug: 'solopreneur-mrr-calculator', line: 17, kind: 'VAR' },
    script: 'tmp/p168-b318-shadow/classify-case-mut.mjs',
    apply() {
      const src = readFileSync(resolve(ROOT, CLASSIFIER), 'utf8')
        .replace("from './p168-card-text.mjs'", "from 'file:///" + resolve(ROOT, 'tests/scripts/p168-card-text.mjs').replace(/\\/g, '/') + "'")
        .replace("from './p168-tokenized-engines.mjs'", "from 'file:///" + resolve(ROOT, 'tests/scripts/p168-tokenized-engines.mjs').replace(/\\/g, '/') + "'")
        .replace('const lw = String(w).toLowerCase();\n  if (keepSet && keepSet.has(lw)) return true;', 'const lw = String(w);\n  if (keepSet && keepSet.has(lw)) return true;');
      if (!src.includes('const lw = String(w);')) throw new Error('大小写变异未命中');
      writeFileSync(resolve(SANDBOX, 'classify-case-mut.mjs'), src, 'utf8');
    },
  },
  {
    id: 'I2',
    name: 'params 轴：把 cmp-roi 那一行的枚举 params 改掉（改 dist 的 raw，不改渲染卡片）',
    expectFail: ['SI2 params 轴：被改枚举的那一行仍判 TERM_ENGINE_ENUM（改了 ⇒ fromParam 分支有牙）'],
    files: [{ kind: 'dist', slug: 'solopreneur-cmp-roi-calculator' }],
    assertRow: null,
    apply() {
      // ⚠️ 2026-11-27（复审修复轮 1）：锚点从 dscr 的 {"tag":" qualifies"} 换成 cmp-roi 的 {"band":"Excellent"}。
      //   原因：cac90a2（Task 3 枚举拆 code）把 dscr 的英文枚举从 params 挪进了「按分支选不同 code」
      //   ⇒ dscr 页的 raw 里已经没有 tag 参数 ⇒ 旧锚点找不到 ⇒ 场景直接抛错（不是判据变红，是台子坏了）。
      //   ⚠️ 选 cmp-roi 的 band 值还有个好处：它是**字符串**参数 ⇒ 对齐守卫只校验 params 的**数值**
      //   ⇒ 改它不会让分类器输出「对齐异常（不给数字）」⇒ 场景仍能测到 fromParam 分支。
      const p = resolve(SHADOW_DIST, 'zh', 'solopreneur-cmp-roi-calculator', 'index.html');
      const html = readFileSync(p, 'utf8');
      const out = replaceRawParam(html, '&#34;band&#34;:&#34;Excellent&#34;', '&#34;band&#34;:&#34; 达标&#34;');
      writeFileSync(p, out, 'utf8');
    },
    // 该场景的断言单独写（要看「哪一行被改了」）
    custom(res, base) {
      const affected = res.json.rows.find((r) => r.slug === 'solopreneur-cmp-roi-calculator' && r.raw.includes('达标'));
      const chg = changedRows(base, res.json);
      return [{
        id: 'SI2 params 轴：被改枚举的那一行仍判 TERM_ENGINE_ENUM（改了 ⇒ fromParam 分支有牙）',
        ok: !!affected && affected.kind === 'TERM_ENGINE_ENUM' && chg.length === 1,
        got: affected ? ('kind=' + affected.kind + ' · 改判行数=' + chg.length) : '（没找到被改的那一行）',
      }];
    },
  },
  {
    id: 'C1',
    name: '对齐异常：把一页 raw 的两行**对调**（行数不变 ⇒ 旧的长度判据抓不到）',
    expectFail: ['SC1 对齐守卫：变异后仍应给出与基线相同的 totals（不给数 ⇒ 守卫有牙）'],
    files: [{ kind: 'dist', slug: 'solopreneur-mrr-calculator' }],
    assertRow: null,
    apply() {
      const p = resolve(SHADOW_DIST, 'zh', 'solopreneur-mrr-calculator', 'index.html');
      writeFileSync(p, swapFirstTwoRawLines(readFileSync(p, 'utf8')), 'utf8');
    },
    custom(res, base) {
      const sameTotals = res.json !== null && JSON.stringify(res.json.totals) === JSON.stringify(base.json.totals);
      return [{
        id: 'SC1 对齐守卫：变异后仍应给出与基线相同的 totals（不给数 ⇒ 守卫有牙）',
        ok: sameTotals,
        got: 'exit=' + res.code + ' · 输出JSON=' + (res.json !== null) + (res.json ? ' · totals 与基线相同=' + sameTotals : ''),
      }, {
        id: 'SC1b 守卫生效：exit 1 + 只打问题清单（**不输出任何汇总数字**）',
        ok: res.code === 1 && res.json === null && !res.stdout.includes('混排行合计') && res.stderr.includes('对齐异常'),
        got: 'exit=' + res.code + ' · 输出JSON=' + (res.json !== null) + ' · stdout含汇总=' + res.stdout.includes('混排行合计'),
      }];
    },
  },
];

// ── 主流程 ───────────────────────────────────────────────────────────────
if (!existsSync(resolve(ROOT, 'dist', 'zh'))) {
  console.error('⚠️ dist/zh 不存在 ⇒ 先跑 pnpm build:full（台子要量 SSR 产物）');
  process.exit(1);
}
const repoZhShaBefore = sha(resolve(REPO_LOCALE, 'zh.json'));
const repoDistShaBefore = sha(resolve(ROOT, 'dist', 'zh', 'solopreneur-cmp-roi-calculator', 'index.html'));
makeSandbox();

const base = runClassify(CLASSIFIER, shadowArgs());
console.log('══ 基线跑（未变异 · 影子沙箱）══');
const baseList = base.json ? [...globalAsserts(base.json), ...baseAsserts(base.json)] : [];
for (const a of baseList) console.log('  ' + (a.ok ? '🟢' : '🔴') + ' ' + a.id + (a.got === '' ? '' : '  → ' + a.got));
const baseFail = baseList.filter((a) => !a.ok);
console.log('  基线红断言数 = ' + baseFail.length + (baseFail.length ? '（✗ 基线就不绿）' : ' ✔'));
let allOk = baseFail.length === 0 && base.code === 0;

for (const sc of SCENARIOS) {
  console.log('');
  console.log('══ ' + sc.id + ' · ' + sc.name + ' ══');
  let res = null;
  try {
    sc.apply();
    res = sc.script ? runClassify(sc.script, shadowArgs()) : runClassify(CLASSIFIER, shadowArgs());
  } finally {
    // ⭐ 无条件还原（try/finally）：影子文件从仓库重新拷一份
    restoreSandboxFiles(sc.files);
    if (sc.script) { const p = resolve(ROOT, sc.script); if (existsSync(p)) rmSync(p, { recursive: true, force: true }); }
  }
  if (!res) { console.log('  ✗ 场景执行失败'); allOk = false; continue; }
  const asserts = [];
  if (res.json) asserts.push(...globalAsserts(res.json));
  else console.log('  ⏭ 全局结构断言：分类器**没有输出 JSON**（对齐异常 ⇒ 正确地不给数字）⇒ 本场景不评估');
  if (sc.custom) asserts.push(...sc.custom(res, base.json));
  else if (sc.assertRow) {
    const kind = res.json ? kindOf(res.json, sc.assertRow.slug, sc.assertRow.line) : '(无 JSON)';
    asserts.push({ id: 'S' + sc.id + ' 目标行分类 = ' + sc.assertRow.kind, ok: kind === sc.assertRow.kind, got: kind });
  }
  const failed = asserts.filter((a) => !a.ok);
  for (const a of asserts) console.log('  ' + (a.ok ? '🟢' : '🔴') + ' ' + a.id + (a.got === '' ? '' : '  → ' + a.got));
  const gotFail = failed.map((a) => a.id);
  const match = JSON.stringify(gotFail.slice().sort()) === JSON.stringify(sc.expectFail.slice().sort());
  console.log('  ⇒ 红断言数 = ' + failed.length + '（期望 ' + sc.expectFail.length + '）· ' + (match ? '✔ 与期望一致' : '✗ 期望 ' + JSON.stringify(sc.expectFail) + ' 实得 ' + JSON.stringify(gotFail)));
  console.log('  ⇒ totals 变化：' + (res.json ? JSON.stringify(deltas(base.json, res.json)) : '(未输出 JSON ⇒ 无数字)')); 
  if (!match) allOk = false;
  // 还原校验：影子文件必须逐字节回到基线
  const restored = sc.files.every((f) => f.kind === 'locale'
    ? sha(resolve(SHADOW_LOCALE, f.name)) === sha(resolve(REPO_LOCALE, f.name))
    : sha(resolve(SHADOW_DIST, 'zh', f.slug, 'index.html')) === sha(resolve(ROOT, 'dist', 'zh', f.slug, 'index.html')));
  const after = runClassify(CLASSIFIER, shadowArgs());
  const outOk = after.code === 0 && after.json && JSON.stringify(after.json.totals) === JSON.stringify(base.json.totals);
  console.log('  ⇒ 还原校验：影子 sha256 ' + (restored ? '✔ 逐字节一致' : '✗ 不一致') + ' · 重跑 totals ' + (outOk ? '✔ 回到基线' : '✗ 未回基线'));
  if (!restored || !outOk) allOk = false;
}

// 仓库自身必须**只读**
const repoZhShaAfter = sha(resolve(REPO_LOCALE, 'zh.json'));
const repoDistShaAfter = sha(resolve(ROOT, 'dist', 'zh', 'solopreneur-cmp-roi-calculator', 'index.html'));
const repoUntouched = repoZhShaBefore === repoZhShaAfter && repoDistShaBefore === repoDistShaAfter;
console.log('');
console.log('  ⇒ 仓库只读校验：src/i18n/locales/zh.json ' + (repoZhShaBefore === repoZhShaAfter ? '✔ 未被改' : '✘ 被改了') +
  ' · dist/zh/solopreneur-cmp-roi-calculator ' + (repoDistShaBefore === repoDistShaAfter ? '✔ 未被改' : '✘ 被改了'));
if (!repoUntouched) allOk = false;
rmSync(SANDBOX, { recursive: true, force: true });
console.log(allOk ? '✔ 全部变异自检通过（影子沙箱已清理）' : '✗ 有变异自检未通过');
process.exit(allOk ? 0 : 1);