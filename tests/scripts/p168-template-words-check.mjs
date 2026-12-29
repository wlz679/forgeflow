#!/usr/bin/env node
// P168 批次 8 —— 工具页「组内模板词」**棘轮守卫**（入库存档）。
//
// 判据
// ----
// ① 组内模板词（口径A/B × en/zh）**不得劣于基线 + epsilon** ⇒ 模板句回流即红
// ② 每页最差值不得劣于基线 + epsilon ⇒ 单页模板化爆炸也红
// ③ 当前值优于基线 ⇒ **只提示「可重钉基线」**（不红）⇒ 变好不该挡住别人的 PR
//
// ⭐ 为什么是「棘轮」而不是「逐字比对」：GSC 快照那种逐字比对会把**任何**数字变化
//   都变成红灯（含变好）⇒ 正文一改就红 ⇒ 守卫会退化成「人人重钉」的橡皮章。
//   这里改成：变差即红、变好提示重钉 ⇒ **有牙但不误伤**。
//
// ⭐ 为什么基线是**实测快照**而不是常量：模板词占比是编辑决策的结果
//   （分母随页面变化），任何写死的数字都会在下次改文案时失真 ⇒ 只能记实测值。
//
// 跑法（必须从**仓库根**跑；口径 B 需要先 build）：
//   node tests/scripts/p168-template-words-check.mjs
//
// ⚠️ 本脚本是 CI 的一步（.github/workflows/ci.yml）⇒ 任何一条不达标即 exit 1。
//
// ⭐⭐ **基线不能被悄悄放松**（否则守卫会退化成橡皮章）：
//   棘轮只拦「变差」，不拦「基线被改大」⇒ 有人把 baseline.json 的 13.96 改成 99.9
//   ⇒ 守卫从此永远绿 ⇒ **守卫自己成了后门**。
//   ⇒ 仿 P168 的 GSC 快照守卫（tests/scripts/p168-gsc-snapshot-check.mjs）：
//   CHANGELOG.md 里必须有一行**与基线文件逐字一致的「基线指纹」**
//   ⇒ 想放松基线就必须同时改 CHANGELOG ⇒ 改动进 git 历史 ⇒ 评审看得见。
//   ⚠️ 这**不是**「文档新鲜度」洁癖：它是让「放松基线」这个动作**必须留痕**。
//   ⚠️ 指纹必须是**整行**而不是「逐个数字出现过」—— 后者有绕过口（见下面）。

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { measure } from './p168-tool-page-template-words.mjs';

const ROOT = process.cwd();
const BASELINE_FILE = join(ROOT, 'tests/fixtures/p168-template-words/baseline.json');

// ⚠️ 剥掉 BOM：Windows 的 PowerShell 5.1 写 UTF-8 文件时默认**带 BOM**
//   ⇒ JSON.parse 会直接抛「Unexpected token BOM」⇒ 基线文件一旦被人用
//   PowerShell 改过，守卫就变成「红在语法错误」而不是「红在模板词超标」
//   ⇒ 报出来的原因会误导人。
const baseline = JSON.parse(readFileSync(BASELINE_FILE, 'utf8').replace(/^\uFEFF/, ''));
const eps = Number(baseline.epsilon ?? 0.3);
const out = measure();

const problems = [];
const improvements = [];

console.log(`== 工具页组内模板词 · 棘轮基线（${baseline.measuredAt} · 容差 ${eps}pp）==`);

// ⚠️ 缺页守卫：**产物页数必须是全部工具数**。
//   measure() 对不存在的 dist 页是静默跳过的 ⇒ 少一半页面时比例照样算得出来
//   ⇒ 守卫会看着一个「只测了 3 页」的样本说「未劣于基线」⇒ **假绿**。
//   ⇒ 这里直接断言页数（期望值来自基线文件，不是现场数出来的）。
for (const [lang, d] of Object.entries(out.langs)) {
  const expected = baseline.pageCounts?.[lang];
  if (expected !== undefined && d.pageCount !== expected) {
    problems.push(
      `${lang}：产物页数 ${d.pageCount} ≠ 基线期望 ${expected}` +
        (d.missingPages?.length ? `（缺 ${d.missingPages.length} 页：${d.missingPages.slice(0, 5).join(', ')}…）` : '') +
        ` ⇒ 测量样本不完整 ⇒ 比例不可信 ⇒ 先跑 build`,
    );
  }
  if (d.missingPages?.length) {
    problems.push(`${lang}：缺 ${d.missingPages.length} 个产物页 ⇒ 先跑 build 再测`);
  }
}

for (const [lang, d] of Object.entries(out.langs)) {
  const bl = baseline.langs?.[lang];
  if (!bl) {
    problems.push(`基线里没有 ${lang} 的条目 ⇒ 基线与测量口径脱节`);
    continue;
  }
  for (const scope of ['A', 'B']) {
    const measured = d[scope];
    const base = bl[scope];
    if (!measured || !base) continue;
    // ⚠️ per-page 的基线是**容忍上限**（= 重钉时实测 + 余量），不是「实测值」
    //   ⇒ 拿上限判「变好」时，现值天然小于上限 ⇒ **每次 CI 都误报「建议重钉」**
    //   ⇒ 判「变差」看**上限**（红线），判「变好」看**实测值**（perPageMeasured）。
    const rows = [
      ['组内模板词%', measured.groupRatio, base.groupRatio, base.groupRatio, null],
      [
        'per-page 最差%',
        measured.perPageMax,
        base.perPageMax,
        base.perPageMeasured ?? base.perPageMax,
        base.perPageMeasured,
      ],
    ];
    for (const [name, now, limit, atPin, pin] of rows) {
      const worse = now > limit + eps;
      const better = now < atPin - eps;
      const flag = worse ? '✘' : better ? '✔' : '·';
      const tail = pin == null ? '' : `（实测 ${pin.toFixed(2)}%）`;
      console.log(
        `  ${flag} ${lang} 口径${scope} ${name.padEnd(14)} 现值 ${now.toFixed(2)}%  上限 ${limit.toFixed(2)}%${tail}`,
      );
      if (worse) {
        problems.push(
          `${lang} 口径${scope} ${name} = ${now.toFixed(2)}% 劣于上限 ${limit.toFixed(2)}% + ${eps}pp ⇒ 模板句回流了`,
        );
      } else if (better) {
        improvements.push(
          `${lang} 口径${scope} ${name} = ${now.toFixed(2)}%（实测 ${atPin.toFixed(2)}%）⇒ 建议重钉基线`,
        );
      }
    }
  }
}

// ---- 基线披露守卫：CHANGELOG 里必须有一行「基线指纹」与基线文件逐字一致 ----
// ⭐ 目的不是「文档要新鲜」，是**让放松基线这个动作必须留痕**：
//   棘轮只拦「变差」，不拦「基线被改大」⇒ 有人把 baseline 改成 99.9 ⇒ 守卫永远绿。
//   ⇒ 放松基线就必须同时改 CHANGELOG ⇒ 改动进 git ⇒ 评审看得见（与 P168 GSC 快照守卫同款思路）。
//
// ⚠️⚠️ **判据必须是「整行指纹」，不能是「某个数字出现在 CHANGELOG 里」** ——
//   后者有**绕过口**：把 zh 口径 B 改成 8.63%（en 口径 B 的值，本来就在 CHANGELOG 里）
//   ⇒ 逐个数字查都查得到 ⇒ 守卫不红 ⇒ 放松基线照样能悄悄发生。
//   ⇒ 改成：CHANGELOG 必须包含**由基线文件生成的一整行指纹**
//   （en A / en B / zh A / zh B 四个数 + per-page 上限 + 页数，一个字都不能差）
//   ⇒ 改任何一个基线数字 ⇒ 指纹对不上 ⇒ 红 ⇒ 放松基线**必然**留痕。
const CHANGELOG = join(ROOT, 'CHANGELOG.md');
const fingerprint = (() => {
  const parts = [];
  for (const lang of ['en', 'zh']) {
    for (const scope of ['A', 'B']) {
      const b = baseline.langs?.[lang]?.[scope];
      if (!b) continue;
      parts.push(
        `${lang} ${scope} ${b.groupRatio.toFixed(2)}% (per-page <= ${b.perPageMax.toFixed(2)}%, 实测 ${(
          b.perPageMeasured ?? b.perPageMax
        ).toFixed(2)}%)`,
      );
    }
  }
  const counts = Object.entries(baseline.pageCounts ?? {})
    .map(([lang, n]) => `${lang} ${n} pages`)
    .join(', ');
  return `工具页组内模板词基线指纹: ${parts.join(' | ')} | ${counts}`;
})();
if (existsSync(CHANGELOG)) {
  const changelog = readFileSync(CHANGELOG, 'utf8');
  if (!changelog.includes(fingerprint)) {
    problems.push(
      `CHANGELOG.md 里没有与基线文件逐字一致的「基线指纹」` +
        `\n    期望: ${fingerprint}` +
        `\n  ⇒ 基线被改过但没留痕 ⇒ 放松基线必须同时在 CHANGELOG 记一笔（否则守卫可被悄悄放松）`,
    );
  }
} else {
  problems.push('CHANGELOG.md 不存在 ⇒ 无法核对基线披露 ⇒ 基线放松守卫失效');
}

if (improvements.length) {
  console.log('\n== 优于基线（不红，但建议显式重钉 baseline.json 并在 CHANGELOG 记一笔）==');
  for (const i of improvements) console.log('  - ' + i);
}

if (problems.length) {
  console.log('\n❌ 工具页模板词棘轮守卫报红：');
  for (const p of problems) console.log('  - ' + p);
  process.exit(1);
}
console.log('\n✅ 工具页模板词未劣于基线（组内比例 / 每页最差值）');
