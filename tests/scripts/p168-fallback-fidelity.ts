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
//   · 本工具把基线提交的 generate() 和工作区的 generate() 在**多组输入**下各跑一遍
//     ⇒ 逐行比对英文兜底 ⇒ 覆盖各输入下的每一个输出行。
//   ⇒ 两者互补：G9 守「静态卡片」，本工具守「运行时逐行」。
//
// ⭐⭐ 覆盖范围（**如实表述** —— 2026-11-27 复审修正）
//   本工具覆盖的是：**输入集所触达到的每一个分支**。输入集由四部分组成：
//     ① 仓库共享变体集 variantsOf(base)（保比 ×2 / ×3+1 + 逐参数非等比扰动）
//     ② select 选项枚举（每个 select 输入的每个选项各一组）
//     ③ 边界组合（每个 number 输入单独取 0 + 全部取 0）
//     ④ 确定性 fuzz FUZZ_ROUNDS 轮（与 repo 的 p168-locale-branch-probe.ts 同口径）
//   ⚠️ **不是**「generate() 的每一个分支」—— 恒不可达的分支（死分支）永远不会被任何输入触达。
//   ⇒ 所以本工具在末尾输出**覆盖报告**：每个引擎「声明的 code」 vs 「已被输入集触达的 code」；
//     **未被触达且不在 KNOWN_UNREACHABLE 登记表里的 code ⇒ 覆盖缺口 ⇒ exit 1**（缺口可见）。
//     死分支**不硬造输入去够它们**（不可达），而是显式列进覆盖报告并附代数依据。
//
// ⭐ 做法（只读 git 历史 + 跑引擎 ⇒ 不改仓库任何文件）
//   ① git ls-tree + git cat-file --batch 把 PRE_BATCH_SHA 的整棵 src/ 树抽到影子目录
//      （tmp/p168-fallback-shadow/head/）—— 沿用 tests/scripts/contract-scan-at-ref.ts
//      的既有做法（同一套抽取逻辑，不重新发明）。
//   ② 影子树里 import 该 ref 的引擎注册表 + 本批改动过的引擎文件 ⇒ 拿到「改前」的 generate()。
//   ③ 工作区侧 import 同一个注册表 + 同一批引擎文件 ⇒ 拿到「改后」的 generate()。
//   ④ 同一批输入（两边喂同一个对象）⇒ 逐行比对。
//
// ⭐ 判据（英文兜底怎么取）
//   · 一行是 token（形如 $code{params}|英文兜底|）⇒ 取第一个 | 之后、末尾 | 之前那段。
//   · 一行不是 token ⇒ 整行就是（改前的）英文原文。
//   · 两侧用同一个渲染器（renderCalcOutput(line, {}) —— 空模板 ⇒ 一律落回英文兜底）处理
//     ⇒ 比的就是用户在英文页看到的文本。
//   · 逐行逐字相等 ⇒ 该行过；不等 ⇒ 报「输入组 + 第 N 行」+ 两侧原文。
//   · 两侧**都**抛错 ⇒ 该组输入跳过（引擎在该输入下本就不可用）；只有一侧抛错 ⇒ 算差异。
//
// ⚠️ 覆盖边界：本工具比的是**服务端 generate()**。引擎文件里还有一段 FFK-SERVER-DERIVED
//   客户端 customFn 副本 —— 它不走 generate() ⇒ 只改客户端副本本工具测不到
//   （负对照实测：第一次变异只命中副本 ⇒ 仍绿）。那段副本由 scripts/codegen-customfn.mjs
//   从服务端源码生成 ⇒ 客户端副本的漂移由 codegen-customfn --check（G2）守 ⇒ 两道门合起来覆盖两端。
//   变异要打中本工具 ⇒ 必须改**服务端 generate()** 里的兜底文本
//   （负对照实测：改 1 个字符 ⇒ exit 1 且报出引擎与行号）。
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
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

import '../../src/engines/index.ts';
import { getAllEngines } from '../../src/core/engines/registry.ts';
import { renderCalcOutput, extractTokenCodes } from '../../src/lib/calc-output-i18n.ts';
import { codegenDefaults } from './p168-server-client-parity.ts';
import { variantsOf } from './p168-variant-set.ts';

const ROOT = resolve(import.meta.dirname, '..', '..');

/**
 * ⭐ 本批（形态① 整行令牌化）之前的最后一个提交 —— 「改前」的那一侧。
 *   ⚠️ 不得改成 HEAD —— 一提交，HEAD 就成了「改后」⇒ 两边恒等 ⇒ 真空绿。
 */
const PRE_BATCH_SHA = '8a4b15b';

const SHADOW = resolve(ROOT, 'tmp', 'p168-fallback-shadow');
const HEAD_SRC = resolve(SHADOW, 'head');

/** 确定性 fuzz 的轮数（与 repo 的 p168-locale-branch-probe.ts 默认 PROBE_ROUNDS 一致） */
const FUZZ_ROUNDS = 400;

/**
 * ⭐⭐ 已知**不可达**分支登记表（代数证明 ⇒ 不硬造输入去够它们）。
 *   · 覆盖报告里**显式列出**这些 code + 依据 ⇒ 缺口可见，而不是隐形。
 *   · 若某个 code 未被输入集触达、且**不在**这张表里 ⇒ 那是**覆盖缺口** ⇒ exit 1。
 */
const KNOWN_UNREACHABLE: Record<string, string> = {
  'calc_out.dpa_cost.row.break_even_body_reduce_redlines':
    '代数：设 c=redlines、b=1+0.05c、t=DPAs/季、i=rounds×hr、s=时薪、V=99999/(4·i·s)、D=V/b、m=(V/t−1)/0.05。' +
    'R(redlines 降幅)=(c−m)/c、M(dpas 降幅)=(t−D)/t ⇒ R−M=(b·t−V)/(b·t·0.05·c)；' +
    'R 有限要求 m<c ⇒ V<b·t ⇒ b·t−V>0 ⇒ R>M 恒成立；R=∞ 时更不可能 ⇒ redlines 变体恒不是最小 ⇒ 恒不选中。',
  'calc_out.dpa_cost.row.break_even_body_reduce_rounds':
    '代数：rounds 变体只在其守卫 k=(n>1.2 且 re<v) 成立时才进候选（re=t·4·1.2·r·s·b，v=99999）。' +
    'k 成立 ⇒ re<v ⇒ D=v/(4·n·r·s·b) > 1.2·t ⇒ M=clamp((t−D)/t)=0 ⇒ M≤j(rounds 降幅) ⇒ ' +
    'rounds 变体恒不是最小；k 不成立时它根本不在候选里 ⇒ 恒不选中。',
  'calc_out.burn_multiple_rule_of_40.row.comparison_below':
    '结构死分支：对比表的 5 组 (growth, margin) 是**硬编码常量**（SEO long-tail 行，见 burn-multiple-rule-of-40-calculator.ts 的 combos）' +
    ' ⇒ verdict 是那 5 组常量的**纯函数** ⇒ 与用户输入无关 ⇒ 只有这 5 组能产出的 verdict 才可能出现；' +
    '实测（1,920 组输入：growth 8 档 × margin 10 档 × netBurn 6 档 × netNewARR 4 档）只产出 comparison / comparison_borderline。',
  'calc_out.burn_multiple_rule_of_40.row.comparison_fail':
    '同 comparison_below：对比表用硬编码常量 ⇒ verdict 集合固定 ⇒ below / fail 恒不可达（实测 1,920 组输入均未产出）。',
  'calc_out.saas_pricing_planner.row.health_enterprise_strong':
    '数值死分支：判据是「企业档 MRR 占比 > 25%」，而 4 个档位的 mid 价格都有**下限**' +
    '（Starter≥9·1000、Pro≥19·400、Max≥49·80、Enterprise≥199·12）⇒ 企业档占比上限 **10.424%**（数值扫描 basePrice 0.01→20000）' +
    ' ⇒ 恒 < 25% ⇒ 恒不触发。',
  'calc_out.saas_pricing_planner.row.health_blended_below':
    '数值死分支：判据是「加权毛利率 < 目标 70%」，而加权毛利率 = Σ(marginᵢ·MRRᵢ)/ΣMRRᵢ，' +
    '各档 margin 固定为 0.85/0.75/0.70/0.65 且 MRR 有下限 ⇒ 加权毛利率下限 **77.031%**（同一次数值扫描）' +
    ' ⇒ 恒 ≥ 70% ⇒ 恒不触发。',
};

/**
 * ⭐ 定向分支探针（fuzz / 变体集 / select 枚举都触达不到、但**确实可达**的分支 ⇒ 显式点名）。
 *   · cmp_roi 的 break_even_body_grow_dsars：需要 automation_uplift_pct > 100
 *     （r=200 时 |Δuplift|/r 与 |Δdsars|/a 的大小关系才翻转 ⇒ 才落到「涨 DSAR 量」这条路）。
 *   · supplier_scorecard 的 breakeven_headroom_threshold：onTimeHeadroom **恰好 = 0**（measure-zero）
 *     ⇒ 按引擎算式反解：targetOnTime = (80 − 其他三项贡献) / w.onTime = 50 ⇒ 设 onTimePct = 50。
 */
const TARGETED_PROBES: Record<string, Record<string, string>[]> = {
  'solopreneur-cmp-roi-calculator': [
    { cmp_monthly_cost: '500', dsars_per_month: '5', hours_per_dsar: '2', hourly_rate_dpo: '100', automation_uplift_pct: '200' },
  ],
  'solopreneur-supplier-scorecard-calculator': [
    { onTimePct: '50', defectRatePct: '0', leadVarianceDays: '0', costVariancePct: '0' },
  ],
};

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

/** 引擎源码里声明的 calc_out code（去掉共享的 label / section 段） */
function declaredCodes(file: string): string[] {
  const src = readFileSync(resolve(ROOT, file), 'utf8');
  const out = new Set<string>();
  for (const m of src.matchAll(/calc_out\.[a-z0-9_]+(?:\.[a-z0-9_]+)+/g)) {
    if (m[0].startsWith('calc_out.label.') || m[0].startsWith('calc_out.section.')) continue;
    out.add(m[0]);
  }
  return [...out].sort();
}

/**
 * 确定性 fuzz 输入（**照抄** tests/scripts/p168-locale-branch-probe.ts 的 fuzzInputs 口径：
 *   同样的量级表、同样的 sin 伪随机、同样的 rand(k) 取值方式）
 *   ⇒ 与 repo 自己的「分支可达性」方法论一致 ⇒ 覆盖口径可对齐。
 */
function fuzzInputs(engine: any, base: Record<string, string>, seed: number): Record<string, string> {
  const out: Record<string, string> = { ...base };
  const nums = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 15, 20, 25, 30, 40, 50, 60, 75, 100, 150, 200, 250, 300, 400, 500, 750, 1000, 1200, 1500, 2000, 3000, 5000, 7500, 10000, 25000, 50000, 100000, 250000, 500000, 1000000];
  const small = [0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.4, 0.5, 0.75, 0.85, 0.9, 0.95];
  const rand = (n: number) => Math.floor(Math.abs(Math.sin(seed * 9301 + n * 49297) * 233280) % 1 * 1000) / 1000;
  const inputs = engine.inputs ?? [];
  for (let k = 0; k < inputs.length; k++) {
    const inp = inputs[k];
    if (inp.type === 'select') {
      const opts = inp.options ?? [];
      if (opts.length) out[inp.name] = optionValue(opts[Math.floor(rand(k) * opts.length) % opts.length]);
    } else if (inp.type === 'number') {
      const r = rand(k + 7);
      out[inp.name] = r < 0.12
        ? String(small[Math.floor(rand(k + 3) * small.length) % small.length])
        : String(nums[Math.floor(r * nums.length) % nums.length]);
    }
  }
  return out;
}

/**
 * ⭐ select 选项的**真实取值**（照抄 repo 自己的 syntheticInputs 口径：
 *   选项是对象时取 .value / .label，**不能**直接 String(opt) ——
 *   那会得到 "[object Object]" ⇒ 那是**无效输入**（真实 UI 永远不会发它）
 *   ⇒ 分支会因「假输入」而假性不可达 ⇒ 覆盖报告会把可達分支误报成缺口）。
 */
function optionValue(opt: unknown): string {
  if (opt && typeof opt === 'object') {
    const o = opt as { value?: unknown; label?: unknown };
    return String(o.value ?? o.label ?? '');
  }
  return String(opt);
}

/** 一组输入（名字 + 输入值） */
interface InputSet { name: string; inputs: Record<string, string>; }

/**
 * ⭐ 这个引擎要试哪些输入 —— 四部分合起来（覆盖声明就以这四部分为准）：
 *   ① 仓库共享变体集 variantsOf(base)  ② select 选项枚举
 *   ③ 边界组合（每个 number 取 0 / 全部取 0）  ④ 确定性 fuzz FUZZ_ROUNDS 轮
 */
function inputSetsFor(slug: string, engine: any, base: Record<string, string>): InputSet[] {
  const out: InputSet[] = [];
  const push = (name: string, inputs: Record<string, string>) => out.push({ name, inputs });
  for (const v of variantsOf(base)) push('变体集·' + v.name, { ...v.inputs });
  for (const inp of (engine.inputs ?? [])) {
    if (inp.type !== 'select') continue;
    for (const opt of (inp.options ?? [])) {
      push('select·' + inp.name + '=' + optionValue(opt), { ...base, [inp.name]: optionValue(opt) });
    }
  }
  const numNames = (engine.inputs ?? []).filter((x: any) => x.type === 'number').map((x: any) => x.name);
  for (const nm of numNames) push('边界·' + nm + '=0', { ...base, [nm]: '0' });
  {
    const z: Record<string, string> = { ...base };
    for (const nm of numNames) z[nm] = '0';
    push('边界·全部=0', z);
  }
  for (let r = 0; r < FUZZ_ROUNDS; r++) push('fuzz#' + (r + 1), fuzzInputs(engine, base, r + 1));
  // ⑤ 定向分支探针（显式点名 ⇒ 覆盖报告里能看出这些分支是被**专门**测到的）
  for (const p of TARGETED_PROBES[slug] ?? []) push('定向探针', { ...base, ...p });
  return out;
}

interface GenResult { ok: boolean; raw: string; lines: string[]; err: string; }

/** generate() 的输出 ⇒ 原始文本 + 逐行英文文本（token 行落回英文兜底） */
async function runGenerate(engine: any, inputs: Record<string, string>): Promise<GenResult> {
  const fn = engine.generate ?? engine.calculate;
  if (typeof fn !== 'function') return { ok: false, raw: '', lines: [], err: '引擎没有 generate/calculate' };
  try {
    const raw = await fn.call(engine, inputs);
    const arr = Array.isArray(raw) ? raw.map(String) : String(raw).split('\n');
    const rawText = arr.join('\n');
    return { ok: true, raw: rawText, lines: arr.map((l) => renderCalcOutput(l, {})), err: '' };
  } catch (e: any) {
    return { ok: false, raw: '', lines: [], err: String(e?.message ?? e) };
  }
}

interface Row {
  slug: string;
  file: string;
  ok: boolean;
  sets: number;
  skipped: number;
  maxLines: number;
  diffs: string[];
  declared: string[];
  covered: string[];
  uncovered: string[];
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
        rows.push({ slug, file, ok: false, sets: 0, skipped: 0, maxLines: 0, diffs: ['工作区里没有这个引擎（slug=' + slug + '）'], declared: [], covered: [], uncovered: [] });
        continue;
      }
      const base = defaults[slug] ?? {};
      const sets = inputSetsFor(slug, nowEngine, base);
      const declared = declaredCodes(file);
      const observed = new Set<string>();
      const diffs: string[] = [];
      let skipped = 0;
      let maxLines = 0;
      for (const s of sets) {
        const A = await runGenerate(headEngine, s.inputs);
        const B = await runGenerate(nowEngine, s.inputs);
        if (!A.ok && !B.ok) { skipped++; continue; }
        if (!A.ok || !B.ok) {
          diffs.push('输入组「' + s.name + '」：只有一侧抛错（改前 ' + (A.ok ? '正常' : A.err) + ' · 改后 ' + (B.ok ? '正常' : B.err) + '）');
          continue;
        }
        for (const c of extractTokenCodes(B.raw)) observed.add(c);
        if (A.lines.length !== B.lines.length) {
          diffs.push('输入组「' + s.name + '」行数不同：改前 ' + A.lines.length + ' 行 · 改后 ' + B.lines.length + ' 行');
          continue;
        }
        maxLines = Math.max(maxLines, B.lines.length);
        for (let i = 0; i < A.lines.length; i++) {
          if (A.lines[i] !== B.lines[i]) {
            diffs.push('输入组「' + s.name + '」第 ' + (i + 1) + ' 行：改前 ' + JSON.stringify(A.lines[i]) + ' 改后 ' + JSON.stringify(B.lines[i]));
            break;
          }
        }
        if (diffs.length >= 5) break;
      }
      const covered = declared.filter((c) => observed.has(c));
      const uncovered = declared.filter((c) => !observed.has(c));
      rows.push({ slug, file, ok: diffs.length === 0, sets: sets.length, skipped, maxLines, diffs, declared, covered, uncovered });
    }
  } finally {
    rmSync(SHADOW, { recursive: true, force: true });
  }

  let bad = 0;
  for (const r of rows) {
    if (r.ok) {
      console.log('✔ ' + r.slug + ' ⇒ 英文兜底逐字不变（' + r.sets + ' 组输入 / 最多 ' + r.maxLines + ' 行）');
      continue;
    }
    bad++;
    console.log('✗ ' + r.slug + ' ⇒ 英文兜底有 ' + r.diffs.length + ' 处不一致');
    for (const d of r.diffs.slice(0, 6)) console.log('    ' + d);
  }

  // —— 覆盖报告（缺口可见，而不是隐形）——
  const allDeclared = rows.flatMap((r) => r.declared);
  const allCovered = rows.flatMap((r) => r.covered);
  const allUncovered = rows.flatMap((r) => r.uncovered);
  console.log('');
  console.log('—— 覆盖报告 ——');
  console.log('  声明 code ' + allDeclared.length + ' 个 · 已被输入集触达 ' + allCovered.length + ' 个 · 未触达 ' + allUncovered.length + ' 个');
  console.log('  （输入集 = 变体集 + select 枚举 + 边界组合 + fuzz ' + FUZZ_ROUNDS + ' 轮；不是「每一个分支」）');
  const gap = allUncovered.filter((c) => !(c in KNOWN_UNREACHABLE));
  const dead = allUncovered.filter((c) => c in KNOWN_UNREACHABLE);
  if (dead.length) {
    console.log('  ⓘ 不可达分支（代数证明 ⇒ 不硬造输入去够它们）：');
    for (const c of dead) console.log('    · ' + c + '\n      依据: ' + KNOWN_UNREACHABLE[c]);
  }
  if (gap.length) {
    console.error('  🚨 覆盖缺口（未被触达且不在不可达登记表里 ⇒ 有分支变体没被比对）：');
    for (const c of gap) console.error('    · ' + c);
  }
  console.log('—— ' + rows.length + ' 个引擎 · 不一致 ' + bad + ' 个 · 覆盖缺口 ' + gap.length + ' 个');
  process.exit(bad === 0 && gap.length === 0 && rows.length > 0 ? 0 : 1);
}

// ⚠️ 不能用顶层 await —— 本仓库 tsconfig 是 commonjs ⇒ tsx 把本文件编成 CJS
//    ⇒ 顶层 await 直接报 Top-level await is currently not supported with the cjs output format
//    ⇒ 与 contract-scan-at-ref.ts 同款：main().catch(...)
main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
