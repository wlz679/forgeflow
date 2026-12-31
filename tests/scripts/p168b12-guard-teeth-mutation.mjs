// P168 批次 12 —— 门禁补强：**证明两条新断言真的有牙**（验收数字可复算）。
//
// 背景：独立代码评审（批次 9/10/11 diff）判定 FAIL，两条 major：
//   · F1 源码级守卫「to 指向注册表里真实存在的页面」是**恒真式**
//     —— 活页集合与期望值由**同一个** topicPageSuffix() 推导 ⇒ 两者同源 ⇒ 永不相差。
//     后果：某个 topic 的 tier 一变，期望值与活页集合**一起**变 ⇒ 守卫全绿
//             ⇒ 线上却是 301 指向不存在的 -guide 页（301 → 404 比 404 更糟）。
//   · F2 效果级守卫「目标页仍 200」是**空断言**
//     —— mock 的 env.ASSETS 对**任意 URL** 都返 200 ⇒ 只能证明「wrapper 没拦」。
//
// 本台子证明修完之后这两条断言**会红**（各红 1 条，其余仍绿）：
//   · 变异 D：把某个 topic 的 tier 从 1 改成 2（src/data/topics.ts）
//     ⇒ 期望值仍按启发式算，活页集合按**路由源码**算 ⇒ 两者不再同步
//     ⇒ 源码级「to 指向真实存在的页面」红。
//   · 变异 E：把产物里某个**目标页**的 index.html 挪走（不改代码）
//     ⇒ mock 真的 404 ⇒ 效果级「目标页在产物里真的存在」红。
//   · 还原后两个文件必须逐字节一致（sha256）⇒ 台子不留脏仓库。
//
// 批次 13 加了两个**打在路由源码上**的变异（旧写法在这两个场景下照样绿）：
//   · 变异 F：路由的 tier 条件变成合取（t.tier === 1 && t.letterId === 'O'）
//     ⇒ 只取「等值部分」的解析会把活页集合**高估** ⇒ 守卫必须红。
//   · 变异 G：路由的分类映射改坏（c.id === topic.letterId.toLowerCase()）
//     ⇒ 分类维度仍与期望值同源 ⇒ 守卫必须红。
//
// 用法（从仓库根跑）：`node tests/scripts/p168b12-guard-teeth-mutation.mjs`
// ⚠️ 它会**临时改写** src/data/topics.ts 并挪动 dist 里的文件
//   ⇒ 跑的时候别同时跑全量套件（也别同时跑 p168b11 那台子）。
//
// ⚠️ 文件名**不能**以 `.test.ts` / `.test.mjs` 结尾 —— tests/run.mjs 的 walkTestSuites
//   只收这两个后缀 ⇒ 误命名会让套件计数漂移、meta-守卫变红。

import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync, renameSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const TOPICS_SRC = resolve(ROOT, 'src', 'data', 'topics.ts');
const WORKER_ENTRY = resolve(ROOT, 'dist', '_worker.js', 'index.js');
const EFFECT_GUARD = resolve(ROOT, 'tests', 'legacy-redirects-effect-guard.test.ts');
const SOURCE_GUARD = resolve(ROOT, 'tests', 'legacy-redirects-guard.test.ts');

/**
 * 变异 D 用的 topic：它的 -guide / -benchmark 路径**不在** GSC 清单里
 * （清单里只有裸路径）⇒ 改它的 tier 不会连带改变「实测旧结构路径数」⇒ 只有存在性断言会红。
 */
const TIER_TOPIC_ID = 'reorder-point-optimization';
/** 变异 E 用的目标页（必须是表里某条 to 的产物页）。 */
const TARGET_PAGE = 'en/operations-inventory/reorder-point-optimization-guide';

/**
 * 变异 F / G 用的主题页路由源码（批次 13 加的）。
 * ⚠️ 这两个变异打在**路由**上，不是打在注册表上 ——
 *   F：路由的 tier 条件变成合取（t.tier === 1 && t.letterId === 'O'）
 *   G：路由的分类映射改坏（c.id === topic.letterId.toLowerCase()）
 *   ⇒ 旧写法（只取等值部分 / 分类段只取自注册表）在这两种情况下**照样绿**。
 */
const GUIDE_ROUTE = resolve(ROOT, 'src', 'pages', '[lang]', '[letter]', '[topic]-guide.astro');
const ROUTE_TIER_FILTER = 'TOPICS.filter((t) => t.tier === 1)';
const ROUTE_TIER_FILTER_BROKEN = 'TOPICS.filter((t) => t.tier === 1 && t.letterId === \'O\')';
const ROUTE_CAT_FIND = 'categories.find((c) => c.id === topic.letterId)';
const ROUTE_CAT_FIND_BROKEN = 'categories.find((c) => c.id === topic.letterId.toLowerCase())';

const sha = (p) => createHash('sha256').update(readFileSync(p)).digest('hex');

/**
 * 跑一次守卫并解析 TAP。
 *
 * ⚠️ 必须用 **spawnSync** —— 变异体下守卫**应当**以非 0 退出码结束
 *   （那正是「它抓到了」的证据）⇒ execFileSync 会抛异常 ⇒ 台子自己先崩了。
 */
function runGuard(guardFile) {
  const r = spawnSync(process.execPath, ['--import', 'tsx', guardFile], {
    cwd: ROOT,
    encoding: 'utf8',
    env: { ...process.env, CI: 'true', RUN_BUILD_TESTS: '1' },
  });
  const out = `${r.stdout ?? ''}\n${r.stderr ?? ''}`;
  const fails = [...out.matchAll(/^not ok \d+ - (.+)$/gm)].map((m) => m[1].trim());
  const pass = Number(/^# pass (\d+)$/m.exec(out)?.[1] ?? -1);
  return { fails, pass, code: r.status };
}

/**
 * 比对「红了的测试名集合」是否正好等于期望集合。
 *
 * ⚠️ 期望用**名字里的关键词**而不是整条测试名 —— 测试名会随文案调整而变。
 */
function expectFails(label, actual, expectedKeywords, problems) {
  const a = [...actual].sort();
  const hits = expectedKeywords.map((kw) => a.filter((n) => n.includes(kw)));
  const bad = hits.filter((h) => h.length !== 1);
  console.log(`[${label}] fail=${a.length} :: ${a.join(' | ')}`);
  if (a.length !== expectedKeywords.length || bad.length) {
    problems.push(
      `${label} 应精确红 ${expectedKeywords.length} 条（各命中一条：${expectedKeywords.join(' / ')}），` +
        `实得 ${a.length} 条（${a.join(' | ')}）` +
        (bad.length ? `；关键词未唯一命中：${bad.map((b, i) => expectedKeywords[i]).join(' / ')}` : ''),
    );
    return false;
  }
  return true;
}

if (!existsSync(WORKER_ENTRY)) {
  console.error('dist/_worker.js/index.js 不存在 —— 先跑 pnpm build');
  process.exit(1);
}
if (!readFileSync(WORKER_ENTRY, 'utf8').includes('astro-entry.mjs')) {
  console.error('dist/_worker.js/index.js 不是 wrapper —— 先跑 pnpm build');
  process.exit(1);
}
const targetFile = resolve(ROOT, 'dist', TARGET_PAGE, 'index.html');
if (!existsSync(targetFile)) {
  console.error(`产物里没有 ${TARGET_PAGE}/index.html —— 台子锚点过期了`);
  process.exit(1);
}

const topicsOriginal = readFileSync(TOPICS_SRC, 'utf8');
const topicsSha = sha(TOPICS_SRC);
const guideOriginal = readFileSync(GUIDE_ROUTE, 'utf8');
const guideSha = sha(GUIDE_ROUTE);
const problems = [];

function restoreTopics() {
  writeFileSync(TOPICS_SRC, topicsOriginal, 'utf8');
}

function restoreGuide() {
  writeFileSync(GUIDE_ROUTE, guideOriginal, 'utf8');
}

try {
  // 基线：未变异时两个守卫必须全绿
  const baseEffect = runGuard(EFFECT_GUARD);
  const baseSource = runGuard(SOURCE_GUARD);
  if (baseEffect.fails.length) problems.push('基线（效果守卫）就不绿：' + baseEffect.fails.join(' | '));
  if (baseSource.fails.length) problems.push('基线（源码守卫）就不绿：' + baseSource.fails.join(' | '));
  console.log(`[baseline] effect pass=${baseEffect.pass} fail=${baseEffect.fails.length} · source pass=${baseSource.pass} fail=${baseSource.fails.length}`);

  // ---- 变异 D：topic 的 tier 1 → 2 ⇒ 源码级「to 指向真实存在的页面」红 ----
  const anchor = `{ id: '${TIER_TOPIC_ID}', letterId: 'O', domain: 'operations', tier: 1,`;
  if (!topicsOriginal.includes(anchor)) {
    problems.push(`变异 D 找不到锚点（${TIER_TOPIC_ID} 的行形状变了？）`);
  } else {
    writeFileSync(TOPICS_SRC, topicsOriginal.replace(anchor, anchor.replace('tier: 1', 'tier: 2')), 'utf8');
    const d = runGuard(SOURCE_GUARD);
    expectFails('mutant-D', d.fails, ['真实存在'], problems);
  }
  restoreTopics();

  // ---- 变异 E：挪走产物里的目标页 ⇒ 效果级「目标页在产物里真的存在」红 ----
  const moved = `${targetFile}.moved`;
  renameSync(targetFile, moved);
  try {
    const e = runGuard(EFFECT_GUARD);
    expectFails('mutant-E', e.fails, ['真的存在'], problems);
  } finally {
    renameSync(moved, targetFile);
  }

  // ---- 变异 F：路由的 tier 条件加合取 ⇒ 活页集合会被高估 ⇒ 源码级守卫必须红 ----
  if (!guideOriginal.includes(ROUTE_TIER_FILTER)) {
    problems.push('变异 F 找不到锚点（路由的 tier 过滤写法变了？）');
  } else {
    writeFileSync(GUIDE_ROUTE, guideOriginal.split(ROUTE_TIER_FILTER).join(ROUTE_TIER_FILTER_BROKEN), 'utf8');
    const f = runGuard(SOURCE_GUARD);
    expectFails('mutant-F', f.fails, ['GSC 实测 slug 集合', '真实存在'], problems);
  }
  restoreGuide();

  // ---- 变异 G：路由的分类映射改坏 ⇒ letter 维度仍是同源 ⇒ 源码级守卫必须红 ----
  if (!guideOriginal.includes(ROUTE_CAT_FIND)) {
    problems.push('变异 G 找不到锚点（路由的分类映射写法变了？）');
  } else {
    writeFileSync(GUIDE_ROUTE, guideOriginal.split(ROUTE_CAT_FIND).join(ROUTE_CAT_FIND_BROKEN), 'utf8');
    const g = runGuard(SOURCE_GUARD);
    expectFails('mutant-G', g.fails, ['GSC 实测 slug 集合', '真实存在'], problems);
  }
  restoreGuide();
} finally {
  restoreTopics();
  restoreGuide();
}

if (sha(TOPICS_SRC) !== topicsSha) problems.push('还原后 src/data/topics.ts 的 sha256 不一致（台子留了脏仓库）');
if (sha(GUIDE_ROUTE) !== guideSha) problems.push('还原后主题页路由的 sha256 不一致（台子留了脏仓库）');

if (problems.length) {
  console.error('\n[FAIL]');
  for (const p of problems) console.error('  - ' + p);
  process.exit(1);
}
console.log('\n[PASS] 四个变异各自精确红在预期的断言上 + 还原后逐字节一致 ⇒ 那两条断言有牙。');
