#!/usr/bin/env node
// P168 批次 5 —— **工具页正文的「价格声明面」守卫**（source-only）。
//
// 为什么需要它：AI 成本工具的正文（`src/content/tools/*.md`，**页面上真实渲染**）里
// **手写了模型单价** ⇒ 定价数据一刷新就过期 —— 实测两处现役错价：
//
//   DeepSeek V4 Flash  写 `$0.14 / $0.28`，数据集早已是 `$0.30 / $1.20`
//     ⇒ 同一页的「案例走读」还据此算出 `$0.84/月`（真实是 `$2.70/月`）
//   Gemini 3.1 Pro      写 `$2.50 / $15.00`，数据集现值是 `$2.00 / $12.00`
//
// ⭐ 为什么以前没人看见：`src/data/price-claim-surface-ledger.ts`（价格主张覆盖面台账）
//   登记了主题页 / 引擎 FAQ / 引擎 prose / 引擎 customFn / 静态示例，**唯独没有工具正文**
//   ⇒ 这一整个面**从来没被机器看过**（P161 只把 GPU 工具页 token 化了，LLM 四个工具页漏了）。
//
// 修法沿用 P158 的既有模式：**价格不再手写** —— 正文里写 `{{live*}}` token，
// 构建期从 `src/data/ai-pricing.json` 解析 ⇒ bot 每周同步价格 ⇒ 正文自动跟随
// ⇒ 漂移结构上不可能（不是「把数字改对」）。
//
// ⚠️⚠️ **期望值一律不许写死**（本文件最重要的一条纪律）
//   定价数据集**每周**被 bot 刷新 ⇒ 守卫里写死一个价格（哪怕是今天正确的那个）
//   ⇒ 下一次**合法**刷新就会把 CI 弄红 ⇒ bot PR 卡死 ⇒ **定价数据停更**
//   —— 这正是 2026-11-09 → 12-21 那次「定价数据停更 42 天」的事故形态。
//   ⇒ 本守卫的期望值**全部从数据集 / 策展集现值派生**（直接读 JSON 与策展文件，
//   **不调被测模块 `live-price.ts` 的导出函数** —— 否则判据与实现同源，
//   实现坏了测试照样绿）。
//
// ⚠️ 本守卫只管**讲数据集价格**的工具正文：其余工具正文里的 `$50,000`、`$8,000` 之类
//   是**用户自己的业务数字**（ACV 档位 / 招聘成本），不是数据集价格 ⇒ 不在管辖范围。
//
// Build dependency: none (source-only).

import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import PRICING from '../src/data/ai-pricing.json';
import { POPULAR_MODEL_KEYS, COMPARISON_FLAGSHIP_KEYS } from '../src/data/ai-pricing-popular';
import { resolveLiveTokens } from '../src/lib/live-price.ts';

const DATASET = PRICING as any;

const root = resolve(import.meta.dirname, '..');

/** 受管文件：讲**数据集价格**的工具正文（en + zh 成对） */
const MANAGED = [
  'src/content/tools/solopreneur-ai-api-cost-comparison.md',
  'src/content/tools/solopreneur-ai-api-cost-comparison.zh.md',
  'src/content/tools/solopreneur-deepseek-api-cost-calculator.md',
  'src/content/tools/solopreneur-deepseek-api-cost-calculator.zh.md',
  'src/content/tools/solopreneur-gemini-api-cost-calculator.md',
  'src/content/tools/solopreneur-gemini-api-cost-calculator.zh.md',
  // —— P168 批次 7：批次 5 登记的欠账（5 个工具 / 10 个文件）——
  'src/content/tools/solopreneur-claude-api-cost-calculator.md',
  'src/content/tools/solopreneur-claude-api-cost-calculator.zh.md',
  'src/content/tools/solopreneur-openai-token-calculator.md',
  'src/content/tools/solopreneur-openai-token-calculator.zh.md',
  'src/content/tools/solopreneur-gpu-cloud-cost-calculator.md',
  'src/content/tools/solopreneur-gpu-cloud-cost-calculator.zh.md',
  'src/content/tools/solopreneur-ai-image-cost-calculator.md',
  'src/content/tools/solopreneur-ai-image-cost-calculator.zh.md',
  'src/content/tools/solopreneur-ai-training-cost-estimator.md',
  'src/content/tools/solopreneur-ai-training-cost-estimator.zh.md',
];

/** en / zh 成对 */
const PAIRS: Array<[string, string]> = [
  [
    'src/content/tools/solopreneur-ai-api-cost-comparison.md',
    'src/content/tools/solopreneur-ai-api-cost-comparison.zh.md',
  ],
  [
    'src/content/tools/solopreneur-deepseek-api-cost-calculator.md',
    'src/content/tools/solopreneur-deepseek-api-cost-calculator.zh.md',
  ],
  [
    'src/content/tools/solopreneur-gemini-api-cost-calculator.md',
    'src/content/tools/solopreneur-gemini-api-cost-calculator.zh.md',
  ],
  [
    'src/content/tools/solopreneur-claude-api-cost-calculator.md',
    'src/content/tools/solopreneur-claude-api-cost-calculator.zh.md',
  ],
  [
    'src/content/tools/solopreneur-openai-token-calculator.md',
    'src/content/tools/solopreneur-openai-token-calculator.zh.md',
  ],
  [
    'src/content/tools/solopreneur-gpu-cloud-cost-calculator.md',
    'src/content/tools/solopreneur-gpu-cloud-cost-calculator.zh.md',
  ],
  [
    'src/content/tools/solopreneur-ai-image-cost-calculator.md',
    'src/content/tools/solopreneur-ai-image-cost-calculator.zh.md',
  ],
  [
    'src/content/tools/solopreneur-ai-training-cost-estimator.md',
    'src/content/tools/solopreneur-ai-training-cost-estimator.zh.md',
  ],
];

/** `$<数字>` 且**没有** K/M/B 后缀 = 手写的单价；带后缀的是聚合支出，允许（P158 同款判据） */
const PRICE_RE = /\$[ ]?\d+(?:[.,]\d+)?([KMBkmb])?/g;

/**
 * 价格显示格式 —— **独立于被测模块**。
 *
 * ⚠️ 为什么不调 `live-price.ts` 的 `formatPrice`：那会让判据与实现同源
 *    （实现坏了测试照样绿）。这里照同样的约定**另写一遍**。
 */
function price(value: number): string {
  let s = value.toFixed(4).replace(/0+$/, '');
  if (!s.includes('.')) {
    s = `${s}.00`;
  } else {
    const [int, frac] = s.split('.');
    s = `${int}.${frac.padEnd(2, '0')}`;
  }
  return `$${s}`;
}

/**
 * 图片段的价：**3 位小数**（trimmed 变体去掉尾随 0 ⇒ 0.08 → "0.08"、0.12 → "0.12"）。
 *
 * ⚠️ 独立于被测模块 —— 与上面的 price() 同一个理由（判据与实现不同源）。
 */
function imagePrice(value: number): string {
  return `$${value.toFixed(3).replace(/0+$/, '').replace(/\.$/, '')}`;
}

/**
 * 每个受管文件里**必须出现**的型号 —— 它们的输入价与输出价必须出现在解析结果里。
 *
 * 期望值**从数据集现值派生**（下面那条断言），所以这条清单只钉「哪些型号必须被讲到」，
 * 不钉价格 —— 价格变了不用改这里。
 */
const EXPECTED_MODELS: Record<string, Array<[string, string]>> = {
  'src/content/tools/solopreneur-ai-api-cost-comparison.md': [
    ['openai', 'gpt-5-mini'],
    ['anthropic', 'claude-haiku-3'],
    ['google', 'gemini-1.5-flash'],
    ['deepseek', 'deepseek-v4.1-flash-1017'],
  ],
  'src/content/tools/solopreneur-ai-api-cost-comparison.zh.md': [
    ['openai', 'gpt-5-mini'],
    ['anthropic', 'claude-haiku-3'],
    ['google', 'gemini-1.5-flash'],
    ['deepseek', 'deepseek-v4.1-flash-1017'],
  ],
  'src/content/tools/solopreneur-deepseek-api-cost-calculator.md': [
    ['deepseek', 'deepseek-v4-flash'],
    ['deepseek', 'deepseek-v4-pro'],
    ['deepseek', 'deepseek-v4-pro-promo'],
    ['deepseek', 'deepseek-v4.1-flash-1017'],
    ['deepseek', 'deepseek-r1'],
  ],
  'src/content/tools/solopreneur-deepseek-api-cost-calculator.zh.md': [
    ['deepseek', 'deepseek-v4-flash'],
    ['deepseek', 'deepseek-v4-pro'],
    ['deepseek', 'deepseek-v4-pro-promo'],
    ['deepseek', 'deepseek-v4.1-flash-1017'],
    ['deepseek', 'deepseek-r1'],
  ],
  'src/content/tools/solopreneur-gemini-api-cost-calculator.md': [
    ['google', 'gemini-3.5-flash'],
    ['google', 'gemini-3.1-pro'],
    ['google', 'gemini-3-flash'],
  ],
  'src/content/tools/solopreneur-gemini-api-cost-calculator.zh.md': [
    ['google', 'gemini-3.5-flash'],
    ['google', 'gemini-3.1-pro'],
    ['google', 'gemini-3-flash'],
  ],
  // —— P168 批次 7 ——
  'src/content/tools/solopreneur-claude-api-cost-calculator.md': [
    // 正文点名的型号是 Claude Sonnet 4.6（4.5 不在策展集里，且它没有批价 ⇒ liveBatchIn 会抛错）
    ['anthropic', 'claude-sonnet-4-6'],
  ],
  'src/content/tools/solopreneur-claude-api-cost-calculator.zh.md': [
    ['anthropic', 'claude-sonnet-4-6'],
  ],
  'src/content/tools/solopreneur-openai-token-calculator.md': [
    ['openai', 'gpt-5'],
    ['openai', 'gpt-5-mini'],
  ],
  'src/content/tools/solopreneur-openai-token-calculator.zh.md': [
    ['openai', 'gpt-5'],
    ['openai', 'gpt-5-mini'],
  ],
};

/**
 * 每个文件里**必须用**的派生 token —— 钉住「型号数量声明也是派生的」。
 *
 * ⚠️ 为什么数量也要管：数量声明同样会漂 —— 实测（2026-12-22）Gemini 正文写
 *    「6 个型号」而交互集实际 8 个、「缓存支持 3 个型号」而实际 5 个；
 *    对比页写「15 个型号」而工具实际只比 4 个（每家一个旗舰）。
 */
const REQUIRED_TOKENS: Record<string, string[]> = {
  'src/content/tools/solopreneur-ai-api-cost-comparison.md': ['{{liveFlagshipModelCount}}'],
  'src/content/tools/solopreneur-ai-api-cost-comparison.zh.md': ['{{liveFlagshipModelCount}}'],
  'src/content/tools/solopreneur-deepseek-api-cost-calculator.md': ['{{livePopularModelCount:deepseek}}'],
  'src/content/tools/solopreneur-deepseek-api-cost-calculator.zh.md': ['{{livePopularModelCount:deepseek}}'],
  'src/content/tools/solopreneur-gemini-api-cost-calculator.md': [
    '{{livePopularModelCount:google}}',
    '{{liveCacheModelCount:google}}',
  ],
  'src/content/tools/solopreneur-gemini-api-cost-calculator.zh.md': [
    '{{livePopularModelCount:google}}',
    '{{liveCacheModelCount:google}}',
  ],
  // —— P168 批次 7：这两个数量声明实测就是错的（claude 写 7 个、实际 13；openai 写 14 个、实际 18）
  'src/content/tools/solopreneur-claude-api-cost-calculator.md': ['{{livePopularModelCount:anthropic}}'],
  'src/content/tools/solopreneur-claude-api-cost-calculator.zh.md': ['{{livePopularModelCount:anthropic}}'],
  'src/content/tools/solopreneur-openai-token-calculator.md': ['{{livePopularModelCount:openai}}'],
  'src/content/tools/solopreneur-openai-token-calculator.zh.md': ['{{livePopularModelCount:openai}}'],
};

/**
 * gpu / 图片 / 训练三个工具的价**不在 LLM 段** ⇒ EXPECTED_MODELS 那套判据套不上
 * ⇒ 各自一段判据（期望值照样**从数据集现值派生**，不写死）。
 */
const SEGMENT_PRICES_EN: Record<string, Array<[string, string]>> = {
  'src/content/tools/solopreneur-gpu-cloud-cost-calculator.md': [
    ['{{liveGpuStoragePerGB}}', price(Number(DATASET.gpu.storagePerGB))],
    ['{{liveGpuEgressPerGB}}', price(Number(DATASET.gpu.egressPerGB))],
  ],
  'src/content/tools/solopreneur-ai-image-cost-calculator.md': [
    ['{{liveImagePerImageTrim:dalle-4}}', imagePrice(Number(DATASET.image.providers['dalle-4'].perImage))],
    ['{{liveImagePerImageTrim:dalle-3}}', imagePrice(Number(DATASET.image.providers['dalle-3'].perImage))],
    ['{{liveImagePerImageTrim:stable-diffusion-4}}', imagePrice(Number(DATASET.image.providers['stable-diffusion-4'].perImage))],
    ['{{liveImagePerImageTrim:ideogram-3}}', imagePrice(Number(DATASET.image.providers['ideogram-3'].perImage))],
    ['{{liveImagePerImageTrim:flux-pro}}', imagePrice(Number(DATASET.image.providers['flux-pro'].perImage))],
  ],
  'src/content/tools/solopreneur-ai-training-cost-estimator.md': [
    ['{{liveTrainingGpuRate:H200-141GB}}', price(Number(DATASET.training.gpuTypes['H200-141GB'].hourlyRate))],
    ['{{liveTrainingGpuRate:H100-80GB}}', price(Number(DATASET.training.gpuTypes['H100-80GB'].hourlyRate))],
    ['{{liveTrainingGpuRate:A100-80GB}}', price(Number(DATASET.training.gpuTypes['A100-80GB'].hourlyRate))],
    ['{{liveTrainingGpuRate:L40S-48GB}}', price(Number(DATASET.training.gpuTypes['L40S-48GB'].hourlyRate))],
    ['{{liveTrainingGpuRate:RTX-6000}}', price(Number(DATASET.training.gpuTypes['RTX-6000'].hourlyRate))],
    ['{{liveTrainingStorage}}', price(Number(DATASET.gpu.storagePerGB))],
    ['{{liveTrainingDataProcess}}', price(Number(DATASET.training.dataProcessPerGB))],
  ],
};
/** zh 与 en 是同一套期望（值一样，只是文件不同） */
const SEGMENT_PRICES: Record<string, Array<[string, string]>> = Object.fromEntries(
  Object.entries(SEGMENT_PRICES_EN).flatMap(([rel, cases]) => [
    [rel, cases],
    [rel.replace(/\.md$/, '.zh.md'), cases],
  ]),
);

/**
 * 走读场景 token —— **payload 钉死**（评审 I-1）。
 *
 * ⚠️ 为什么 payload 可以钉死（价格却绝不能钉）：payload 是**编辑决策**
 *   （走读讲的是「每次 1,000 输入 + 500 输出」「每天 500 次 × 30 天」这种用量场景），
 *   不是数据集价格 ⇒ 数据集刷新**不该**动它 ⇒ 钉住 payload = 钉住「走读讲的是哪个场景」，
 *   而渲染出来的**值**仍然走派生 ⇒ 价格漂移照样被抓住。
 *
 * ⚠️ 为什么必须钉（评审实测出来的洞，不是假想）：把
 *   `{{liveMonthlyAt:anthropic/claude-sonnet-4-6|15000}}` 改成 `|500`，
 *   渲染出的月成本会随之变小 —— 而**所有价格断言都还成立**（价格仍是派生值）
 *   ⇒ **场景被偷偷换掉，旧守卫全绿**。
 *
 * ⚠️ 这里钉的是**多重集**（出现次数也算数）而不是集合：对比页的 Gemini / OpenAI
 *   月成本 token 各出现 2 次、GPU 页的 `liveGpuMonthly` 出现 2 次 ⇒ 用集合会漏掉
 *   「少写了一处走读」这种情况。
 */
const SCENARIO_TOKENS_EN: Record<string, string[]> = {
  'src/content/tools/solopreneur-ai-api-cost-comparison.md': [
    '{{liveMonthlyAt:anthropic/claude-haiku-3|3000}}',
    '{{liveMonthlyAt:deepseek/deepseek-v4.1-flash-1017|3000}}',
    '{{liveMonthlyAt:google/gemini-1.5-flash|3000}}',
    '{{liveMonthlyAt:google/gemini-1.5-flash|3000}}',
    '{{liveMonthlyAt:openai/gpt-5-mini|3000}}',
    '{{liveMonthlyAt:openai/gpt-5-mini|3000}}',
  ],
  'src/content/tools/solopreneur-deepseek-api-cost-calculator.md': [
    '{{liveCostIn:deepseek/deepseek-v4-flash|1000}}',
    '{{liveCostIn:deepseek/deepseek-v4-flash|400}}',
    '{{liveCostIn:deepseek/deepseek-v4-flash|600}}',
    '{{liveCostOut:deepseek/deepseek-v4-flash|500}}',
    '{{liveMonthlyAt:deepseek/deepseek-v4-flash|15000}}',
    '{{liveMonthlyAt:openai/gpt-5-mini|15000}}',
  ],
  'src/content/tools/solopreneur-gemini-api-cost-calculator.md': [
    '{{liveCostIn:google/gemini-3-flash|1000}}',
    '{{liveCostIn:google/gemini-3-flash|200}}',
    '{{liveCostIn:google/gemini-3-flash|800}}',
    '{{liveCostOut:google/gemini-3-flash|500}}',
    '{{liveMonthlyAt:google/gemini-3-flash|30000}}',
  ],
  'src/content/tools/solopreneur-claude-api-cost-calculator.md': [
    '{{liveCostIn:anthropic/claude-sonnet-4-6|1000}}',
    '{{liveCostIn:anthropic/claude-sonnet-4-6|400}}',
    '{{liveCostIn:anthropic/claude-sonnet-4-6|600}}',
    '{{liveCostOut:anthropic/claude-sonnet-4-6|500}}',
    '{{liveMonthlyAt:anthropic/claude-sonnet-4-6|15000}}',
  ],
  'src/content/tools/solopreneur-openai-token-calculator.md': [
    '{{liveCostIn:openai/gpt-5|1000}}',
    '{{liveCostOut:openai/gpt-5|500}}',
    '{{liveMonthlyAt:openai/gpt-5-mini|3000}}',
    '{{liveMonthlyAt:openai/gpt-5|3000}}',
  ],
  'src/content/tools/solopreneur-gpu-cloud-cost-calculator.md': [
    '{{liveGpuMonthly:lambdalabs|A100|reserved|4|24}}',
    '{{liveGpuMonthly:lambdalabs|A100|reserved|4|24}}',
  ],
  'src/content/tools/solopreneur-ai-image-cost-calculator.md': [
    '{{liveImageMonthly:dalle-3|1000}}',
    '{{liveImageMonthly:dalle-4|1000}}',
    '{{liveImageMonthly:ideogram-3|1000}}',
    '{{liveImageMonthly:stable-diffusion-4|1000}}',
  ],
  'src/content/tools/solopreneur-ai-training-cost-estimator.md': [
    '{{liveTrainingGpuCost:H100-80GB|8.4|2}}',
  ],
};
/** zh 与 en 是同一套场景（en/zh 的走读必须讲同一个用量场景） */
const SCENARIO_TOKENS: Record<string, string[]> = Object.fromEntries(
  Object.entries(SCENARIO_TOKENS_EN).flatMap(([rel, list]) => [
    [rel, list],
    [rel.replace(/\.md$/, '.zh.md'), list],
  ]),
);

/** 带场景 payload 的 token 形态（payload = 型号 + 用量参数） */
const SCENARIO_TOKEN_RE =
  /\{\{live(?:TrainingGpuCost|ImageMonthly|MonthlyAt|CostIn|CostOut|GpuMonthlyBlend|GpuMonthly):[^}]*\}\}/g;

/**
 * 分段的「范围声明」判据（供应商家数 / GPU 型号数）—— 期望值**全部从数据集现值派生**。
 *
 * ⚠️ 为什么不能只钉一个数字：正文写「7 家供应商」而数据集里只有 6 家 ⇒ 页面在**声称**
 *   一个比事实大的范围（这正是 Claude「7 个模型」实为 13 的同款形态）。
 *   ⇒ 两条判据一起上：① 手写的数量声明 == 数据集现值 ② 正文引用到的 key 集合 ==
 *   数据集里的 key 集合 ⇒ **「声称覆盖 N 个」必须等于「真的覆盖 N 个」**。
 */
const SEGMENT_SCOPE: Array<{
  rel: string;
  /** 手写的数量声明（捕获组 = 那个数字） */
  claim: RegExp;
  /** 正文里逐个引用到的 key（live token 的 payload） */
  keyRe: RegExp;
  /** 该分段在数据集里的 key 集合 */
  datasetKeys: string[];
}> = [
  {
    rel: 'src/content/tools/solopreneur-ai-image-cost-calculator.md',
    claim: /across (\d+)\s+providers/,
    keyRe: /\{\{liveImage[A-Za-z]*:([^}|]+)/g,
    datasetKeys: Object.keys(DATASET.image.providers),
  },
  {
    rel: 'src/content/tools/solopreneur-ai-image-cost-calculator.zh.md',
    claim: /对比 (\d+) 家供应商/,
    keyRe: /\{\{liveImage[A-Za-z]*:([^}|]+)/g,
    datasetKeys: Object.keys(DATASET.image.providers),
  },
  {
    rel: 'src/content/tools/solopreneur-ai-training-cost-estimator.md',
    claim: /and (\d+) GPU types/,
    keyRe: /\{\{liveTraining[A-Za-z]*:([^}|]+)/g,
    datasetKeys: Object.keys(DATASET.training.gpuTypes),
  },
  {
    rel: 'src/content/tools/solopreneur-ai-training-cost-estimator.zh.md',
    claim: /和 (\d+) 种 GPU/,
    keyRe: /\{\{liveTraining[A-Za-z]*:([^}|]+)/g,
    datasetKeys: Object.keys(DATASET.training.gpuTypes),
  },
];

function readSrc(rel: string): string {
  return readFileSync(resolve(root, rel), 'utf8');
}

/**
 * 手写的「型号数量声明」形态：**数字 + 计数词**。
 *
 * ⚠️ 为什么需要这一条（实测出来的洞，不是假想）：
 *   「REQUIRED_TOKENS 里有这个 token」只断言**存在性** ⇒ 同一个 token 在一个文件里
 *   出现两次时，把**其中一处**换成手写数字仍能过。
 *   变异实测：把 Gemini 正文的 `{{livePopularModelCount:google}}` 换成 "8" ⇒
 *   旧守卫 **7/7 全绿**（洞是真的）⇒ 本条按**形态**判定，不按字符串。
 *
 * ⚠️ 判据必须限定到「计数词」：中文里「50 个 prompt 的评估」是**编辑建议**、
 *    不是型号数量 ⇒ 不能一刀切禁掉一切「数字 + 个」。
 */
const COUNT_PHRASE_RE: Record<string, RegExp> = {
  // en: "8 models" / "4 flagship AI models" / "8 Google Gemini models"
  //   （数字与计数词之间最多夹 3 个词 —— 「8 Google Gemini models」这种形态也必须抓住）
  en: /\b\d+\s+(?:[A-Za-z]+\s+){0,3}models\b/g,
  // zh: "8 个模型" / "8 个旗舰 AI 模型" / "8 个 Google Gemini 模型"
  // ⚠️ 否定前瞻：放行「N 个模型**规模**」—— 那是**编辑假设**（7B/13B/70B/180B/405B
  //   五个规模），不是「目录里有多少个型号」⇒ 两者不是同一个事实，不能一刀切禁掉。
  zh: /\d+\s*个(?:\s*[A-Za-z\u4e00-\u9fff]+){0,2}\s*模型(?!\s*规模)/g,
};

test('工具正文（AI 价格）不许再出现手写单价', () => {
  const offenders: string[] = [];
  for (const rel of MANAGED) {
    const src = readSrc(rel);
    for (const m of src.matchAll(PRICE_RE)) {
      if (m[1]) continue; // 带 K/M/B → 聚合支出，不是单价
      offenders.push(`${rel}: ${m[0]}`);
    }
  }
  assert.deepEqual(
    offenders,
    [],
    '工具正文里还有手写的模型单价。价格必须走 {{live*}} token（由 src/data/ai-pricing.json 派生），\n' +
      '否则每次定价刷新都会留下一批过期的「正确-looking」错误数字。Offenders:\n' +
      offenders.join('\n'),
  );
});

/**
 * 每个受管文件里**至少**要有多少个 live token（防「把正文删空也能通过上一条」）。
 *
 * ⚠️ 逐文件给下限，不用统一的 15 —— 批次 7 新增的 5 个工具里，claude / openai 的正文
 *   本来就短（只有走读里有价）⇒ 统一下限会逼着写无意义的 token。
 *   下限按「设计里的 token 数 − 缓冲」定；改了正文设计就要一起改这里。
 */
const MIN_TOKENS: Record<string, number> = {
  'src/content/tools/solopreneur-claude-api-cost-calculator.md': 8,
  'src/content/tools/solopreneur-claude-api-cost-calculator.zh.md': 8,
  'src/content/tools/solopreneur-openai-token-calculator.md': 8,
  'src/content/tools/solopreneur-openai-token-calculator.zh.md': 8,
  'src/content/tools/solopreneur-ai-image-cost-calculator.md': 16,
  'src/content/tools/solopreneur-ai-image-cost-calculator.zh.md': 16,
  'src/content/tools/solopreneur-ai-training-cost-estimator.md': 12,
  'src/content/tools/solopreneur-ai-training-cost-estimator.zh.md': 12,
};

test('工具正文（AI 价格）确实用了派生 token（反向检查：把正文删空也不能通过上一条）', () => {
  for (const rel of MANAGED) {
    const n = (readSrc(rel).match(/\{\{live/g) || []).length;
    const min = MIN_TOKENS[rel] ?? 15;
    assert.ok(n >= min, `${rel}: 只带 ${n} 个 live token（期望 ≥ ${min}）—— 手写单价可能只是换了个写法`);
  }
});

test('gpu / 图片 / 训练三个工具的价 = 各自分段的现值（不在 LLM 段 ⇒ 单独判据）', () => {
  for (const [rel, cases] of Object.entries(SEGMENT_PRICES)) {
    const src = readSrc(rel);
    for (const [token, expected] of cases) {
      assert.ok(src.includes(token), `${rel}: 缺 ${token} —— 这个价必须走派生 token`);
      const resolved = resolveLiveTokens(src);
      assert.ok(
        resolved.includes(expected),
        `${rel}: ${token} 的现值 "${expected}" 没出现在解析结果里（正文可能写死了旧价）`,
      );
    }
  }
});

test('工具正文里的每个 live token 都能解析（未知型号必须报错而不是留在正文里）', () => {
  for (const rel of MANAGED) {
    const src = readSrc(rel);
    let resolved = '';
    assert.doesNotThrow(() => { resolved = resolveLiveTokens(src); }, `${rel}: live token 解析抛错（多半是型号 key 不在数据集里）`);
    const left = [...resolved.matchAll(/\{\{live[^}]*\}\}/g)].map((m) => m[0]);
    assert.deepEqual(left, [], `${rel}: 有 token 没被解析：${left.join(', ')}`);
  }
});

test('工具正文解析后的价格 = 数据集现值（期望值从数据集派生，不写死）', () => {
  for (const [rel, models] of Object.entries(EXPECTED_MODELS)) {
    const resolved = resolveLiveTokens(readSrc(rel));
    for (const [provider, key] of models) {
      const model = (PRICING as any).llm?.[provider]?.models?.[key];
      assert.ok(model, `数据集里没有 ${provider}/${key} —— 期望清单要跟着数据集一起改`);
      const inPrice = price(Number(model.input));
      const outPrice = price(Number(model.output));
      assert.ok(
        resolved.includes(inPrice),
        `${rel}: ${provider}/${key} 的输入价 ${inPrice} 没出现在解析结果里（正文可能写死了旧价）`,
      );
      assert.ok(
        resolved.includes(outPrice),
        `${rel}: ${provider}/${key} 的输出价 ${outPrice} 没出现在解析结果里（正文可能写死了旧价）`,
      );
    }
  }
});

test('型号数量声明走派生 token（不许手写「6 个型号」这种数字）', () => {
  for (const [rel, tokens] of Object.entries(REQUIRED_TOKENS)) {
    const src = readSrc(rel);
    for (const token of tokens) {
      assert.ok(src.includes(token), `${rel}: 缺 ${token} —— 型号数量必须是派生的`);
    }
  }
});

test('工具正文不许出现手写的「型号数量声明」（数字 + 计数词）', () => {
  const offenders: string[] = [];
  for (const rel of MANAGED) {
    const lang = rel.endsWith('.zh.md') ? 'zh' : 'en';
    for (const m of readSrc(rel).matchAll(COUNT_PHRASE_RE[lang])) {
      offenders.push(`${rel}: ${m[0]}`);
    }
  }
  assert.deepEqual(
    offenders,
    [],
    '工具正文里出现了手写的型号数量声明。数量必须走派生 token（livePopularModelCount / ' +
      'liveFlagshipModelCount / liveCacheModelCount）—— 一个手写的「8 个型号」会与旁边的 ' +
      '派生数字自相矛盾，而数据集随时会变。Offenders:\n' +
      offenders.join('\n'),
  );
});

test('数量 token = 策展集 / 数据集的现值（期望值独立算，不调被测模块）', () => {
  const googleModels = (PRICING as any).llm.google.models as Record<string, {
    supportsCache?: boolean;
    batchInput?: number;
    batchOutput?: number;
  }>;
  const cacheCount = POPULAR_MODEL_KEYS['google']!.filter((k) => googleModels[k]?.supportsCache === true).length;
  const batchCount = POPULAR_MODEL_KEYS['google']!.filter(
    (k) => (googleModels[k]?.batchInput ?? 0) > 0 && (googleModels[k]?.batchOutput ?? 0) > 0,
  ).length;
  const cases: Array<[string, string]> = [
    ['{{livePopularModelCount:google}}', String(POPULAR_MODEL_KEYS['google']!.length)],
    ['{{livePopularModelCount:deepseek}}', String(POPULAR_MODEL_KEYS['deepseek']!.length)],
    // —— P168 批次 7：正文原写「7 个 Claude 模型」「14 个 OpenAI 模型」⇒ 实测 13 / 18
    ['{{livePopularModelCount:anthropic}}', String(POPULAR_MODEL_KEYS['anthropic']!.length)],
    ['{{livePopularModelCount:openai}}', String(POPULAR_MODEL_KEYS['openai']!.length)],
    ['{{liveFlagshipModelCount}}', String(Object.keys(COMPARISON_FLAGSHIP_KEYS).length)],
    ['{{liveCacheModelCount:google}}', String(cacheCount)],
    ['{{liveBatchModelCount:google}}', String(batchCount)],
  ];
  for (const [token, expected] of cases) {
    assert.equal(resolveLiveTokens(token), expected, `token ${token} 应解析为 "${expected}"`);
  }
});

test('工具正文的 en / zh 用的是同一套 token 种类（改了一边没改另一边会被抓住）', () => {
  const kindsOf = (rel: string): Set<string> =>
    new Set([...readSrc(rel).matchAll(/\{\{(live[A-Za-z]*)/g)].map((m) => m[1]!));
  for (const [en, zh] of PAIRS) {
    const enKinds = kindsOf(en);
    const zhKinds = kindsOf(zh);
    const onlyEn = [...enKinds].filter((k) => !zhKinds.has(k));
    const onlyZh = [...zhKinds].filter((k) => !enKinds.has(k));
    assert.deepEqual(
      { onlyEn, onlyZh },
      { onlyEn: [], onlyZh: [] },
      `${en} 与 ${zh} 必须用同一套 token 种类 —— 一边改了另一边没改会被抓住`,
    );
  }
});

test('走读场景 token 的 payload 钉死（场景被偷换必须报红）', () => {
  for (const [rel, expected] of Object.entries(SCENARIO_TOKENS)) {
    const found = [...readSrc(rel).matchAll(SCENARIO_TOKEN_RE)].map((m) => m[0]).sort();
    assert.deepEqual(
      found,
      [...expected].sort(),
      `${rel}: 走读场景 token 与钉死清单不一致 —— 场景（用量参数）是编辑决策，改它必须
      同时改这份清单，否则「月成本」会静默变成另一个用量场景下的数字。
实际：${found.join(' ')}
期望：${expected.join(' ')}`,
    );
  }
});

test('供应商 / GPU 型号的「范围声明」== 数据集现值（数量与枚举都要对得上）', () => {
  for (const { rel, claim, keyRe, datasetKeys } of SEGMENT_SCOPE) {
    const src = readSrc(rel);
    const m = src.match(claim);
    assert.ok(m, `${rel}: 找不到数量声明（${claim}）—— 范围声明必须留着，守卫才守得住`);
    assert.equal(
      Number(m[1]),
      datasetKeys.length,
      `${rel}: 数量声明写的是 ${m[1]}，数据集里是 ${datasetKeys.length} 个 —— 声称的范围必须等于事实`,
    );
    const referenced = [...new Set([...src.matchAll(keyRe)].map((x) => x[1]!))].sort();
    assert.deepEqual(
      referenced,
      [...datasetKeys].sort(),
      `${rel}: 正文引用到的 key 与数据集对不上 —— 「覆盖 N 个」必须等于「真的覆盖 N 个」`,
    );
  }
});
