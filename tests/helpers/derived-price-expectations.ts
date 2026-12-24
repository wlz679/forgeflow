// P168 批次 6 —— 价格期望值的**独立派生器**（测试专用）。
//
// 为什么要有它
// ------------
// 旧守卫（P158 主题页 / P160 引擎 FAQ / P163 图片训练）把期望值**写死**成字面量
// （如 '$5.00 / $25.00'）⇒ 定价数据集**每周**被 bot 刷新 ⇒ 只要刷新碰到其中任一价，
// CI 就变红 ⇒ bot 的 PR 合不进去 ⇒ **定价数据停更**
// —— 这正是 2026-11-09 → 12-21 停更 42 天的事故形态（那次是 G9 基线，
//    这次是「写死的期望值」；形态相同：合法变更被判成缺陷）。
//
// ⇒ 修法：**期望值从数据集现值派生**，而不是写死。
//
// ⚠️⚠️ **为什么不 import src/lib/live-price.ts**
//   判据与实现同源 ⇒ 实现坏了测试照样绿 ⇒ 等于没守。
//   ⇒ 这里**独立复刻**一遍格式化与每个 token 的算式，直接读
//      `src/data/ai-pricing.json` / `ai-pricing-popular.json`。
//      代价是两处要同步改；收益是实现算错时这里算对 ⇒ 测试照样红。
//
// ⚠️ 场景常量（SCENARIO）也在下面**独立写死**一份：它是**编辑假设**（每月 1 亿次
//   请求、1000 输入 / 500 输出 token），不是数据集事实 ⇒ 改了它要同时改这里
//   （那时是**故意**红：场景变了，期望值也该跟着变）。
//
// Build dependency: none (source-only).

import PRICING from '../../src/data/ai-pricing.json';

const DATA = PRICING as any;

/** 编辑场景常量（与 src/lib/live-price.ts 的 SCENARIO 同值 —— 独立写死，不 import） */
const SCENARIO = {
  requestsPerMonth: 100_000_000,
  inputTokensPerRequest: 1_000,
  outputTokensPerRequest: 500,
} as const;

// ─────────────────────────────────────────────────────────────
// 格式化（**独立复刻** live-price.ts 的同名函数，约定必须一致）
// ─────────────────────────────────────────────────────────────

/** 单价：最多 4 位小数、至少 2 位（0.075 → "0.075"，10 → "10.00"） */
export function fmtPrice(value: number): string {
  let s = value.toFixed(4).replace(/0+$/, '');
  if (!s.includes('.')) return `${s}.00`;
  const [intPart, fracPart] = s.split('.');
  return `${intPart}.${fracPart.padEnd(2, '0')}`;
}

/** 精确金额：最多 6 位小数、至少 2 位（0.00125 → "0.00125"） */
export function fmtExact(value: number): string {
  let s = value.toFixed(6).replace(/0+$/, '');
  if (s.includes('.')) {
    const [intPart, fracPart] = s.split('.');
    s = `${intPart}.${fracPart.padEnd(2, '0')}`;
  } else {
    s = `${s}.00`;
  }
  return s;
}

/** 一组整数的金额（625000 → "625,000"） */
export function fmtMoney(value: number): string {
  return Math.round(value).toLocaleString('en-US');
}

/** 带千分位、2 位小数的金额（1.35 → "1.35"，12000 → "12,000.00"） */
export function fmtMoneyExact(value: number): string {
  const fixed = Math.abs(value).toFixed(2);
  const [intPart, fracPart] = fixed.split('.');
  const grouped = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const sign = value < 0 ? '-' : '';
  return `${sign}${grouped}.${fracPart}`;
}

/** 百分数（整数、四舍五入） */
export function fmtPercent(value: number): string {
  return String(Math.round(value));
}

/** 一组数字的区间（小的在前；只有一个值时不给横杠） */
export function fmtBand(values: number[], fmt: (v: number) => string): string {
  if (values.length === 0) throw new Error('band needs at least one value');
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  return lo === hi ? fmt(lo) : `${fmt(lo)}-${fmt(hi)}`;
}

// ─────────────────────────────────────────────────────────────
// 数据访问
// ─────────────────────────────────────────────────────────────

interface LlmModel {
  name?: string;
  input: number;
  output: number;
  batchInput?: number;
  batchOutput?: number;
}

function modelOf(ref: string): LlmModel {
  const [provider, key] = ref.split('/');
  const m = DATA.llm?.[provider]?.models?.[key];
  if (!m) throw new Error(`模型 ${ref} 不在 src/data/ai-pricing.json 里`);
  return m as LlmModel;
}

/** 该模型有没有批处理档（判据与 live-price.ts 的 lookup() 一致：输入 / 输出批价都 > 0） */
function batchOf(m: LlmModel): { in: number; out: number } {
  const bi = m.batchInput === undefined ? null : Number(m.batchInput);
  const bo = m.batchOutput === undefined ? null : Number(m.batchOutput);
  if (bi === null || bo === null || bi <= 0 || bo <= 0) {
    throw new Error(`模型没有批处理档（batchInput / batchOutput 缺失或为 0）`);
  }
  return { in: bi, out: bo };
}

/** 混合负载（1000 输入 + 500 输出）的单次请求成本 */
function mixedCost(m: LlmModel): number {
  return (SCENARIO.inputTokensPerRequest * m.input + SCENARIO.outputTokensPerRequest * m.output) / 1e6;
}

const refs = (payload: string): string[] => payload.split('|');

// ─────────────────────────────────────────────────────────────
// 派生入口
// ─────────────────────────────────────────────────────────────

/**
 * 给定一个 token（`{{kind:payload}}`），算出它**应该**解析成什么。
 *
 * 抛错 = 拼写错了 / 载荷格式不对 ⇒ 必须立刻响，不能静默给一个别的数。
 */
export function derivedExpected(token: string): string {
  const m = /^\{\{([A-Za-z]+)(?::([^{}]+))?\}\}$/.exec(token.trim());
  if (!m) throw new Error(`不是合法的 token：${token}`);
  const kind = m[1]!;
  const payload = m[2] ?? '';
  const parts = refs(payload);

  // —— LLM 价格类 ——
  switch (kind) {
    case 'live': {
      const mm = modelOf(parts[0]!);
      return `$${fmtPrice(mm.input)} / $${fmtPrice(mm.output)}`;
    }
    case 'liveIn': {
      const mm = modelOf(parts[0]!);
      return `$${fmtPrice(mm.input)}`;
    }
    case 'liveOut': {
      const mm = modelOf(parts[0]!);
      return `$${fmtPrice(mm.output)}`;
    }
    case 'liveName': {
      const mm = modelOf(parts[0]!);
      return String(mm.name ?? parts[0]);
    }
    case 'liveMonthly': {
      const mm = modelOf(parts[0]!);
      const inM = (SCENARIO.requestsPerMonth * SCENARIO.inputTokensPerRequest) / 1e6;
      const outM = (SCENARIO.requestsPerMonth * SCENARIO.outputTokensPerRequest) / 1e6;
      return `$${fmtMoney(inM * mm.input + outM * mm.output)}`;
    }
    case 'liveBatch': {
      const b = batchOf(modelOf(parts[0]!));
      return `$${fmtPrice(b.in)} / $${fmtPrice(b.out)}`;
    }
    case 'liveBatchIn': {
      const b = batchOf(modelOf(parts[0]!));
      return `$${fmtPrice(b.in)}`;
    }
    case 'liveBatchOut': {
      const b = batchOf(modelOf(parts[0]!));
      return `$${fmtPrice(b.out)}`;
    }
    case 'liveRatioIn':
    case 'liveRatioOut': {
      const a = modelOf(parts[0]!);
      const b = modelOf(parts[1]!);
      const pa = kind === 'liveRatioIn' ? a.input : a.output;
      const pb = kind === 'liveRatioIn' ? b.input : b.output;
      return String(Math.round(pb / pa));
    }
    case 'liveBandIn':
    case 'liveBandOut': {
      const models = parts.map((p) => modelOf(p));
      const pick = kind === 'liveBandIn' ? (x: LlmModel) => x.input : (x: LlmModel) => x.output;
      const values = models.map(pick);
      const lo = Math.min(...values);
      const hi = Math.max(...values);
      return `$${fmtPrice(lo)}-$${fmtPrice(hi)}`;
    }
    case 'liveRatioBandIn':
    case 'liveRatioBandOut': {
      const a = modelOf(parts[0]!);
      const pick = kind === 'liveRatioBandIn' ? (x: LlmModel) => x.input : (x: LlmModel) => x.output;
      const ratios = parts.slice(1).map((p) => Math.round(pick(modelOf(p)) / pick(a)));
      const lo = Math.min(...ratios);
      const hi = Math.max(...ratios);
      return lo === hi ? String(lo) : `${lo}-${hi}`;
    }
    case 'liveShareIn':
    case 'liveShareOut':
    case 'liveShareMix': {
      const a = modelOf(parts[0]!);
      const b = modelOf(parts[1]!);
      const priceOf = (x: LlmModel): number =>
        kind === 'liveShareIn' ? x.input : kind === 'liveShareOut' ? x.output : mixedCost(x);
      return `${Math.round((priceOf(a) / priceOf(b)) * 100)}%`;
    }
    case 'liveCostIn': {
      const mm = modelOf(parts[0]!);
      return `$${fmtExact((Number(parts[1]) * mm.input) / 1e6)}`;
    }
    case 'liveCostOut': {
      const mm = modelOf(parts[0]!);
      return `$${fmtExact((Number(parts[1]) * mm.output) / 1e6)}`;
    }
    case 'liveCostMix': {
      const mm = modelOf(parts[0]!);
      return `$${fmtExact((Number(parts[1]) * mm.input + Number(parts[2]) * mm.output) / 1e6)}`;
    }
    case 'liveScaledIn': {
      const mm = modelOf(parts[0]!);
      return `$${fmtExact(Number(parts[1]) * mm.input)}`;
    }
    case 'liveScaledOut': {
      const mm = modelOf(parts[0]!);
      return `$${fmtExact(Number(parts[1]) * mm.output)}`;
    }
    case 'liveMonthlyAt': {
      const mm = modelOf(parts[0]!);
      return `$${fmtMoneyExact(Number(parts[1]) * mixedCost(mm))}`;
    }
    case 'liveDate': {
      const d = DATA.lastUpdated;
      if (d === undefined) throw new Error('数据集里没有 lastUpdated');
      return String(d);
    }
  }

  // —— 图片段 ——
  const image = DATA.image ?? {};
  const imageProviders = image.providers ?? {};
  const subTiers = image.subTiers ?? {};
  const advMult = image.advancedMult ?? {};
  switch (kind) {
    case 'liveImagePerImage': {
      const p = imageProviders[parts[0]!];
      if (!p) throw new Error(`图片供应商 ${parts[0]} 不在数据集里`);
      return `$${Number(p.perImage).toFixed(3)}`;
    }
    case 'liveImagePerImageTrim': {
      const p = imageProviders[parts[0]!];
      if (!p) throw new Error(`图片供应商 ${parts[0]} 不在数据集里`);
      return `$${Number(p.perImage).toFixed(3).replace(/0+$/, '').replace(/\.$/, '')}`;
    }
    case 'liveImageSubRange': {
      const p = imageProviders[parts[0]!];
      if (!p || typeof p.subRange !== 'string' || !p.subRange) {
        throw new Error(`图片供应商 ${parts[0]} 没有订阅区间`);
      }
      return String(p.subRange);
    }
    case 'liveImageSubTier': {
      const tiers = subTiers[parts[0]!];
      if (!tiers) throw new Error(`图片供应商 ${parts[0]} 没有订阅档位`);
      const v = tiers[Number(parts[1])];
      if (typeof v !== 'number') throw new Error(`订阅档位下标越界：${parts[0]}|${parts[1]}`);
      return `$${v}`;
    }
    case 'liveImageAdvMult': {
      const v = advMult[parts[0]!];
      if (typeof v !== 'number') throw new Error(`画质档 ${parts[0]} 不在数据集里`);
      return String(v);
    }
    case 'liveImageCheapest': {
      const p = imageProviders[parts[0]!];
      if (!p) throw new Error(`图片供应商 ${parts[0]} 不在数据集里`);
      return String(p.name ?? parts[0]);
    }
    case 'liveImageMonthly': {
      const p = imageProviders[parts[0]!];
      if (!p) throw new Error(`图片供应商 ${parts[0]} 不在数据集里`);
      return `$${fmtPrice(Number(p.perImage) * Number(parts[1]))}`;
    }
  }

  // —— 训练段 ——
  const training = DATA.training ?? {};
  const trainGpuTypes = training.gpuTypes ?? {};
  switch (kind) {
    case 'liveTrainingGpuRate': {
      const g = trainGpuTypes[parts[0]!];
      if (!g) throw new Error(`训练 GPU ${parts[0]} 不在数据集里`);
      return `$${Number(g.hourlyRate).toFixed(2)}`;
    }
    case 'liveTrainingGpuName': {
      const g = trainGpuTypes[parts[0]!];
      if (!g) throw new Error(`训练 GPU ${parts[0]} 不在数据集里`);
      return String(g.name ?? parts[0]);
    }
    case 'liveTrainingStorage': {
      const v = Number(DATA.gpu?.storagePerGB);
      if (!Number.isFinite(v)) throw new Error('gpu.storagePerGB 不在数据集里');
      return `$${v.toFixed(2)}`;
    }
    case 'liveTrainingStorageFor': {
      const v = Number(DATA.gpu?.storagePerGB);
      if (!Number.isFinite(v)) throw new Error('gpu.storagePerGB 不在数据集里');
      return `$${fmtPrice(v * Number(parts[0]))}`;
    }
    case 'liveTrainingGpuCost': {
      const g = trainGpuTypes[parts[0]!];
      if (!g) throw new Error(`训练 GPU ${parts[0]} 不在数据集里`);
      const hours = Number(parts[1]);
      const count = parts.length > 2 ? Number(parts[2]) : 1;
      return `$${fmtPrice(Number(g.hourlyRate) * hours * count)}`;
    }
    case 'liveTrainingFullFtMult': {
      const speedup = Number(training.loraSpeedup);
      if (!Number.isFinite(speedup) || speedup <= 0) throw new Error('training.loraSpeedup 不在数据集里');
      return String(Math.round(1 / speedup));
    }
    case 'liveTrainingDataProcess': {
      const v = Number(training.dataProcessPerGB);
      if (!Number.isFinite(v)) throw new Error('training.dataProcessPerGB 不在数据集里');
      return `$${v.toFixed(2)}`;
    }
    case 'liveTrainingSpotOff':
    case 'liveTrainingReservedOff': {
      const providers = Object.values(DATA.gpu?.providers ?? {}) as Array<{
        spotMult: number;
        reservedMult: number;
      }>;
      const mults = providers.map((p) => (kind === 'liveTrainingSpotOff' ? p.spotMult : p.reservedMult));
      return fmtBand(mults.map((m) => (1 - m) * 100), fmtPercent);
    }
  }

  throw new Error(`未支持的 token kind "${kind}" —— 派生器要跟着实现一起长`);
}

/** 一段文本里所有 live token 的**派生值**（build 守卫用：某页的「当前值」全集） */
export function derivedValuesIn(text: string): string[] {
  const out: string[] = [];
  for (const m of text.matchAll(/\{\{(live[A-Za-z]*)(?::([^{}]+))?\}\}/g)) {
    const kind = m[1]!;
    const payload = m[2];
    // ⚠️ 用拼接而不是模板字符串 —— 模板里的 '{{' / '}}' 极易把 payload 拼到花括号外面。
    out.push(derivedExpected('{{' + kind + (payload === undefined ? '' : ':' + payload) + '}}'));
  }
  return out;
}

/** 文本里的数字序列（'$0.075 / $0.30' → [0.075, 0.3]；'$1,234.00' → [1234]） */
export function numberSequence(s: string): number[] {
  return (s.match(/\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?/g) ?? []).map((t) =>
    Number(t.replace(/,/g, '')),
  );
}

/**
 * 「过期串」是否其实已经是数据集的**现值**（合法刷新把它带回来了）⇒ 不该再判它过期。
 *
 * 判据 = **数字序列从头逐位相同**（不是字符串相同）：
 *   过期串 '$0.80 / $4.00' 与现值 '$0.80 / $4.00' ⇒ [0.8, 4] ⇒ 是现值
 *   过期串 '$3 / $15 per 1M' 与现值 '$3.00 / $15.00 per 1M' ⇒ [3, 15, 1] ⇒ 是现值
 *     （现值允许比过期串多出尾巴数字 —— 散文里的 "per 1M"、型号名里的 "GPT-5" 都在内）
 *   过期串 '40x cheaper' 与现值 '40' ⇒ [40] ⇒ 是现值
 *
 * ⚠️ 只在**同一页的当前值集合**里比 ⇒ 不会因为别处的巧合而放过一条断言。
 * ⚠️ 现值的数字个数必须 **≥** 过期串的 ⇒ 单个价格（'$3.00'）不会被误当成
 *   「$3.00 / $0.30」这种两段式过期串。
 */
export function staleIsCurrent(stale: string, currentValues: string[]): boolean {
  const staleNums = numberSequence(stale);
  if (staleNums.length === 0) return false;
  return currentValues.some((v) => {
    const nums = numberSequence(v);
    if (nums.length < staleNums.length) return false;
    return nums.slice(0, staleNums.length).every((n, i) => n === staleNums[i]);
  });
}
