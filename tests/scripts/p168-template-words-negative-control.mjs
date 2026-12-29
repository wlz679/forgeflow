#!/usr/bin/env node
// P168 批次 8 —— 工具页「组内模板词」棘轮守卫的**负对照台子**（入库存档）。
//
// 为什么要有它
// ----------------
// 「守卫绿了」不等于「守卫有牙」—— 一条恒绿的断言和一个坏掉的算法长得一模一样。
// 本台子证明三件具体的事：
//   A **收紧基线**（把基线调到比实测更严）⇒ 必须报红 ⇒ 判据真的在比
//   B **删一个产物页** ⇒ 必须报红 ⇒ 测量样本不完整时不会假装正常（假绿）
//   C **放松基线**（把基线调到比实测更松）⇒ 必须报红 ⇒ 放松基线这个动作**必须留痕**
//     （棘轮只拦「变差」、不拦「基线被改大」⇒ 没有披露守卫时那是个后门）
//   E **改「实测值」字段** ⇒ 必须报红 ⇒ 新字段也在指纹覆盖内（否则可以悄悄静音提示）
//   F **实测值改大 + 同步 CHANGELOG 指纹** ⇒ 必须**绿且提示「建议重钉」**
//     ⇒ 证明「判变好」的阈值接的是**实测值**（不是带余量的上限 ⇒ 否则这条永远为真）
// ＋ 正对照 P：还原后必须 exit 0。
//
// ⭐⭐ **负对照的方向**：必须是「**收紧**」不是「改大」—— 改大是**放松**，
//   守卫不报红是**设计如此**（棘轮的上限语义）。第一版把方向写反了，
//   跑出来 exit 0 还一度被当成「守卫有牙」⇒ 台子里加了起点自检。
//
// 跑法（必须从**仓库根**跑；口径 B 需要先 build）：
//   node tests/scripts/p168-template-words-negative-control.mjs
//
// ⚠️ 本文件**不是** test（文件名不带 .test.ts）⇒ 不进 walkTestSuites 的套件计数。
// ⚠️ 本台子**故意**改坏基线 / 动产物 ⇒ 每个场景都还原并校验 sha256 逐字节一致。

import { readFileSync, writeFileSync, renameSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';

const F = 'tests/fixtures/p168-template-words/baseline.json';
const CHANGELOG = 'CHANGELOG.md';
const CHECK = 'tests/scripts/p168-template-words-check.mjs';

const shaOf = (p) => createHash('sha256').update(readFileSync(p)).digest('hex');
const sha = () => shaOf(F);
const zhBaseline = () =>
  JSON.parse(readFileSync(F, 'utf8').replace(/^\uFEFF/, '')).langs.zh.B.groupRatio;

const run = () => {
  try {
    const out = execFileSync(process.execPath, [CHECK], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    return { code: 0, out };
  } catch (e) {
    return { code: e.status ?? 1, out: (e.stdout || '') + (e.stderr || '') };
  }
};

const orig = readFileSync(F);
const before = sha();
const changelogBefore = shaOf(CHANGELOG);

// ⚠️ 起点自检：基线必须是「已重钉」的那个值 —— 否则负对照是在错的起点上跑的
//   （踩过的坑：上一轮负对照把基线留在 99.9 ⇒ 后面的正对照直接红 ⇒ 白跑一轮）。
// ⚠️ 起点自检 = **守卫当前必须是绿的**（而不是「基线等于某个写死的数」）。
//   ⭐ 为什么不能写死数字：基线是**会合法重钉**的（改了正文/外壳就要重钉）
//   ⇒ 台子里写死 `CANONICAL = 13.96` 会让**下一次合法重钉直接把台子卡死**（exit 9）
//   ⇒ 台子变成「重钉基线时的路障」。
//   ⇒ 判据改成**自洽性**：基线与 CHANGELOG 的指纹一致（这正是披露守卫守的东西）
//   ⇒ 合法重钉（同时更新指纹）⇒ 起点绿；基线被改坏 ⇒ 起点红 ⇒ 中止（防白跑一轮）。
const startCheck = run();
if (startCheck.code !== 0) {
  console.error('起点自检失败：当前基线与 CHANGELOG 指纹不自洽 ⇒ 先把两者对齐再跑台子。');
  console.error(startCheck.out.slice(-1500));
  process.exit(9);
}
// ⚠️ 起点自检还要挡**误报**：守卫每次都喊「建议重钉基线」= 永远在喊的告警
//   ⇒ 等于没有告警（本批实际修掉的缺陷：per-page 上限带余量，拿它判「变好」必然永远为真）
//   ⇒ 起点就带着误报 ⇒ 基线已与实测脱节 ⇒ 先重钉再跑台子。
if (/建议重钉/.test(startCheck.out)) {
  console.error('起点自检失败：守卫在当前基线上就误报「建议重钉基线」⇒ 基线与实测已脱节 ⇒ 先重钉 baseline.json 并同步 CHANGELOG 指纹行。');
  process.exit(9);
}
console.log('起点自检通过（基线 zh.B =', zhBaseline(), '）');

const results = [];
const mutate = (v) => {
  const j = JSON.parse(orig.toString('utf8'));
  j.langs.zh.B.groupRatio = v;
  writeFileSync(F, JSON.stringify(j, null, 2) + '\n');
};

// --- A：收紧基线 ---
mutate(1.0);
let r = run();
results.push(['A 收紧基线', r.code === 1 && /模板句回流/.test(r.out), r.code]);
writeFileSync(F, orig);

// --- B：删一个产物页（受害者动态取，避免脚本腐坏）---
const victim = 'dist/zh/solopreneur-mrr-calculator/index.html';
const bak = 'tmp/p168-neg-control-victim.html';
renameSync(victim, bak);
r = run();
results.push(['B 删产物页', r.code === 1 && /产物页数/.test(r.out), r.code]);
renameSync(bak, victim);

// --- C：放松基线（必须留痕 ⇒ 披露守卫报红）---
mutate(99.9);
r = run();
results.push(['C 放松基线', r.code === 1 && /基线指纹/.test(r.out), r.code]);
writeFileSync(F, orig);

// --- D：绕过口 —— 把 zh 基线改成**CHANGELOG 里已经有的数**（8.63 = en 口径 B）---
//   早前的披露判据是「逐个数字在 CHANGELOG 里出现过」⇒ 改成 8.63 查得到 ⇒ 不红 ⇒
//   放松基线照样能悄悄发生 ⇒ 那是个**绕过口**。
//   ⇒ 现在判据改成「整行基线指纹逐字一致」⇒ 任何数字被改都会让指纹对不上 ⇒ 必须红。
mutate(8.63);
r = run();
results.push(['D 绕过口（改成已有数字）', r.code === 1 && /基线指纹/.test(r.out), r.code]);
writeFileSync(F, orig);

// --- E：改「实测值」字段 ⇒ 必须报红（⇒ 新字段也在指纹覆盖内）---
const origChangelog = readFileSync(CHANGELOG);
const mutateMeasured = (v) => {
  const j = JSON.parse(orig.toString('utf8'));
  j.langs.zh.B.perPageMeasured = v;
  writeFileSync(F, JSON.stringify(j, null, 2) + '\n');
};
mutateMeasured(99.9);
r = run();
results.push(['E 改实测值字段（须留痕）', r.code === 1 && /基线指纹/.test(r.out), r.code]);
writeFileSync(F, orig);

// --- F：实测值改大 + 同步 CHANGELOG 指纹 ⇒ 应 exit 0 且**提示**「建议重钉」
//   ⇒ 证明「判变好」的阈值接的是**实测值**（拿上限判 ⇒ 这条永远为真 ⇒ 每次都误报）
mutateMeasured(99.9);
r = run();
const expected = /期望: (.+)/.exec(r.out)?.[1]?.trim();
if (expected) writeFileSync(CHANGELOG, origChangelog.toString('utf8') + '\n' + expected + '\n');
r = run();
results.push([
  'F 提示阈值接实测值（应绿且提示重钉）',
  r.code === 0 && /建议重钉/.test(r.out),
  r.code,
]);
writeFileSync(CHANGELOG, origChangelog);
writeFileSync(F, orig);

// --- P：正对照 ---
r = run();
results.push(['P 正对照', r.code === 0 && /未劣于基线/.test(r.out), r.code]);

const after = sha();
const changelogAfter = shaOf(CHANGELOG);
console.log('还原 sha256 逐字节一致：', before === after ? 'OK' : 'MISMATCH');
console.log('CHANGELOG 还原 sha256：', changelogBefore === changelogAfter ? 'OK' : 'MISMATCH');
console.log('终态基线 zh.B =', zhBaseline());
for (const [name, pass, code] of results) {
  console.log((pass ? 'PASS' : 'FAIL') + '  ' + name + '  (exit=' + code + ')');
}
// 终态校验：① 基线文件逐字节还原（sha256）② CHANGELOG 逐字节还原
//   ③ 七条场景全部符合预期（zhBaseline() 已在起点自检里打印过；
//   这里不再重复比对某个写死的数）
const allOk =
  before === after && changelogBefore === changelogAfter && results.every((x) => x[1]);
console.log(allOk ? '✅ 负对照全部通过（守卫有牙）' : '❌ 有场景没通过');
process.exit(allOk ? 0 : 1);