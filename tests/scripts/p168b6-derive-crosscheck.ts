#!/usr/bin/env node
// P168 批次 6 —— **派生器 vs 实现**的交叉核对台子（入库存档）。
//
// 为什么需要它
// ------------
// tests/helpers/derived-price-expectations.ts 是**独立复刻**的一份实现
// （刻意**不** import src/lib/live-price.ts）⇒ 判据与实现不同源 ⇒ 实现算错时
// 守卫照样红（这正是「不同源」的价值）。
//
// 但「不同源」本身不保证两份实现**一致** ⇒ 需要一个可复算的核对台子：
// 同一批 token 过一遍两边，**零分歧**才算数（批次 6 实测：45 个 token 零分歧）。
//
// 跑法（必须从**仓库根**跑）：
//   node --import tsx tests/scripts/p168b6-derive-crosscheck.ts
//
// ⚠️ 不进测试套件（文件名不带 .test.ts）⇒ walkTestSuites 不会把它算成套件。
//   它是**验收脚本**：改派生器或 live-price.ts 之后跑一遍，看 mismatches 是否为 0。
//
// Build dependency: none (source-only).

import { derivedExpected } from '../helpers/derived-price-expectations.ts';
import { resolveLiveTokens } from '../../src/lib/live-price.ts';

const TOKENS = [
  // —— topic 守卫 ——
  '{{live:openai/gpt-5}}', '{{liveIn:openai/gpt-5}}', '{{liveOut:openai/gpt-5}}',
  '{{liveName:openai/gpt-5}}', '{{liveMonthly:openai/gpt-5}}',
  '{{liveRatioIn:openai/gpt-5|anthropic/claude-opus-5}}',
  '{{liveRatioOut:openai/gpt-5|anthropic/claude-opus-5}}',
  '{{liveBandIn:openai/gpt-5|anthropic/claude-opus-5}}',
  '{{liveBandOut:openai/gpt-5|anthropic/claude-opus-5}}',
  '{{liveRatioBandIn:openai/gpt-5|anthropic/claude-opus-5|google/gemini-2.5-pro}}',
  '{{liveRatioBandOut:openai/gpt-5|anthropic/claude-opus-5|google/gemini-2.5-pro}}',
  '{{liveDate}}',
  // —— FAQ 守卫 ——
  '{{live:anthropic/claude-opus-4-8}}', '{{live:anthropic/claude-haiku-4-5}}',
  '{{live:google/gemini-2.5-flash}}', '{{live:deepseek/deepseek-coder}}',
  '{{liveIn:openai/gpt-4o}}', '{{liveOut:openai/gpt-4o-mini}}',
  '{{liveBatch:google/gemini-3-flash}}', '{{liveBatchIn:google/gemini-3.1-pro}}',
  '{{liveShareIn:anthropic/claude-opus-4-8|openai/gpt-4o}}',
  '{{liveShareMix:deepseek/deepseek-v4.1-flash-1017|openai/gpt-4o}}',
  '{{liveCostIn:openai/gpt-5|1000}}', '{{liveCostOut:openai/gpt-5|500}}',
  '{{liveCostMix:openai/gpt-5|1000|500}}',
  '{{liveScaledIn:anthropic/claude-sonnet-4-6|0.1}}',
  '{{liveScaledIn:deepseek/deepseek-v4.1-flash-1017|0.02}}',
  '{{liveMonthlyAt:deepseek/deepseek-v4.1-flash-1017|3000}}',
  '{{liveMonthlyAt:openai/gpt-4o|3000}}', '{{liveMonthlyAt:openai/gpt-5-nano|100000}}',
  // —— 图片 / 训练守卫 ——
  '{{liveImagePerImage:dalle-3}}', '{{liveImagePerImageTrim:dalle-3}}',
  '{{liveImageSubRange:midjourney-v7}}', '{{liveImageSubTier:midjourney-v7|1}}',
  '{{liveImageMonthly:stable-diffusion-4|1000}}', '{{liveImageAdvMult:hd}}',
  '{{liveImageCheapest:stable-diffusion-4}}', '{{liveTrainingDataProcess}}',
  '{{liveTrainingGpuRate:A100-80GB}}', '{{liveTrainingGpuName:A100-80GB}}',
  '{{liveTrainingStorage}}', '{{liveTrainingStorageFor:100}}',
  '{{liveTrainingGpuCost:H100-80GB|4|4}}', '{{liveTrainingFullFtMult}}',
  '{{liveTrainingSpotOff}}', '{{liveTrainingReservedOff}}',
];

let bad = 0;
for (const token of TOKENS) {
  let impl: string;
  let mine: string;
  try {
    impl = resolveLiveTokens(token);
  } catch (e) {
    impl = 'THROW ' + (e instanceof Error ? e.message : String(e));
  }
  try {
    mine = derivedExpected(token);
  } catch (e) {
    mine = 'THROW ' + (e instanceof Error ? e.message : String(e));
  }
  const same = impl === mine;
  if (!same) bad++;
  console.log((same ? 'OK  ' : 'DIFF') + ' ' + token + '  impl=' + impl + '  derived=' + mine);
}

if (bad > 0) {
  console.error(`\n❌ ${bad} / ${TOKENS.length} 个 token 上派生器与实现不一致 ⇒ 守卫的判据已经偏了`);
  process.exit(1);
}
console.log(`\n✅ ${TOKENS.length} 个 token 上派生器与实现零分歧`);
