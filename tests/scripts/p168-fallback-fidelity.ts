#!/usr/bin/env node
// P168 B3-18 —— 「英文兜底逐字 == 改前原文」A/B 核对工具（可复算 · 入库）。
//
// ⭐ 它守的是什么
//   本批（形态① 整行令牌化）把整行英文包成了 token：
//     改前： '🔄 What-If: if deflection climbs to ' + fmtPct(ifRate) + ' …'
//     改后： makeToken('calc_out.deflection_rate.row.whatif_body', '🔄 What-If: …', { pct: … })
//   ⇒ token 的英文兜底必须与改前那行英文逐字相等，否则英文页变了。
//
// ⭐ 为什么 G9 不够（G9 比的是「静态卡片」，本工具比的是「generate() 逐行」）
//   · G9（p168-en-page-parity.ts）比的是 staticExamples[0]（codegen 固化的一组输入）
//     vs 基线提交 ⇒ 只覆盖一组输入 + 一个产物切片。
//   · 本工具把基线提交的 generate() 和工作区的 generate() 在同一批输入下各跑一遍
//     ⇒ 逐行比对英文兜底 ⇒ 覆盖 generate() 的每一个分支。
//   ⇒ 两者互补：G9 守「静态卡片」，本工具守「运行时逐行」。
//
// ⭐ 做法（只读 git 历史 + 跑引擎 ⇒ 不改仓库任何文件）
//   ① git ls-tree + git cat-file --batch 把 PRE_BATCH_SHA 的整棵 src/ 树抽到影子目录
//      （tmp/p168-fallback-shadow/head/）—— 沿用 tests/scripts/contract-scan-at-ref.ts
//      的既有做法（同一套抽取逻辑，不重新发明）。
//   ② 影子树里 import 该 ref 的引擎注册表 + 本批改动过的引擎文件 ⇒ 拿到「改前」的 generate()。
//   ③ 工作区侧 import 同一个注册表 + 同一批引擎文件 ⇒ 拿到「改后」的 generate()。
//   ④ 同一批输入（codegen 默认输入；两边喂同一个对象）⇒ 逐行比对。
//
// ⭐ 判据（英文兜底怎么取）
//   · 一行是 token（形如 $code{params}|英文兜底|）⇒ 取第一个 | 之后、末尾 | 之前那段。
//   · 一行不是 token ⇒ 整行就是（改前的）英文原文。
//   · 两侧用同一个渲染器（renderCalcOutput(line, {}) —— 空模板 ⇒ 一律落回英文兜底）处理
//     ⇒ 比的就是用户在英文页看到的文本。
//   · 逐行逐字相等 ⇒ 该行过；不等 ⇒ 报「第 N 行」+ 两侧原文。
//
// ⚠️ 覆盖边界（2026-11-27 负对照实测）：本工具比的是服务端 generate() 的输出。
//   · 引擎文件里还有一段 FFK-SERVER-DERIVED 客户端 customFn 副本 —— 它不走 generate()
//     ⇒ 只改 customFn 副本（不改服务端）本工具测不到
//     （负对照实测：第一次变异只命中副本 ⇒ 仍绿）。
//   · 那段副本由 scripts/codegen-customfn.mjs 从服务端源码生成 ⇒ 客户端副本的漂移由
//     codegen-customfn --check 守（G2）⇒ 两道门合起来覆盖两端，本工具不重复造。
//   · 变异要打中本工具 ⇒ 必须改服务端 generate() 里的兜底文本
//     （负对照实测：改 3 处 ⇒ exit 1 ⇒ 判据有牙）。
//
// ⚠️ 文件名不带 .test.ts ⇒ 不进 tests/build-dep-suites.mjs 的 walkTestSuites
//    ⇒ 套件计数（301 / 68 / 233）不变。
//
// 跑法（必须从仓库根跑；脚本内所有 src/ 相对路径都按仓库根算）：
//   node node_modules/tsx/dist/cli.mjs tests/scripts/p168-fallback-fidelity.ts
//
// ⚠️ 为什么是 .ts（不是 .mjs）：引擎是 .ts ⇒ .mjs 里 import .ts 会产生双实例
//    （ESM 侧的 registry 与引擎内部 require 的 registry 不是同一个模块实例）
//    ⇒ getAllEngines() 返回 0 ⇒ 判据形同虚设（同 p168-b315-params-coverage.mjs 的实测教训）。
//    ⇒ 统一走 tsx（见上面的跑法）⇒ 两边落在同一个模块实例上。
// ⚠️ 不能用顶层 await —— 本仓库 tsconfig 是 commonjs ⇒ tsx 把本文件编成 CJS
//    ⇒ 顶层 await 直接报 Top-level await is currently not supported with the cjs output format
//    ⇒ 与 contract-scan-at-ref.ts 同款：main().catch(...)
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

import '../../src/engines/index.ts';
import { getAllEngines } from '../../src/core/engines/registry.ts';
import { renderCalcOutput } from '../../src/lib/calc-output-i18n.ts';
import { codegenDefaults } from './p168-server-client-parity.ts';

const ROOT = resolve(import.meta.dirname, '..', '..');

/**
 * ⭐ 本批（形态① 整行令牌化）之前的最后一个提交 —— 「改前」的那一侧。
 *   ⚠️ 不得改成 HEAD —— 一提交，HEAD 就成了「改后」⇒ 两边恒等 ⇒ 真空绿。
 */
const PRE_BATCH_SHA = '8a4b15b';

const SHADOW = resolve(ROOT, 'tmp', 'p168-fallback-shadow');
const HEAD_SRC = resolve(SHADOW, 'head');

/** 把 ref 的整棵 src/ 树抽到 dest（沿用 contract-scan-at-ref.ts 的做法） */
function extractSrcAtRef(ref: string, dest: string): void {
  const listing = execFileSync('git', ['ls-tree', '-r', '--name-only', ref, '--', 'src'], {
    cwd: ROOT,
    encoding: 'utf8',
  });
  const paths = listing.split('\n').filter(Boolean);
  if (paths.length === 0) throw new Error('ref ' + ref + ' 没有 src/ 树');
  const input = paths.map((p) => ref + ':' + p + '\n').join('');
  const raw = execFileSync('git', ['cat-file', '--batch'], {
    cwd: ROOT,
    input,
    encoding: null,
    maxBuffer: 256 * 1024 * 1024,
  }) as Buffer;
  let offset = 0;
  for (const p of paths) {
    const nl = raw.indexOf(0x0a, offset);
    if (nl < 0) throw new Error('cat-file 输出不可解析：' + p);
    const header = raw.subarray(offset, nl).toString('utf8');
    const size = Number(header.split(' ')[2]);
    if (!Number.isFinite(size)) throw new Error('cat-file 头不可解析：' + p);
    const content = raw.subarray(nl + 1, nl + 1 + size);
    offset = nl + 1 + size + 1;
    const outPath = join(dest, p);
    mkdirSync(dirname(outPath), { recursive: true });
    writeFileSync(outPath, new Uint8Array(content));
  }
}

/** 本批改动过的引擎源文件（相对仓库根）—— 「改前 vs 改后」两侧跑的就是这批文件 */
function changedEngineFiles(): string[] {
  const out = execFileSync('git', ['diff', '--name-only', PRE_BATCH_SHA, '--', 'src/engines'], {
    cwd: ROOT,
    encoding: 'utf8',
  });
  return out.split('\n').filter((s) => s.endsWith('.ts')).sort();
}

/** generate() 的输出 ⇒ 逐行英文文本（token 行落回英文兜底） */
function englishLines(raw: unknown): string[] {
  const arr = Array.isArray(raw) ? raw.map(String) : String(raw).split('\n');
  return arr.map((l) => renderCalcOutput(l, {}));
}

async function runGenerate(engine: any, inputs: Record<string, string>): Promise<string[]> {
  const fn = engine.generate ?? engine.calculate;
  if (typeof fn !== 'function') throw new Error('引擎没有 generate/calculate');
  const raw = await fn.call(engine, inputs);
  return englishLines(raw);
}

interface Row {
  slug: string;
  file: string;
  ok: boolean;
  nowLines: number;
  diffs: string[];
}

async function main(): Promise<void> {
  const files = changedEngineFiles();
  if (files.length === 0) {
    console.error('✗ 没有找到任何本批改动过的引擎文件（git diff ' + PRE_BATCH_SHA + ' -- src/engines 为空）');
    process.exit(1);
  }
  console.log('本批改动过的引擎文件 ' + files.length + ' 个（对比基线 ' + PRE_BATCH_SHA + '）');

  rmSync(SHADOW, { recursive: true, force: true });
  mkdirSync(HEAD_SRC, { recursive: true });

  const nowEngines = new Map<string, any>();
  for (const e of getAllEngines() as any[]) nowEngines.set(e.slug, e);

  const rows: Row[] = [];
  try {
    extractSrcAtRef(PRE_BATCH_SHA, HEAD_SRC);

    // —— 改前那侧：影子树里的注册表 + 本批改动过的引擎文件 ——
    const headRegistry = pathToFileURL(join(HEAD_SRC, 'src/core/engines/registry.ts')).href;
    const { getAllEngines: getHeadEngines } = (await import(headRegistry)) as { getAllEngines: () => any[] };
    const headSlugByFile = new Map<string, string>();
    for (const f of files) {
      const before = new Set((getHeadEngines() as any[]).map((e) => e.slug));
      await import(pathToFileURL(join(HEAD_SRC, f)).href);
      const added = (getHeadEngines() as any[]).filter((e) => !before.has(e.slug));
      for (const e of added) headSlugByFile.set(f, e.slug);
    }

    const headEngines = new Map<string, any>();
    for (const e of getHeadEngines() as any[]) headEngines.set(e.slug, e);

    if (headEngines.size === 0) {
      console.error('✗ 影子树里 getAllEngines() 返回 0 ⇒ 双实例陷阱 ⇒ 判据形同虚设');
      process.exit(1);
    }
    if (headEngines.size !== files.length) {
      console.error('✗ 影子树里的引擎数（' + headEngines.size + '）与改动过的文件数（' + files.length + '）不一致');
      process.exit(1);
    }

    const defaults = codegenDefaults();
    const pairs = [...headEngines.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1));
    for (const [slug, headEngine] of pairs) {
      let file = '(未知文件)';
      for (const [f, s] of headSlugByFile) if (s === slug) file = f;
      const nowEngine = nowEngines.get(slug);
      if (!nowEngine) {
        rows.push({ slug, file, ok: false, nowLines: 0, diffs: ['工作区里没有这个引擎（slug=' + slug + '）'] });
        continue;
      }
      const inputs = defaults[slug] ?? {};
      const A = await runGenerate(headEngine, inputs);
      const B = await runGenerate(nowEngine, inputs);
      const diffs: string[] = [];
      if (A.length !== B.length) {
        diffs.push('行数不同：改前 ' + A.length + ' 行 · 改后 ' + B.length + ' 行');
      }
      for (let i = 0; i < Math.max(A.length, B.length); i++) {
        if (A[i] !== B[i]) {
          diffs.push('第 ' + (i + 1) + ' 行：改前 ' + JSON.stringify(A[i]) + ' 改后 ' + JSON.stringify(B[i]));
        }
      }
      rows.push({ slug, file, ok: diffs.length === 0, nowLines: B.length, diffs });
    }
  } finally {
    rmSync(SHADOW, { recursive: true, force: true });
  }

  let bad = 0;
  for (const r of rows) {
    if (r.ok) {
      console.log('✔ ' + r.slug + ' ⇒ 英文兜底逐字不变（' + r.nowLines + ' 行）');
      continue;
    }
    bad++;
    console.log('✗ ' + r.slug + ' ⇒ 英文兜底有 ' + r.diffs.length + ' 处不一致');
    for (const d of r.diffs.slice(0, 6)) console.log('    ' + d);
  }
  console.log('—— ' + rows.length + ' 个引擎 · 不一致 ' + bad + ' 个');
  process.exit(bad === 0 && rows.length > 0 ? 0 : 1);
}

// ⚠️ 不能用顶层 await —— 本仓库 tsconfig 是 commonjs ⇒ tsx 会把本文件编成 CJS
//    ⇒ 顶层 await 直接报 "Top-level await is currently not supported with the cjs output format"
//    ⇒ 与 contract-scan-at-ref.ts 同款：main().catch(...)
main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
