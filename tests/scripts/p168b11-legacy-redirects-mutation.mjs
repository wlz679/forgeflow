// P168 批次 11 —— 旧结构路径守卫的**变异台子**（验收数字可复算）。
//
// 为什么要有它 —— 「守卫绿了」不等于「守卫有牙」。本台子证明三个关键断言
// **都承重、且互相隔离**：
//   · **变异 A（dist 副本漂移）** —— 只改 `dist/_worker.js/legacy-redirects.mjs`、不动 src
//     ⇒ 效果级守卫**只红**「旧结构表副本逐字节一致」那条。
//   · **变异 B（旧结构规则整体失效）** —— src + dist 同步把 `resolveLegacyRedirect`
//     改成恒 null（= 规则没接上）⇒ 效果级守卫**只红**「25 条旧路径真的 301」与
//     「无尾斜杠 / www 变体都一跳到位」两条（同一个机制的两个断言面），其余 3 条仍绿。
//   · **变异 C（一条目标指错）** —— src + dist 同步把某条 `to` 改成**另一个存在**的页面
//     ⇒ 源码级守卫**只红**「每条 to 都能按注册表复算出来」那条
//     （证明表不是自说自话：错了会被注册表当场抓住）。
//   · 还原后 src 与 dist 必须**逐字节一致**（sha256 比对）⇒ 台子不留脏仓库。
//
// 用法（从仓库根跑）：`node tests/scripts/p168b11-legacy-redirects-mutation.mjs`
// ⚠️ 它会**临时改写** src 与 dist 里的规则文件 ⇒ 跑的时候别同时跑全量套件。
//
// ⚠️ 文件名**不能**以 `.test.ts` / `.test.mjs` 结尾 —— tests/run.mjs 的 walkTestSuites
//   只收这两个后缀 ⇒ 误命名会让套件计数漂移、meta-守卫变红。

import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync, copyFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const LEGACY_SRC = resolve(ROOT, 'src', 'lib', 'legacy-redirects.mjs');
const LEGACY_DIST = resolve(ROOT, 'dist', '_worker.js', 'legacy-redirects.mjs');
const EFFECT_GUARD = resolve(ROOT, 'tests', 'legacy-redirects-effect-guard.test.ts');
const SOURCE_GUARD = resolve(ROOT, 'tests', 'legacy-redirects-guard.test.ts');

const sha = (p) => createHash('sha256').update(readFileSync(p)).digest('hex');

/**
 * 跑一次守卫并解析 TAP。
 *
 * ⚠️ 必须用 **spawnSync** 而不是 execFileSync —— 变异体下守卫**应当**以非 0 退出码结束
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
 * ⚠️ 期望用**名字里的关键词**而不是整条测试名 —— 测试名会随文案调整而变
 *   （实测：把「25 条旧路径真的 301」改成「全部旧路径真的 301」就把台子打红了
 *   ⇒ 锚在关键词上才不会因为改文案而失效）。
 *   关键词要是**互斥的**（否则「唯一命中」就失去意义）⇒ 每条都带自己的判别词。
 */
function expectFails(label, actual, expectedKeywords) {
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

if (!existsSync(LEGACY_DIST)) {
  console.error('dist/_worker.js/legacy-redirects.mjs 不存在 —— 先跑 pnpm build');
  process.exit(1);
}

const srcOriginal = readFileSync(LEGACY_SRC, 'utf8');
const distOriginal = readFileSync(LEGACY_DIST, 'utf8');
const srcSha = sha(LEGACY_SRC);
const distSha = sha(LEGACY_DIST);

const problems = [];

function restore() {
  writeFileSync(LEGACY_SRC, srcOriginal, 'utf8');
  writeFileSync(LEGACY_DIST, distOriginal, 'utf8');
}

try {
  // 基线：未变异时两个守卫必须全绿
  const baseEffect = runGuard(EFFECT_GUARD);
  const baseSource = runGuard(SOURCE_GUARD);
  if (baseEffect.fails.length) problems.push('基线（效果守卫）就不绿：' + baseEffect.fails.join(' | '));
  if (baseSource.fails.length) problems.push('基线（源码守卫）就不绿：' + baseSource.fails.join(' | '));
  console.log(`[baseline] effect pass=${baseEffect.pass} fail=${baseEffect.fails.length} · source pass=${baseSource.pass} fail=${baseSource.fails.length}`);

  // ---- 变异 A：dist 副本漂移（只改 dist）⇒ 只红「逐字节一致」那条 ----
  writeFileSync(LEGACY_DIST, distOriginal + '\n// MUTANT-A\n', 'utf8');
  const a = runGuard(EFFECT_GUARD);
  expectFails('mutant-A', a.fails, ['旧结构表副本逐字节一致']);
  restore();

  // ---- 变异 B：旧结构规则整体失效（src + dist 同步）⇒ 红「真 301」与「一跳」两条 ----
  const mutatedB = srcOriginal.replace(
    'export function resolveLegacyRedirect(pathname) {',
    'export function resolveLegacyRedirect(pathname) {\n  return null; // MUTANT-B',
  );
  if (mutatedB === srcOriginal) problems.push('变异 B 未命中锚点（resolveLegacyRedirect 的签名变了？）');
  else {
    writeFileSync(LEGACY_SRC, mutatedB, 'utf8');
    copyFileSync(LEGACY_SRC, LEGACY_DIST);
    const b = runGuard(EFFECT_GUARD);
    expectFails('mutant-B', b.fails, ['真的 301', '一跳到位']);
  }
  restore();

  // ---- 变异 C：一条 to 指错（src + dist 同步）⇒ 源码守卫只红「按注册表复算」那条 ----
  // ⚠️ 锚点必须打在**当前表里真实存在**的那一行（表会变 ⇒ 锚点会过期 ⇒ 打空 = 没测到）。
  const anchorRow = srcOriginal.match(/^  \{ from: '[^']+', to: '[^']+' \},$/m)?.[0];
  if (!anchorRow) problems.push('变异 C 找不到锚点（表的行形状变了？）');
  const mutatedC = anchorRow
    ? srcOriginal.replace(anchorRow, anchorRow.replace(/to: '[^']+'/, "to: '/zh/saas-metrics/mrr-growth-strategies-guide/'"))
    : srcOriginal;
  if (mutatedC === srcOriginal) problems.push('变异 C 未命中锚点（表的行形状变了？）');
  else {
    writeFileSync(LEGACY_SRC, mutatedC, 'utf8');
    copyFileSync(LEGACY_SRC, LEGACY_DIST);
    const c = runGuard(SOURCE_GUARD);
    expectFails('mutant-C', c.fails, ['按注册表复算出来']);
  }
  restore();
} finally {
  restore();
}

if (sha(LEGACY_SRC) !== srcSha) problems.push('还原后 src 的 sha256 不一致（台子留了脏仓库）');
if (sha(LEGACY_DIST) !== distSha) problems.push('还原后 dist 的 sha256 不一致（台子留了脏仓库）');

if (problems.length) {
  console.error('\n[FAIL]');
  for (const p of problems) console.error('  - ' + p);
  process.exit(1);
}
console.log('\n[PASS] 三个变异各自精确红在预期的断言上 + 还原后逐字节一致 ⇒ 两个守卫都有牙。');
