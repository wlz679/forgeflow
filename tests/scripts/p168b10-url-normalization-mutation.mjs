// P168 批次 10 —— URL 规范化守卫的**变异台子**（验收数字可复算）。
//
// 为什么要有它 —— 「守卫绿了」不等于「守卫有牙」。本台子证明效果级守卫的两条关键断言
// **都承重、且互相隔离**：
//   · **变异 A（规则失效）** —— 把 `resolveSlashRedirect` 改成恒 `null`（= 批次 9 的死代码状态）
//     ⇒ 预期**只红**「无斜杠的预渲染页真的 301」那条（其余 5 条仍绿）。
//   · **变异 B（dist 副本漂移）** —— 只改 `dist/_worker.js/url-normalization.mjs`、不动 src
//     ⇒ 预期**只红**「规则副本逐字节一致」那条（其余 5 条仍绿）。
//   · 还原后 src 与 dist 必须**逐字节一致**（sha256 比对）⇒ 台子不留脏仓库。
//
// 用法（从仓库根跑）：`node tests/scripts/p168b10-url-normalization-mutation.mjs`
// ⚠️ 它会**临时改写** src 与 dist 里的规则文件 ⇒ 跑的时候别同时跑全量套件。
//
// ⚠️ 文件名**不能**以 `.test.ts` / `.test.mjs` 结尾 —— tests/run.mjs 的 walkTestSuites
//   只收这两个后缀 ⇒ 误命名会让套件计数漂移、meta-守卫变红。

import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync, copyFileSync, rmSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const SRC = resolve(ROOT, 'src', 'lib', 'url-normalization.mjs');
const DIST = resolve(ROOT, 'dist', '_worker.js', 'url-normalization.mjs');
const GUARD = resolve(ROOT, 'tests', 'url-normalization-effect-guard.test.ts');

const sha = (p) => createHash('sha256').update(readFileSync(p)).digest('hex');

/**
 * 跑一次效果级守卫并解析 TAP。
 *
 * ⚠️ 必须用 **spawnSync** 而不是 execFileSync —— 变异体下守卫**应当**以非 0 退出码结束
 *   （那正是「它抓到了」的证据）⇒ execFileSync 会抛异常 ⇒ 台子自己先崩了。
 */
function runGuard() {
  const r = spawnSync(process.execPath, ['--import', 'tsx', GUARD], {
    cwd: ROOT,
    encoding: 'utf8',
    env: { ...process.env, CI: 'true', RUN_BUILD_TESTS: '1' },
  });
  const out = `${r.stdout ?? ''}\n${r.stderr ?? ''}`;
  const fails = [...out.matchAll(/^not ok \d+ - (.+)$/gm)].map((m) => m[1].trim());
  const pass = Number(/^# pass (\d+)$/m.exec(out)?.[1] ?? -1);
  return { fails, pass, code: r.status };
}

if (!existsSync(DIST)) {
  console.error('dist/_worker.js/url-normalization.mjs 不存在 —— 先跑 pnpm build');
  process.exit(1);
}

const srcOriginal = readFileSync(SRC, 'utf8');
const distOriginal = readFileSync(DIST, 'utf8');
const srcSha = sha(SRC);
const distSha = sha(DIST);

const problems = [];

function restore() {
  writeFileSync(SRC, srcOriginal, 'utf8');
  writeFileSync(DIST, distOriginal, 'utf8');
}

try {
  // 基线：未变异时必须全绿
  const base = runGuard();
  if (base.fails.length) problems.push('基线就不绿：' + base.fails.join(' | '));
  console.log(`[baseline] pass=${base.pass} fail=${base.fails.length}`);

  // ---- 变异 A：规则失效（src + dist 同步改）⇒ 只红效果那条 ----
  const mutated = srcOriginal.replace(
    'export function resolveSlashRedirect(pathname) {',
    'export function resolveSlashRedirect(pathname) {\n  return null; // MUTANT-A',
  );
  if (mutated === srcOriginal) problems.push('变异 A 未命中锚点（resolveSlashRedirect 的签名变了？）');
  else {
    writeFileSync(SRC, mutated, 'utf8');
    copyFileSync(SRC, DIST);
    const a = runGuard();
    console.log(`[mutant-A] fail=${a.fails.length} :: ${a.fails.join(' | ')}`);
    if (a.fails.length !== 1) problems.push(`变异 A 应精确红 1 条，实得 ${a.fails.length}`);
    else if (!a.fails[0].includes('无斜杠')) problems.push('变异 A 红的不是「无斜杠」那条：' + a.fails[0]);
  }
  restore();

  // ---- 变异 B：只改 dist 副本 ⇒ 只红逐字节一致那条 ----
  writeFileSync(DIST, distOriginal + '\n// MUTANT-B\n', 'utf8');
  const b = runGuard();
  console.log(`[mutant-B] fail=${b.fails.length} :: ${b.fails.join(' | ')}`);
  if (b.fails.length !== 1) problems.push(`变异 B 应精确红 1 条，实得 ${b.fails.length}`);
  else if (!b.fails[0].includes('逐字节一致')) problems.push('变异 B 红的不是「逐字节一致」那条：' + b.fails[0]);
} finally {
  restore();
}

if (sha(SRC) !== srcSha) problems.push('还原后 src 的 sha256 不一致（台子留了脏仓库）');
if (sha(DIST) !== distSha) problems.push('还原后 dist 的 sha256 不一致（台子留了脏仓库）');

if (problems.length) {
  console.error('\n[FAIL]');
  for (const p of problems) console.error('  - ' + p);
  process.exit(1);
}
console.log('\n[PASS] 两个变异各精确红 1 条 + 还原后逐字节一致 ⇒ 效果级守卫有牙。');
