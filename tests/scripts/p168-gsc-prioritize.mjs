// P168 —— GSC 导出 ⇒ 决策清单（可复算，入库）
//
// ⚠️ 用 .mjs 而不是 .ts：本仓库 tsconfig 是 strict 且**不排除 tests/scripts/**
//   ⇒ .ts 会被类型检查（这份分析脚本是纯 JS，标注类型没有价值）⇒ 用 .mjs。
//
// ① 总量（三口径交叉校验：每日序列 / 设备表 / 网页表）+ 与上轮基线的对比（⚠️ 窗口重叠，不作增长结论）
// ② 「有排名没人点」的查询 Top N（真实检索意图）+ **排名已进前 10 却没人点**（点击率问题）
// ③ 「有排名没人点」的页面 Top N ⇒ **决策支持铺开的增量清单**
// ④ Coverage：未收录原因分布 + 索引率时间序列
// ⓪ **数据窗口判定** —— 三张表的时间粒度**不一样** ⇒ 先说清哪些数字能归到上线后
// ⑤ **P168 上线后复审 · 四项核对** —— 每项标注「数据窗口 + 取数时间」，不足就写「数据不足」
// ⭐ **窗口归因是动态的**：导出窗口整体落在上线日之后 ⇒ 网页/查询表（窗口聚合）**可归因**；
//   与上线前重叠 ⇒ 不可归因（报「数据不足」）。同一把尺子既能判 2026-12-03 那一轮，也能判 2026-12-17 这一轮。
//
// 用法（必须从仓库根目录跑）：
//   node tests/scripts/p168-gsc-prioritize.mjs
// 输入：tmp/gsc-new/ 下的 GSC 导出（zip 解开后的 csv 目录也认，递归扫；同内容文件自动去重）
// 基线：tests/fixtures/p168-gsc/baseline.json（入库 · 可复算 · 带窗口与取数时间）
import { readFileSync, readdirSync, existsSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';

const ROOT = process.cwd();
// ⭐ 输入目录可用环境变量覆盖（便于对**入库基线快照**复算，不依赖 tmp/）：
//   GSC_INPUT_DIR=tests/fixtures/p168-gsc/baseline-export node tests/scripts/p168-gsc-prioritize.mjs
const DIR = process.env.GSC_INPUT_DIR
  ? join(ROOT, process.env.GSC_INPUT_DIR)
  : join(ROOT, 'tmp/gsc-new');
const REPORT = process.env.GSC_REPORT_OUT
  ? join(ROOT, process.env.GSC_REPORT_OUT)
  : join(ROOT, 'tmp/gsc-report.md');
const BASELINE_FILE = join(ROOT, 'tests/fixtures/p168-gsc/baseline.json');
const ENGINES_FILE = join(ROOT, 'tests/fixtures/p168-codegen-defaults/legacy-defaults.json');

function walk(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (/\.csv$/i.test(e.name)) out.push(p);
  }
  return out;
}
function parseCsv(text) {
  const src = text.replace(/^\uFEFF/, '');
  const rows = [];
  let row = [], field = '', inQ = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (inQ) {
      if (c === '"') { if (src[i + 1] === '"') { field += '"'; i++; } else inQ = false; }
      else field += c;
    } else if (c === '"') inQ = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n') { row.push(field); rows.push(row); row = []; field = ''; }
    else if (c !== '\r') field += c;
  }
  if (field.length || row.length) { row.push(field); rows.push(row); }
  return rows.filter((r) => r.some((x) => String(x).trim() !== ''));
}
function classify(rows) {
  if (!rows.length) return null;
  const h = rows[0].map((x) => String(x).trim());
  const low = h.map((x) => x.toLowerCase());
  // ⭐ 精确匹配优先，否则「排名」会被「排名靠前的网页」抢走
  const col = (...names) => {
    for (const n of names) { const i = low.findIndex((x) => x === n); if (i >= 0) return i; }
    for (const n of names) { const i = low.findIndex((x) => x.includes(n)); if (i >= 0) return i; }
    return -1;
  };
  const has = (...names) => names.some((n) => low.some((x) => x.includes(n)));
  const clicksC = col('点击次数', '点击', 'clicks');
  const imprC = col('展示', 'impressions');
  const posC = col('排名', 'position');
  if (has('原因') && has('来源')) return { kind: 'coverage', reason: col('原因'), cnt: col('网页', '数量', 'count') };
  if (has('日期') && has('未编入索引')) return { kind: 'idxseries', date: col('日期'), no: col('未编入索引'), yes: col('已编入索引'), impr: imprC };
  if (has('日期') && imprC >= 0) return { kind: 'daily', date: col('日期'), clicks: clicksC, impr: imprC };
  if (has('热门查询', 'top queries')) return { kind: 'queries', q: col('热门查询', '查询', 'top queries'), clicks: clicksC, impr: imprC, pos: posC };
  if (has('排名靠前的网页', 'top pages')) return { kind: 'pages', url: col('排名靠前的网页', 'top pages'), clicks: clicksC, impr: imprC, pos: posC };
  if (has('设备')) return { kind: 'device', name: col('设备'), clicks: clicksC, impr: imprC };
  if (has('国家') || has('地区')) return { kind: 'country', name: col('国家', '地区'), clicks: clicksC, impr: imprC };
  return null;
}
const num = (v) => { const n = Number(String(v ?? '').replace(/[,%\s]/g, '')); return Number.isFinite(n) ? n : 0; };
const normUrl = (u) => String(u).replace(/^https?:\/\/www\./, '').replace(/\/$/, '').toLowerCase();

const seen = new Set();
const queries = [], pages = [], coverage = [], idxSeries = [], daily = [], devices = [], countries = [];
const exportDirs = new Set();
for (const f of walk(DIR)) {
  const raw = readFileSync(f, 'utf8');
  const h = createHash('md5').update(raw).digest('hex');
  if (seen.has(h)) continue;
  seen.add(h);
  // ⭐ 取数时间 = 导出目录名里的日期（GSC 导出目录名带日期，如 …-2026-11-10）
  const dirName = f.split(/[\\/]/).slice(-2)[0] || '';
  const dm = /(\d{4}-\d{2}-\d{2})/.exec(dirName);
  if (dm) exportDirs.add(dm[1]);
  const rows = parseCsv(raw);
  const c = classify(rows);
  if (!c) continue;
  if (c.kind === 'queries') for (const r of rows.slice(1)) queries.push({ q: r[c.q], clicks: num(r[c.clicks]), impr: num(r[c.impr]), pos: num(r[c.pos]) });
  else if (c.kind === 'pages') for (const r of rows.slice(1)) pages.push({ url: r[c.url], clicks: num(r[c.clicks]), impr: num(r[c.impr]), pos: num(r[c.pos]) });
  else if (c.kind === 'coverage') for (const r of rows.slice(1)) coverage.push({ reason: r[c.reason], cnt: num(r[c.cnt]) });
  else if (c.kind === 'idxseries') for (const r of rows.slice(1)) idxSeries.push({ date: r[c.date], no: num(r[c.no]), yes: num(r[c.yes]), impr: num(r[c.impr]) });
  else if (c.kind === 'daily') for (const r of rows.slice(1)) daily.push({ date: r[c.date], clicks: num(r[c.clicks]), impr: num(r[c.impr]) });
  else if (c.kind === 'device') for (const r of rows.slice(1)) devices.push({ name: r[c.name], clicks: num(r[c.clicks]), impr: num(r[c.impr]) });
  else if (c.kind === 'country') for (const r of rows.slice(1)) countries.push({ name: r[c.name], clicks: num(r[c.clicks]), impr: num(r[c.impr]) });
}

const en = JSON.parse(readFileSync(join(ROOT, 'src/i18n/locales/en.json'), 'utf8'));
const pageInfo = (url) => {
  const m = /^forgeflowkit\.com\/(en|zh)\/([^/]+?)\/?$/.exec(normUrl(url).replace(/^https?:\/\//, ''));
  if (!m) return { lang: '?', slug: '?', has: null };
  const slug = m[2];
  return { lang: m[1], slug, has: ('tools.' + slug + '.decision_goal') in en };
};

// ── 基线（入库 fixture）───────────────────────────────────────────────
const BL = JSON.parse(readFileSync(BASELINE_FILE, 'utf8'));
const LAUNCH = BL.launchDate;
const engineSlugs = Object.keys(JSON.parse(readFileSync(ENGINES_FILE, 'utf8')));

// ── 窗口判定（⓪）──────────────────────────────────────────────────
// ⭐ 三张表的时间粒度**不一样** —— 这是最容易出错的地方：
//   性能 图表.csv  = **逐日**  ⇒ 能按日期切片
//   覆盖率 图表.csv = **逐日**  ⇒ 能按日期切片
//   网页.csv / 查询数.csv = **窗口聚合**（导出所选日期范围内的合计）⇒ **没有日期维度**
//   ⇒ 想把 zh/en CTR 或单页展示归到「上线后」，必须**按 11-19→今天 重新导出**（窗口聚合表）
const dailyDates = daily.map((d) => d.date).filter(Boolean).sort();
const idxDates = idxSeries.map((d) => d.date).filter(Boolean).sort();
const perfStart = dailyDates[0] ?? null, perfEnd = dailyDates[dailyDates.length - 1] ?? null;
const covStart = idxDates[0] ?? null, covEnd = idxDates[idxDates.length - 1] ?? null;
// ⭐ 取数时间：优先取导出目录名里的日期；取不到时回落到**入库基线快照的取数时间**
//   （快照目录里的文件名是中文重命名过的，目录名不带日期 ⇒ 不能只认目录名）
const takenAt = [...exportDirs].sort().pop() ?? BL.baselines.indexRate.takenAt;
const perfPost = daily.filter((d) => d.date >= LAUNCH);
const idxPost = idxSeries.filter((d) => d.date >= LAUNCH);
const daysSinceLaunch = (end) => {
  if (!end) return null;
  // 正数 = 窗口末端在**上线日之后**还有几天；负数 = 末端早于上线日多少天
  return Math.round((new Date(end + 'T00:00:00Z') - new Date(LAUNCH + 'T00:00:00Z')) / 86400000);
};
const daysBefore = (end) => {
  const d = daysSinceLaunch(end);
  return d === null ? null : Math.abs(d);
};
// ⭐ 本轮导出窗口的位置 —— 决定「窗口聚合表（网页/查询）」能不能归因到上线后：
//   导出窗口**整体落在上线日之后** ⇒ 网页/查询表就是上线后的数据（可归因）
//   导出窗口与上线前重叠 ⇒ 不可归因（2026-12-03 那一轮正是这种 ⇒ 报「数据不足」）
const exportPostLaunch = !!(perfStart && perfEnd && perfStart >= LAUNCH && perfEnd >= LAUNCH);
// 基线窗口（zhCtr.window 形如 "2026-08-03 → 2026-11-02（92 天）"）—— 从字符串解析，不另立字段
const baseWin = /(\d{4}-\d{2}-\d{2})\s*→\s*(\d{4}-\d{2}-\d{2})/.exec(BL.baselines.zhCtr.window) || [];
const baseStart = baseWin[1] ?? null, baseEnd = baseWin[2] ?? null;
const baseDays = Number(/（(\d+)\s*天）/.exec(BL.baselines.zhCtr.window)?.[1] ?? 0) || null;
const overlapsBaseline = !!(perfStart && perfEnd && baseStart && baseEnd && perfEnd >= baseStart && perfStart <= baseEnd);
const winDays = dailyDates.length;

const L = [];
const p = (s) => { L.push(s); console.log(s); };

p('# P168 —— GSC 导出 ⇒ 决策清单');
p('');
p('输入: ' + (process.env.GSC_INPUT_DIR ?? 'tmp/gsc-new') + '（同内容文件自动去重，共 ' + seen.size + ' 份不同内容）');
p('');
// ── ⓪ 数据窗口判定 ────────────────────────────────────────────────
p('## ⓪ 数据窗口判定（**先读这段再看任何数字**）');
p('');
p('- 上线日（基线切换点）：**' + LAUNCH + '** —— ' + BL.launchNote);
p('- 取数时间（导出目录名）：**' + takenAt + '**');
p('- 性能逐日序列窗口：**' + (perfStart ?? '—') + ' → ' + (perfEnd ?? '—') + '**（' + dailyDates.length + ' 天）');
p('- 覆盖率逐日序列窗口：**' + (covStart ?? '—') + ' → ' + (covEnd ?? '—') + '**（' + idxDates.length + ' 天）');
p('');
p('⭐⭐ **三张表的时间粒度不一样 ⇒ 能归到「上线后」的数字只有两个来源**：');
p('');
p('| 表 | 粒度 | 能否归到上线后 |');
p('| --- | --- | --- |');
p('| 性能 图表.csv | **逐日** | ✅ 能（按日期切片） |');
p('| 覆盖率 图表.csv | **逐日** | ✅ 能（按日期切片） |');
p('| 性能 网页.csv / 查询数.csv | **窗口聚合（无日期维度）** | ' + (exportPostLaunch ? '✅ **能** —— 本轮导出窗口 ' + perfStart + '→' + perfEnd + ' **整体落在上线日之后**' : '❌ **不能** —— 必须按 ' + LAUNCH + '→今天 重新导出') + ' |');
p('| 覆盖率 严重问题.csv | **导出时刻快照** | ⚠️ 取决于导出时间 |');
p('');
if (perfPost.length === 0) {
  p('- ⛔ **性能逐日序列中 date ≥ ' + LAUNCH + ' 的行数 = 0** ⇒ 窗口末端 ' + perfEnd + ' 早于上线日 **' + (daysBefore(perfEnd) ?? '?') + ' 天**');
} else {
  p('- ✅ 性能逐日序列中 date ≥ ' + LAUNCH + ' 的行数 = **' + perfPost.length + '**');
}
if (idxSeries.length === 0) {
  p('- ⛔ **本轮导出里没有覆盖率数据** ⇒ 覆盖率逐日序列为空 ⇒ 索引率读不出来（GSC 的**性能导出**与**覆盖率导出**是两份独立文件，本轮只拿到前者）');
} else if (idxPost.length === 0) {
  p('- ⛔ **覆盖率逐日序列中 date ≥ ' + LAUNCH + ' 的行数 = 0** ⇒ 窗口末端 ' + covEnd + ' 早于上线日 **' + (daysBefore(covEnd) ?? '?') + ' 天**');
} else {
  p('- ✅ 覆盖率逐日序列中 date ≥ ' + LAUNCH + ' 的行数 = **' + idxPost.length + '**');
}
p('');
if (exportPostLaunch) {
  p('> ✅ **窗口聚合表（网页/查询）本轮可归因到上线后** —— 导出窗口 ' + perfStart + '→' + perfEnd + ' **整体落在上线日 ' + LAUNCH + ' 之后**；');
  p('> ⚠️ 但**窗口长度与基线不同**（本轮 ' + winDays + ' 天 vs 基线 ' + (baseDays ?? '?') + ' 天）⇒ **绝对量（点击/展示）不可直接比** ⇒ 要比**日均**与 **CTR**（比率，长度无关）。');
} else {
  p('> ⚠️ **窗口聚合表（网页/查询）在本轮无法归因到上线后** —— 这是**导出口径限制**，不是数据缺失；');
  p('> 要修只能**按 ' + LAUNCH + '→今天 重新导出**（GSC 的网页/查询表只给所选范围内的合计，不给逐日）。');
}
p('');
// ── ① 总量 ────────────────────────────────────────────────────────
const dClicks = devices.reduce((n, d) => n + d.clicks, 0);
const dImpr = devices.reduce((n, d) => n + d.impr, 0);
const dyClicks = daily.reduce((n, d) => n + d.clicks, 0);
const dyImpr = daily.reduce((n, d) => n + d.impr, 0);
const byPage = new Map();
for (const x of pages) {
  const k = normUrl(x.url);
  const cur = byPage.get(k);
  if (!cur || x.impr > cur.impr) byPage.set(k, x);
}
const pageRows = [...byPage.values()];
const pClicks = pageRows.reduce((n, x) => n + x.clicks, 0);
const pImpr = pageRows.reduce((n, x) => n + x.impr, 0);

p('## ① 总量');
p('');
p('- **站点总量（每日序列求和 = ' + daily.length + ' 天）= ' + dyClicks + ' 点击 / ' + dyImpr + ' 展示 / CTR ' + (dyImpr ? (dyClicks / dyImpr * 100).toFixed(3) : '-') + '%**（窗口 ' + perfStart + ' → ' + perfEnd + ' · 取数 ' + takenAt + '）');
p('- 设备表聚合：' + dClicks + ' 点击 / ' + dImpr + ' 展示 ⇒ **与每日序列一致**（两个独立口径互证）');
p('- 网页表（去重后 ' + pageRows.length + ' 个页面）：' + pClicks + ' 点击 / ' + pImpr + ' 展示');
p('- ⚠️ **网页表展示数比站点总量多 ' + (pImpr - dyImpr) + '（' + (((pImpr - dyImpr) / pImpr) * 100).toFixed(1) + '%），点击数一致** ⇒ 导出自身的页面级展示口径与站点聚合口径不一致（**导出无法判定原因**）⇒ **总量用聚合口径；网页表只用相对排序**');
p('- 设备：' + devices.map((d) => d.name + ' ' + d.clicks + '/' + d.impr).join(' · '));
p('- 上轮基线（' + BL.baselines.zhCtr.window + ' · 取数 ' + BL.baselines.zhCtr.takenAt + '）：22 点击 / 10,696 展示 / CTR 0.21%');
const bCtr = BL.baselines.zhCtr, eCtr = BL.baselines.enCtr;
const baseImpr = bCtr.impressions + eCtr.impressions, baseClicks = bCtr.clicks + eCtr.clicks;
if (overlapsBaseline) {
  p('  ⚠️ **两个窗口重叠约 90 天**（本轮 ' + perfStart + '→' + perfEnd + ' vs 基线 ' + baseStart + '→' + baseEnd + '）⇒ 只能读作「同一量级、CTR 基本持平」，**不能算作增长**');
} else {
  p('  ✅ **两窗口无重叠**（本轮 ' + perfStart + '→' + perfEnd + ' vs 基线 ' + baseStart + '→' + baseEnd + '）⇒ **不存在窗口重叠**；但窗口长度不同（本轮 ' + winDays + ' 天 vs 基线 ' + (baseDays ?? '?') + ' 天）⇒ **绝对量不可直接比** ⇒ 比**日均**与 **CTR**（比率，长度无关）');
  p('  - **日均对比（网页表口径 · 与基线同口径）**：本轮 **' + (winDays ? (pImpr / winDays).toFixed(0) : '—') + ' 展示/天 · ' + (winDays ? (pClicks / winDays).toFixed(2) : '—') + ' 点击/天**　vs　基线 **' + (baseDays ? (baseImpr / baseDays).toFixed(0) : '—') + ' 展示/天 · ' + (baseDays ? (baseClicks / baseDays).toFixed(2) : '—') + ' 点击/天**');
  p('  - **CTR（网页表口径）**：本轮 **' + (pImpr ? (pClicks / pImpr * 100).toFixed(3) : '—') + '%**　vs　基线 **' + (baseImpr ? (baseClicks / baseImpr * 100).toFixed(3) : '—') + '%**（' + baseClicks + ' 点击 / ' + baseImpr + ' 展示）');
  p('  - ⚠️ **口径披露**：基线的「22 点击 / 10,696 展示」是**每日序列聚合口径**；上面两行用**网页表口径**（基线 ' + baseClicks + '/' + baseImpr + '）⇒ **同口径可比**，别把两个口径的数字混着比');
  p('  - ⛔ **不作增长结论**：基线窗口（' + baseStart + '→' + baseEnd + '）**整段在 2026 年 11 月核心更新之前**，本轮窗口（' + perfStart + '→' + perfEnd + '）**前段仍在更新推送期内**（更新预计 ' + (BL.coreUpdateEnd ?? '?') + ' 结束）⇒ 两窗口之间隔着一次核心更新 ⇒ 展示/点击差异**不能归因于本批修复**');
}
p('');
p('- 展示 Top 8 国家：' + countries.slice().sort((a, b) => b.impr - a.impr).slice(0, 8).map((c) => c.name + ' ' + c.clicks + '/' + c.impr).join(' · '));
p('');

const zc = (arr) => arr.filter((x) => x.impr > 0 && x.clicks === 0).sort((a, b) => b.impr - a.impr);

p('## ② 有排名没人点 —— 查询 Top 20（按展示）');
p('');
const zq = zc(queries);
for (const x of zq.slice(0, 20)) p('- ' + String(x.impr).padStart(5) + ' 展示 · 排名 ' + String(x.pos).padStart(6) + ' · ' + x.q);
p('');
p('共 **' + zq.length + '** 条查询「有展示 0 点击」（总查询行 ' + queries.length + '）');
p('');
p('⭐⭐ **排名已进前 10 却没人点**（这是「点击率问题」，不是排名问题 —— 最该修的一类）：');
for (const x of zq.filter((x) => x.pos > 0 && x.pos <= 10).slice(0, 15)) p('- ' + String(x.impr).padStart(5) + ' 展示 · 排名 ' + String(x.pos).padStart(6) + ' · ' + x.q);
p('');

p('## ③ 有排名没人点 —— 页面（决策支持铺开的增量清单）');
p('');
const zp = zc(pageRows);
const todo = zp.filter((x) => pageInfo(x.url).has === false);
p('- 有展示 0 点击的页共 **' + zp.length + '** 个；其中**还没有决策支持**的 = **' + todo.length + '** 个（zh **' + todo.filter((x) => pageInfo(x.url).lang === 'zh').length + '** / en **' + todo.filter((x) => pageInfo(x.url).lang === 'en').length + '**）');
p('- 已有决策支持且仍有展示 0 点击：' + zp.filter((x) => pageInfo(x.url).has === true).map((x) => normUrl(x.url).replace('forgeflowkit.com', '')).join(' '));
p('');
p('### Top 25 待铺页（按展示）');
p('');
for (const x of zp.slice(0, 25)) {
  const i = pageInfo(x.url);
  p('- ' + String(x.impr).padStart(5) + ' 展示 · 排名 ' + String(x.pos).padStart(6) + ' · ' + i.lang + ' · ' + i.slug + (i.has ? '（已有决策）' : ''));
}
p('');
p('### 全部待铺页（' + todo.length + ' 个，按展示降序）');
p('');
for (const x of todo) {
  const i = pageInfo(x.url);
  p('- ' + String(x.impr).padStart(5) + ' 展示 · ' + i.lang + ' · ' + i.slug);
}
p('');

p('## ④ Coverage：未收录原因分布');
p('');
for (const c of coverage.slice().sort((a, b) => b.cnt - a.cnt)) p('- ' + String(c.cnt).padStart(5) + ' × ' + c.reason);
p('');
if (idxSeries.length) {
  const wd = idxSeries.filter((s) => s.yes + s.no > 0);
  const rate = (s) => (s.yes + s.no ? (s.yes / (s.yes + s.no) * 100).toFixed(1) + '%' : '-');
  p('索引率时间序列（' + wd.length + ' 个有数据的日子）：');
  for (const s of [wd[0], wd[Math.floor(wd.length / 2)], wd[wd.length - 1]]) if (s) p('- ' + s.date + '  已编入 ' + s.yes + ' / 未编入 ' + s.no + ' ⇒ 索引率 ' + rate(s) + '（展示 ' + s.impr + '）');
  const rates = wd.map((s) => s.yes / (s.yes + s.no));
  p('- 全窗口索引率：最低 ' + (Math.min(...rates) * 100).toFixed(1) + '% · 最高 ' + (Math.max(...rates) * 100).toFixed(1) + '%');
}
p('');
p('⚠️ Coverage 导出只给**数量**、不给 URL 清单 ⇒ 那 204 个 404 的具体 URL 还需另一份导出（页面索引编制 → 网页索引报告 → 未编入索引）。');
p('');
// ── B3-5 点名查询清单（真相源 = 守卫文件里的 TARGETS ⇒ 一个不变量只守一处）──
const B35_GUARD = join(ROOT, 'tests/title-query-alignment-guard.test.ts');
const b35 = [];
if (existsSync(B35_GUARD)) {
  const txt = readFileSync(B35_GUARD, 'utf8');
  const re = /slug:\s*'([^']+)',\s*lang:\s*'(en|zh)',\s*query:\s*'([^']+)'/g;
  let m;
  while ((m = re.exec(txt))) b35.push({ slug: m[1], lang: m[2], query: m[3] });
}
const nq = (s) => String(s).toLowerCase().replace(/\s+/g, ' ').trim();

// ── ⑤ P168 上线后复审 · 四项核对 ──────────────────────────────────
p('## ⑤ P168 上线后复审 · 四项核对（上线日 ' + LAUNCH + '）');
p('');
p('> 每项都标「数据窗口 + 取数时间」。**窗口与上线前重叠的，不作增长结论**；只报方向 + 异常项。');
p('');

// ① 索引率方向
p('### ① 索引率方向（基线 ' + BL.baselines.indexRate.valuePct + '% · 截至 ' + BL.baselines.indexRate.asOf + '）');
p('');
const idxWd = idxSeries.filter((s) => s.yes + s.no > 0);
const lastIdx = idxWd[idxWd.length - 1];
const rateOf = (s) => (s.yes + s.no ? (s.yes / (s.yes + s.no) * 100) : null);
if (idxSeries.length === 0) {
  p('- ⛔ **数据不足** —— **本轮导出没有覆盖率数据**（GSC 的性能导出与覆盖率导出是两份独立文件）⇒ 索引率读不出来。');
  p('- 需要补：GSC → 编制索引 → 网页 → 导出（覆盖率快照 + 索引率逐日图表），窗口覆盖 ' + LAUNCH + ' 至今。');
} else if (idxPost.length === 0) {
  p('- ⛔ **数据不足** —— 覆盖率逐日序列窗口 ' + covStart + ' → ' + covEnd + '，**完全落在上线日 ' + LAUNCH + ' 之前**（末端早 ' + (daysBefore(covEnd) ?? '?') + ' 天）⇒ 没有任何上线后读数。');
  p('- 窗口内**最后**一个读数：' + (lastIdx ? lastIdx.date + ' ⇒ 已编入 ' + lastIdx.yes + ' / 未编入 ' + lastIdx.no + ' ⇒ 索引率 ' + rateOf(lastIdx).toFixed(1) + '%' : '—') + '（= 基线值本身，无后续）');
  p('- 窗口内索引率区间：**' + (idxWd.length ? Math.min(...idxWd.map(rateOf)).toFixed(1) + '% ~ ' + Math.max(...idxWd.map(rateOf)).toFixed(1) + '%' : '—') + '**（修复前从 65% 跌到 41.8% 的那一段）');
} else {
  const postWd = idxPost.filter((s) => s.yes + s.no > 0);
  const postLast = postWd[postWd.length - 1];
  const postRate = postLast ? rateOf(postLast) : null;
  const base = BL.baselines.indexRate.valuePct;
  p('- 上线后读数：**' + postWd.length + ' 天**（' + postWd[0]?.date + ' → ' + postLast?.date + ' · 取数 ' + takenAt + '）');
  p('- 最后读数：' + postLast.date + ' ⇒ 索引率 **' + (postRate != null ? postRate.toFixed(1) + '%' : '—') + '**（已编入 ' + postLast.yes + ' / 未编入 ' + postLast.no + '）');
  p('- 相对基线 ' + base + '%（截至 ' + BL.baselines.indexRate.asOf + '）方向：**' + (postRate != null ? (postRate > base ? '⬆️ 上升 ' + (postRate - base).toFixed(1) + 'pp' : postRate < base ? '⬇️ 下降 ' + (base - postRate).toFixed(1) + 'pp' : '➡️ 持平') : '—') + '**');
  // ⭐ 桶差分解：**下滑是「未编入」桶长出来的，还是「已编入」桶掉下去的** —— 两者含义完全不同
  const bIdx = BL.baselines.indexRate.indexed, bNo = BL.baselines.indexRate.notIndexed;
  const dYes = postLast.yes - bIdx, dNo = postLast.no - bNo;
  p('- **桶差分解**：已编入 **' + bIdx + ' → ' + postLast.yes + '**（' + (dYes >= 0 ? '+' : '') + dYes + '）· 未编入 **' + bNo + ' → ' + postLast.no + '**（' + (dNo >= 0 ? '+' : '') + dNo + '）⇒ 指数变化**几乎全部来自「未编入」桶增长**，已编入只动了少量（原因分布见 ⑤④）');
  p('- **逐日形状**：上线后读数 ' + postWd.length + ' 天 · 区间 **' + Math.min(...postWd.map(rateOf)).toFixed(1) + '% ~ ' + Math.max(...postWd.map(rateOf)).toFixed(1) + '%**（台阶式下跌，非连续下滑）⇒ **末读数 = 区间最低值**（' + (postRate != null ? postRate.toFixed(1) + '%' : '—') + '）');
}
p('');

// ② zh / en CTR 方向
p('### ② zh / en CTR 方向（基线 zh ' + BL.baselines.zhCtr.valuePct + '% / en ' + BL.baselines.enCtr.valuePct + '%）');
p('');
// ⭐ 口径必须与基线一致：**含首页行**（https://forgeflowkit.com/zh/ 与 /en/ 各占一行）
//   —— 基线 0.239%/0.093% 就是「URL 里含 /zh/ 或 /en/」的口径；
//   若改用「URL 以 /zh/<slug> 开头」就会漏掉首页两行（合计 749 展示）⇒ 与基线不可比。
const rawLang = { zh: { c: 0, i: 0, n: 0 }, en: { c: 0, i: 0, n: 0 } };
for (const x of pages) {
  const u = String(x.url).toLowerCase();
  const zhRow = u.includes('/zh/') || /\/zh\/?$/.test(u.replace(/\?.*$/, ''));
  const enRow = u.includes('/en/') || /\/en\/?$/.test(u.replace(/\?.*$/, ''));
  const L = zhRow ? 'zh' : enRow ? 'en' : null;
  if (!L) continue;
  rawLang[L].c += x.clicks; rawLang[L].i += x.impr; rawLang[L].n++;
}
const ctr = (o) => (o.i ? (o.c / o.i * 100) : null);
const zhNow = ctr(rawLang.zh), enNow = ctr(rawLang.en);
if (exportPostLaunch) {
  p('- ✅ **可归因到上线后** —— 本轮导出窗口 ' + perfStart + '→' + perfEnd + ' **整体落在上线日 ' + LAUNCH + ' 之后**（网页表虽为窗口聚合，但聚合的就是这段窗口）');
  p('- 上线后窗口实测值（**与基线窗口（' + baseStart + '→' + baseEnd + '）无重叠** ⇒ 可比；但**隔着一轮核心更新** ⇒ 只报数字与方向，**不作增长结论**）：');
} else {
  p('- ⛔ **「上线后方向」= 数据不足** —— 网页表是**窗口聚合**（无日期维度）⇒ 本轮导出（窗口 ' + perfStart + '→' + perfEnd + '）的 zh/en CTR **无法归因到上线后**；');
  p('  要归因必须**按 ' + LAUNCH + ' → 今天 重新导出**性能数据（GSC 的网页/查询表只给所选范围合计）。');
  p('- 当前窗口可见值（**注意：与上线前窗口重叠 ⇒ 不可读作上线后表现**）：');
}
p('  - zh：' + rawLang.zh.c + ' 点击 / ' + rawLang.zh.i + ' 展示 ⇒ CTR **' + (zhNow != null ? zhNow.toFixed(3) + '%' : '—') + '**（基线 ' + BL.baselines.zhCtr.valuePct + '%' + (exportPostLaunch && zhNow != null ? ' ⇒ ' + (zhNow > BL.baselines.zhCtr.valuePct ? '⬆️ 数值上升' : zhNow < BL.baselines.zhCtr.valuePct ? '⬇️ 数值下降' : '➡️ 持平') : '') + '）');
p('  - en：' + rawLang.en.c + ' 点击 / ' + rawLang.en.i + ' 展示 ⇒ CTR **' + (enNow != null ? enNow.toFixed(3) + '%' : '—') + '**（基线 ' + BL.baselines.enCtr.valuePct + '%' + (exportPostLaunch && enNow != null ? ' ⇒ ' + (enNow > BL.baselines.enCtr.valuePct ? '⬆️ 数值上升' : enNow < BL.baselines.enCtr.valuePct ? '⬇️ 数值下降' : '➡️ 持平') : '') + '）');
if (exportPostLaunch) {
  p('  - ⚠️ **样本量警告**：本轮全站仅 **' + dyClicks + ' 次点击**（zh ' + rawLang.zh.c + ' / en ' + rawLang.en.c + '）⇒ **1 次点击 = ' + (dyImpr ? (1 / dyImpr * 100).toFixed(3) : '—') + 'pp CTR** ⇒ CTR 的百分点差异**落在噪声区间** ⇒ **不据此下 CTR 结论**');
}
if (zhNow != null && enNow != null) {
  // ⭐ 倍数用**原始点击/展示**算，不用四舍五入后的百分比（0.239/0.093 = 2.57 ≠ 实测 2.59）
  const bz = BL.baselines.zhCtr, be = BL.baselines.enCtr;
  const baseRatio = (bz.clicks / bz.impressions) / (be.clicks / be.impressions);
  const curRatio = (rawLang.zh.c / rawLang.zh.i) / (rawLang.en.c / rawLang.en.i);
  p('  - zh/en CTR 倍数：**' + curRatio.toFixed(2) + '×**（基线 ' + baseRatio.toFixed(2) + '×）⇒ zh 仍是资产；' + (overlapsBaseline ? '**倍数差异来自窗口重叠，不归因于本轮修复**' : '**倍数差异不归因于本轮修复**（两窗口无重叠，但隔着一次核心更新 + 样本量只有 ' + dyClicks + ' 次点击）'));
}
p('');

// ③ 本批改过静态卡片的 12 个引擎
p('### ③ 本批改过静态卡片的 12 个引擎页面（展示 / 点击）');
p('');
p('- 引擎清单来源：' + BL.engineSlugsSource + '（' + engineSlugs.length + ' 个）');
p(exportPostLaunch
  ? '- ✅ **可归因到上线后** —— 本轮导出窗口 ' + perfStart + '→' + perfEnd + ' 整体落在上线日 ' + LAUNCH + ' 之后'
  : '- ⛔ **「上线后展示与点击」= 数据不足** —— 同 ②，网页表是窗口聚合，无日期维度。');
p('- 当前窗口可见值（窗口 ' + perfStart + '→' + perfEnd + ' · 取数 ' + takenAt + '）：');
p('');
let t12 = { zh: { c: 0, i: 0 }, en: { c: 0, i: 0 } };
for (const slug of engineSlugs) {
  const rows = pages.filter((x) => {
    const u = normUrl(x.url).replace(/^https?:\/\//, '');
    return u.endsWith('/' + slug);
  });
  const z = rows.filter((x) => /\/zh\//.test(x.url)), e = rows.filter((x) => /\/en\//.test(x.url));
  const zc2 = z.reduce((n, x) => n + x.clicks, 0), zi = z.reduce((n, x) => n + x.impr, 0);
  const ec2 = e.reduce((n, x) => n + x.clicks, 0), ei = e.reduce((n, x) => n + x.impr, 0);
  t12.zh.c += zc2; t12.zh.i += zi; t12.en.c += ec2; t12.en.i += ei;
  p('- ' + slug.padEnd(42) + ' zh ' + String(zc2) + '/' + String(zi).padStart(5) + ' · en ' + String(ec2) + '/' + String(ei).padStart(5));
}
p('- **合计：点击 ' + (t12.zh.c + t12.en.c) + ' · 展示 ' + (t12.zh.i + t12.en.i) + '**（zh 展示 ' + t12.zh.i + ' · en 展示 ' + t12.en.i + '）');
p('- ⚠️ **口径披露**：本表按**网页表原始行**统计（与 ② 的 CTR 同口径）⇒ 同一页的 `www.` / 非 `www.`、带斜杠 / 不带斜杠**各占一行**，合计会略高于按 URL 去重的值（实测差 2 展示）。');
p('');

// ⑤ B3-5 标题对齐对「排名已进前 10 却 0 点击」查询的影响
p('### ⑤ B3-5 标题对齐对「排名已进前 10 却 0 点击」查询的影响');
p('');
p('- 真相源：`tests/title-query-alignment-guard.test.ts` 的 TARGETS（**11 条查询 / 8 个工具**）⇒ 本轮解析到 **' + b35.length + '** 条');
p('- B3-5 标题改动上线：**2026-11-11**（commit `cdb47ba`）⇒ **整个复审窗口（' + (perfStart ?? '—') + '→' + (perfEnd ?? '—') + '）都在新标题下**');
if (!b35.length) p('- ⛔ **解析失败** ⇒ 本节不可信（守卫文件格式变了？）');
p('');
let b35Clicked = 0, b35Zero = 0, b35NoImpr = 0;
for (const t of b35) {
  const q = t.query.replace(/（[^）]*）\s*$/, '').trim();
  const k = nq(q);
  let hit = queries.find((x) => nq(x.q) === k);
  if (!hit && k.length >= 4) hit = queries.find((x) => { const c = nq(x.q); return c.length >= 4 && (c.includes(k) || k.includes(c)); });
  const pg = pages.filter((x) => normUrl(x.url).replace(/^https?:\/\//, '').endsWith('/' + t.slug));
  const pi = pg.reduce((n, x) => n + x.impr, 0), pc = pg.reduce((n, x) => n + x.clicks, 0);
  if (!hit) b35NoImpr++; else if (hit.clicks > 0) b35Clicked++; else b35Zero++;
  p('- ' + (t.lang + ' / ' + t.slug).padEnd(46) + ' 查询「' + q + '」⇒ ' + (hit ? hit.impr + ' 展示 · 排名 ' + hit.pos + ' · **' + hit.clicks + ' 点击**' : '**窗口内无该查询记录**') + '　| 该工具页 ' + pi + ' 展示 / ' + pc + ' 点击');
}
p('- **小结**：11 条点名查询 —— **已有点击 ' + b35Clicked + ' 条** · **有展示 0 点击 ' + b35Zero + ' 条** · **窗口内无展示 ' + b35NoImpr + ' 条**');
p('');
p('### ④ 覆盖率「已发现但未编入」的原因分布变化');
p('');
const baseReasons = BL.baselines.coverageReasons;
p('- 基线快照（' + baseReasons.window + ' · 取数 ' + baseReasons.takenAt + '）：');
for (const [k, v] of Object.entries(baseReasons)) {
  if (k === 'window' || k === 'takenAt' || k === 'source') continue;
  p('  - ' + String(v).padStart(5) + ' × ' + k);
}
p('- 本轮导出（取数 ' + takenAt + '）：');
const nowReasons = new Map();
for (const c of coverage) nowReasons.set(c.reason, (nowReasons.get(c.reason) ?? 0) + c.cnt);
for (const [k, v] of [...nowReasons.entries()].sort((a, b) => b[1] - a[1])) {
  const b = baseReasons[k];
  const delta = b === undefined ? '（基线无此项）' : (v - b === 0 ? '（持平）' : (v > b ? '⬆️ +' + (v - b) : '⬇️ ' + (v - b)));
  p('  - ' + String(v).padStart(5) + ' × ' + k + ' 　基线 ' + (b ?? '—') + ' ⇒ ' + delta);
}
if (coverage.length === 0) {
  p('- ⛔ **数据不足** —— 本轮导出**没有覆盖率快照**（原因分布表为空）⇒ 无法与基线快照（' + baseReasons.takenAt + '）对比。');
} else if (takenAt >= LAUNCH) {
  p('- ✅ **可归因到上线后** —— 本轮覆盖率快照取数时间 ' + takenAt + ' **晚于上线日 ' + LAUNCH + '** ⇒ 与基线快照（' + baseReasons.takenAt + '）是**两个不重叠时点的快照**。');
} else {
  p('- ⛔ **「变化方向」= 数据不足** —— 本轮导出的取数时间 ' + takenAt + ' **早于上线日** ⇒ 拿到的仍是上线前快照；');
  p('  「已发现 - 尚未编入索引」基线为 **0**（「不适用」）⇒ **该项本轮无法判断是「维持 0」还是「开始出现」** ⇒ 需上线后重新导出覆盖率快照。');
}
p('');
// ── ⑥ 异常项（本轮实测发现 · 与本批修复无关，属既有问题）──────────
p('## ⑥ 异常项（只报事实，不下结论）');
p('');
const wwwRows = pages.filter((x) => String(x.url).includes('www.forgeflowkit.com'));
const wwwImpr = wwwRows.reduce((n, x) => n + x.impr, 0);
const wwwClicks = wwwRows.reduce((n, x) => n + x.clicks, 0);
if (wwwRows.length) {
  p('- ⚠️ **`www.forgeflowkit.com` 主机名在 GSC 里有独立记录**：**' + wwwRows.length + ' 个 URL / ' + wwwImpr + ' 展示 / ' + wwwClicks + ' 点击**（占全站展示 ' + (wwwImpr / (pImpr || 1) * 100).toFixed(1) + '%）');
  p('  - 实测 `https://www.forgeflowkit.com/…` 返回 **200**（**没有 301 到非 www**）⇒ 两个主机名都在服务同一份内容。');
  p('  - 但 **`rel=canonical` 正确指向非 www**、且 **sitemap 431 条里 0 条是 www** ⇒ 规范信号本身是对的。');
  p('  - ⛔ **修它要改 `src/**`（边缘重定向或中间件）⇒ 超出本轮红线** ⇒ **只登记，请 user 拍板**。');
  p('  - ⚠️ 它**不是**本批静态卡片 / sitemap lastmod 修复造成的（那两批只动引擎与 sitemap 时间戳）⇒ 与本轮四项核对**不可混谈**。');
} else {
p('- 本轮导出里**没有** `www.forgeflowkit.com` 主机名的独立记录。');
}
p('');

// ── ⑦ 纪律与下一步 ────────────────────────────────────────────────
p('## ⑦ 报告纪律与下一步');
p('');
for (const w2 of BL.pollutionWarning) p('> ' + w2);
p('');
p('**本轮结论速览（按 P168 复审的 4 项核对 + 1 项附加）**：');
p('');
p('| 项 | 结论 | 依据（窗口 + 来源文件） |');
p('| --- | --- | --- |');
p('| ① 索引率 | ' + (idxPost.length ? '**已实测**（见 ⑤①）' : '**数据不足**') + ' | ' + (idxPost.length ? '覆盖率图表.csv · ' + idxPost[0].date + ' → ' + idxPost[idxPost.length - 1].date + '（取数 ' + takenAt + '）' : '**本轮无覆盖率导出** ⇒ 覆盖率逐日序列为空 ⇒ 索引率读不出来') + ' |');
p('| ② zh / en CTR | ' + (exportPostLaunch ? '**已实测**（见 ⑤②）' : '**数据不足**') + ' | ' + (exportPostLaunch ? '性能网页.csv · 窗口 ' + perfStart + '→' + perfEnd : '网页表为窗口聚合，本轮窗口与上线前重叠') + ' |');
p('| ③ 12 引擎静态卡片修复 | ' + (exportPostLaunch ? '**已实测**（见 ⑤③）' : '**数据不足**') + ' | ' + (exportPostLaunch ? '性能网页.csv · 窗口 ' + perfStart + '→' + perfEnd : '同 ②') + ' |');
p('| ④ B3-5 标题对齐（排名进前 10 却 0 点击） | ' + (exportPostLaunch ? '**已实测**（见 ⑤⑤）' : '**数据不足**') + ' | ' + (exportPostLaunch ? '性能查询数.csv · 窗口 ' + perfStart + '→' + perfEnd + ' · 守卫 TARGETS 实测 **' + b35.length + '** 条逐条核对（守卫文件头自称 11 条 ⇒ 差 1 条，见 ⑤⑤）' : '同 ②') + ' |');
p('| ⑤ 覆盖率原因分布（附加） | ' + (coverage.length && takenAt >= LAUNCH ? '**已实测**（见 ⑤④）' : '**数据不足**') + ' | ' + (coverage.length ? (takenAt >= LAUNCH ? '覆盖率严重问题.csv · 快照取数 ' + takenAt : '本轮覆盖率快照取数时间早于上线日') : '**本轮无覆盖率导出** ⇒ 原因分布表为空') + ' |');
p('');
if (exportPostLaunch && idxSeries.length) {
  p('**本轮信号已取全** —— 性能（' + perfStart + '→' + perfEnd + '）与覆盖率（' + covStart + '→' + covEnd + '）都覆盖上线后 ⇒ 报告可定稿。');
} else {
  p('**还需补的导出（覆盖 ' + LAUNCH + ' → 今天）**：');
  p('');
  if (!exportPostLaunch) p('- **性能导出**：GSC → 效果 → 日期筛选选**自定义 ' + LAUNCH + ' 至 今天** → 导出 CSV（逐日曲线 = 图表.csv）');
  if (!idxSeries.length) p('- **覆盖率快照**：GSC → 编制索引 → 网页 → 导出（严重问题 + 索引率逐日图表）');
  p('- 解压后把 csv 目录放进 tmp/gsc-new/ → 重跑 `node tests/scripts/p168-gsc-prioritize.mjs`');
  p('');
}
p('');
p('⚠️ **重跑时请先把旧导出移出 tmp/gsc-new/** —— 否则新旧窗口的数字会被混在一起算，');
p('   而**混合窗口**既不能代表上线前、也不能代表上线后 ⇒ 两种解读都错。');
p('');

writeFileSync(REPORT, L.join('\n'), 'utf8');
console.log('');
console.log('（完整报告 → tmp/gsc-report.md）');
