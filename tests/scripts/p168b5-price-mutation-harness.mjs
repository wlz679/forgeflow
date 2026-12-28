#!/usr/bin/env node
// P168 批次 5 —— 价格声明面守卫的**变异台子**（入库存档）。
//
// 为什么要有这个台子
// ------------------
// 本批修的两个洞，都是「守卫看起来是绿的、其实没守」的形态：
//   ① 守卫把期望值**写死** ⇒ bot 的下一次**合法**刷新就把 CI 弄红 ⇒ bot PR 卡死
//      ⇒ **定价数据停更**（11-09 → 12-21 停更 42 天的事故形态）
//   ② 「token 在不在」只是**存在性**断言 ⇒ 同一个 token 在一个文件里出现两次时，
//      把**其中一处**换成手写数字仍能过（变异实测：旧判据 7/7 全绿）
// 而「守卫有没有牙」**只能靠注入缺陷看它报不报红**来证明 —— 光看它绿不算数。
//
// 跑法（必须从**仓库根**跑）：
//   node tests/scripts/p168b5-price-mutation-harness.mjs
//
// ⚠️ 本脚本会**临时改动仓库里的文件** ⇒ 每个场景都在 try/finally 里还原，
//    并用 sha256 校验「还原后逐字节一致」⇒ 跑完仓库必须与跑之前完全一样。
//    任何一步没还原 ⇒ 退出码非 0。

import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..', '..');

/** 跑一个守卫套件，取它的 pass / fail 计数 */
function runGuard(rel) {
  const r = spawnSync(process.execPath, ['--import', 'tsx', '--test', rel], {
    cwd: ROOT,
    encoding: 'utf8',
  });
  const out = (r.stdout || '') + (r.stderr || '');
  const pick = (re) => {
    const m = out.match(re);
    return m ? Number(m[1]) : -1;
  };
  return { pass: pick(/# pass (\d+)/), fail: pick(/# fail (\d+)/), code: r.status };
}

const sha = (p) => createHash('sha256').update(readFileSync(p)).digest('hex');

/**
 * 变异场景。每个场景 = 「把某个文件改成有缺陷的样子 ⇒ 对应守卫必须报红」。
 * from / to 必须是**逐字**匹配（用 'replace' 只替换**第一处** ⇒ 正好复现
 * 「同一 token 出现两次、只改其中一处」那个洞）。
 */
const SCENARIOS = [
  {
    id: 'M1',
    name: '工具正文注入手写单价 ⇒ 期望报红',
    guard: 'tests/tool-prose-live-price-guard.test.ts',
    file: 'src/content/tools/solopreneur-gemini-api-cost-calculator.md',
    from: 'This calculator projects API costs for {{livePopularModelCount:google}} Google Gemini models',
    to: 'This calculator projects API costs for $0.30 / $1.20 Google Gemini models',
  },
  {
    id: 'M2',
    name: '只把**一处**计数 token 换成手写数字 ⇒ 期望报红（存在性断言的老洞）',
    guard: 'tests/tool-prose-live-price-guard.test.ts',
    file: 'src/content/tools/solopreneur-gemini-api-cost-calculator.md',
    from: 'This calculator projects API costs for {{livePopularModelCount:google}} Google Gemini models',
    to: 'This calculator projects API costs for 8 Google Gemini models',
  },
  {
    id: 'M3',
    name: '引擎 FAQ 的数量 token 换成手写数字 ⇒ 期望报红',
    guard: 'tests/engine-faq-live-price-guard.test.ts',
    file: 'src/engines/ai-cost/gemini-api-cost-calculator.ts',
    from: 'Available on {{liveCacheModelCount:google}} of the {{livePopularModelCount:google}} current models',
    to: 'Available on 5 of the 8 current models',
  },
  {
    id: 'M4',
    name: '实现把「有批处理档」算成「全部型号」⇒ 期望报红（派生值断言的老洞）',
    guard: 'tests/engine-faq-live-price-guard.test.ts',
    file: 'src/lib/live-price.ts',
    from: 'Number(m.batchInput ?? 0) > 0 && Number(m.batchOutput ?? 0) > 0',
    to: 'true',
  },
  {
    id: 'M5',
    name: '只改 zh（en 改了 zh 没改）⇒ 期望报红（三处同步）',
    guard: 'tests/engine-faq-live-price-guard.test.ts',
    file: 'src/i18n/locales/zh.json',
    from: '批量支持 {{liveBatchModelCount:google}} / {{livePopularModelCount:google}} 个当前模型',
    to: '批量支持 5 / 8 个当前模型',
  },
  // —— P168 批次 7：新增的文件 / 新增的数量形态断言 / 只改 zh 一侧 ——
  {
    id: 'M6',
    name: 'ai-image 正文的单张价 token 换成手写 ⇒ 期望报红（批次 7 新增文件被守）',
    guard: 'tests/tool-prose-live-price-guard.test.ts',
    file: 'src/content/tools/solopreneur-ai-image-cost-calculator.md',
    from: '{{liveImagePerImageTrim:dalle-4}}/image',
    to: '$0.12/image',
  },
  {
    id: 'M7',
    name: 'ai-training 正文的时薪 token 换成手写 ⇒ 期望报红（批次 7 新增文件被守）',
    guard: 'tests/tool-prose-live-price-guard.test.ts',
    file: 'src/content/tools/solopreneur-ai-training-cost-estimator.md',
    from: '{{liveTrainingGpuRate:H100-80GB}}/hr',
    to: '$2.50/hr',
  },
  {
    id: 'M8',
    name: 'openai 正文的数量声明换成手写 ⇒ 期望报红（批次 7 新增的数量形态断言）',
    guard: 'tests/tool-prose-live-price-guard.test.ts',
    file: 'src/content/tools/solopreneur-openai-token-calculator.md',
    from: '{{livePopularModelCount:openai}} OpenAI models',
    to: '18 OpenAI models',
  },
  {
    id: 'M9',
    name: '只改 claude 的 zh 一侧（en 没改）⇒ 期望报红（en/zh 种类一致性）',
    guard: 'tests/tool-prose-live-price-guard.test.ts',
    file: 'src/content/tools/solopreneur-claude-api-cost-calculator.zh.md',
    from: '{{livePopularModelCount:anthropic}}',
    to: '13',
  },
  {
    id: 'M10',
    name: '偷换走读场景的 payload（15,000 次/月 ⇒ 500 次/月）⇒ 期望报红（场景钉死）',
    guard: 'tests/tool-prose-live-price-guard.test.ts',
    file: 'src/content/tools/solopreneur-claude-api-cost-calculator.md',
    from: '{{liveMonthlyAt:anthropic/claude-sonnet-4-6|15000}}',
    to: '{{liveMonthlyAt:anthropic/claude-sonnet-4-6|500}}',
  },
];

const problems = [];

console.log('== 基线（未注入任何缺陷时，守卫必须全绿）==');
for (const guard of [...new Set(SCENARIOS.map((s) => s.guard))]) {
  const base = runGuard(guard);
  const ok = base.fail === 0 && base.pass > 0;
  console.log(`  ${ok ? '✔' : '✘'} ${guard} · pass=${base.pass} fail=${base.fail}`);
  if (!ok) problems.push(`基线不绿：${guard}（pass=${base.pass} fail=${base.fail}）`);
}

console.log('\n== 变异场景（注入缺陷 ⇒ 守卫必须报红）==');
for (const s of SCENARIOS) {
  const abs = resolve(ROOT, s.file);
  const original = readFileSync(abs, 'utf8');
  const before = sha(abs);
  if (!original.includes(s.from)) {
    problems.push(`${s.id}: ${s.file} 里找不到待变异的片段（源码变了，台子要跟着改）`);
    console.log(`  ✘ ${s.id} · 待变异片段不存在`);
    continue;
  }
  let res;
  try {
    writeFileSync(abs, original.replace(s.from, s.to));
    res = runGuard(s.guard);
  } finally {
    writeFileSync(abs, original);
  }
  const after = sha(abs);
  const restored = after === before;
  const red = res.fail > 0;
  console.log(
    `  ${red && restored ? '✔' : '✘'} ${s.id} · ${s.name} · pass=${res.pass} fail=${res.fail}` +
      (restored ? '' : ' · ⚠️ 还原失败（sha256 不一致）'),
  );
  if (!red) problems.push(`${s.id}: 注入缺陷后守卫**没有**报红 ⇒ 这条断言没有牙（${s.guard}）`);
  if (!restored) problems.push(`${s.id}: 还原后 sha256 与变异前不一致 ⇒ 文件没还原干净`);
}

console.log('\n== 收尾（还原后再跑一次，必须仍然全绿）==');
for (const guard of [...new Set(SCENARIOS.map((s) => s.guard))]) {
  const res = runGuard(guard);
  const ok = res.fail === 0 && res.pass > 0;
  console.log(`  ${ok ? '✔' : '✘'} ${guard} · pass=${res.pass} fail=${res.fail}`);
  if (!ok) problems.push(`收尾不绿：${guard}（pass=${res.pass} fail=${res.fail}）`);
}

if (problems.length) {
  console.log('\n❌ 变异台子发现问题：');
  for (const p of problems) console.log('  - ' + p);
  process.exit(1);
}
console.log('\n✅ 变异台子全部通过：每个注入缺陷都被精确报红，且仓库已逐字节还原');
