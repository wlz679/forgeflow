#!/usr/bin/env node
// P163 — 价格主张覆盖面台账。
//
// 这张表回答一个问题：**站内哪些地方在讲价格，各自由谁看着。**
//
// 为什么要有它：P161/P162 两次返工的共同根因是「发现机制缺失」——
// 没有一张表回答「哪些入口在讲价格」，于是每次都要靠「撞见一个修一个」。
// GPU 引擎 FAQ 在 P162 之前长期不在任何价格守卫内，就是这张表缺失的直接后果。
//
// 契约（由 tests/price-claim-surface-ledger-guard.test.ts 双向校验）：
//   - 正向：台账里的每个入口都真的存在（锚点可定位、内容非空）
//   - 反向：全仓扫出的每个价格入口都必须登记 ⇒ 漏登记就红
//   - 每个入口至少有一个守卫看着它 ⇒ 没有守卫 = 没登记
//
// ⚠️ 新增一个「讲价格」的入口时，必须同时在本表加一行 —— 否则守卫会红。

export interface PriceClaimSurface {
  id: string;
  layer: 'topic-page' | 'engine-faq' | 'engine-prose' | 'engine-customfn' | 'engine-static-example' | 'tool-prose';
  file: string;
  locator: string;
  guardedBy: string[];
  note: string;
}

export const PRICE_CLAIM_SURFACES: PriceClaimSurface[] = [
  // ── 工具页正文（P168 批次 5 · 2026-12-22）────────────────────────────────
  // 为什么要登记：**这一整个面此前从未被机器看过** —— 台账覆盖了主题页 / 引擎 FAQ /
  // 引擎 prose / customFn / 静态示例，唯独漏了 `src/content/tools/*.md`（工具页正文）。
  // 实测后果：DeepSeek V4 Flash 在两个 AI 成本工具的正文里仍写 `$0.14 / $0.28`，
  // 而数据集早已是 `$0.30 / $1.20` ⇒ **线上给用户的是错的成本**（连示例计算都错）。
  // ⇒ 现在**已 token 化**的这 16 个文件（8 个工具 × en/zh）的价格全部走 `{{live*}}` token
  //    （由数据集派生）⇒ 漂移结构上不可能发生。
  // ⭐ **P168 批次 7（2026-12-24）结清批次 5 登记的欠账** —— 余下 5 个工具
  //    （claude / openai / gpu / ai-image / ai-training，共 10 个文件）也已 token 化
  //    ⇒ 本层**覆盖全部 8 个 AI 成本工具**，不再有「只覆盖一部分」的说明。
  {
    id: 'tool-prose:ai-api-cost-comparison',
    layer: 'tool-prose',
    file: 'src/content/tools/solopreneur-ai-api-cost-comparison.md',
    locator: '{{live',
    guardedBy: ['tests/tool-prose-live-price-guard.test.ts'],
    note: 'AI 成本对比工具正文的价格表 + 案例走读；价格与月度成本必须走 live token',
  },
  {
    id: 'tool-prose:ai-api-cost-comparison:zh',
    layer: 'tool-prose',
    file: 'src/content/tools/solopreneur-ai-api-cost-comparison.zh.md',
    locator: '{{live',
    guardedBy: ['tests/tool-prose-live-price-guard.test.ts'],
    note: '同上（中文版）；en/zh 必须成对 token 化，否则中文页会单独过期',
  },
  {
    id: 'tool-prose:deepseek-api-cost-calculator',
    layer: 'tool-prose',
    file: 'src/content/tools/solopreneur-deepseek-api-cost-calculator.md',
    locator: '{{live',
    guardedBy: ['tests/tool-prose-live-price-guard.test.ts'],
    note: 'DeepSeek 成本工具正文的型号单价与案例走读；必须走 live token',
  },
  {
    id: 'tool-prose:deepseek-api-cost-calculator:zh',
    layer: 'tool-prose',
    file: 'src/content/tools/solopreneur-deepseek-api-cost-calculator.zh.md',
    locator: '{{live',
    guardedBy: ['tests/tool-prose-live-price-guard.test.ts'],
    note: '同上（中文版）',
  },
  {
    id: 'tool-prose:gemini-api-cost-calculator',
    layer: 'tool-prose',
    file: 'src/content/tools/solopreneur-gemini-api-cost-calculator.md',
    locator: '{{live',
    guardedBy: ['tests/tool-prose-live-price-guard.test.ts'],
    note: 'Gemini 成本工具正文：型号单价 + 案例走读 + 型号数量口径全部走 live token',
  },
  {
    id: 'tool-prose:gemini-api-cost-calculator:zh',
    layer: 'tool-prose',
    file: 'src/content/tools/solopreneur-gemini-api-cost-calculator.zh.md',
    locator: '{{live',
    guardedBy: ['tests/tool-prose-live-price-guard.test.ts'],
    note: '同上（中文版）；en/zh 必须成对 token 化，否则中文页会单独过期',
  },
  // —— P168 批次 7（2026-12-24）：批次 5 登记的欠账，本批结清 ——
  {
    id: 'tool-prose:claude-api-cost-calculator',
    layer: 'tool-prose',
    file: 'src/content/tools/solopreneur-claude-api-cost-calculator.md',
    locator: '{{live',
    guardedBy: ['tests/tool-prose-live-price-guard.test.ts'],
    note: 'Claude 成本工具正文：型号数量口径 + 缓存走读里的单价与成本必须走 live token',
  },
  {
    id: 'tool-prose:claude-api-cost-calculator:zh',
    layer: 'tool-prose',
    file: 'src/content/tools/solopreneur-claude-api-cost-calculator.zh.md',
    locator: '{{live',
    guardedBy: ['tests/tool-prose-live-price-guard.test.ts'],
    note: '同上（中文版）',
  },
  {
    id: 'tool-prose:openai-token-calculator',
    layer: 'tool-prose',
    file: 'src/content/tools/solopreneur-openai-token-calculator.md',
    locator: '{{live',
    guardedBy: ['tests/tool-prose-live-price-guard.test.ts'],
    note: 'OpenAI token 成本工具正文：型号数量口径 + 走读里的单价与成本必须走 live token',
  },
  {
    id: 'tool-prose:openai-token-calculator:zh',
    layer: 'tool-prose',
    file: 'src/content/tools/solopreneur-openai-token-calculator.zh.md',
    locator: '{{live',
    guardedBy: ['tests/tool-prose-live-price-guard.test.ts'],
    note: '同上（中文版）',
  },
  {
    id: 'tool-prose:gpu-cloud-cost-calculator',
    layer: 'tool-prose',
    file: 'src/content/tools/solopreneur-gpu-cloud-cost-calculator.md',
    locator: '{{live',
    guardedBy: ['tests/tool-prose-live-price-guard.test.ts'],
    note: 'GPU 云成本工具正文（P161 已 token 化厂商价；本批补上存储 / 出网单价；合计数按判据③从正文消失，正文只发布部件）',
  },
  {
    id: 'tool-prose:gpu-cloud-cost-calculator:zh',
    layer: 'tool-prose',
    file: 'src/content/tools/solopreneur-gpu-cloud-cost-calculator.zh.md',
    locator: '{{live',
    guardedBy: ['tests/tool-prose-live-price-guard.test.ts'],
    note: '同上（中文版）',
  },
  {
    id: 'tool-prose:ai-image-cost-calculator',
    layer: 'tool-prose',
    file: 'src/content/tools/solopreneur-ai-image-cost-calculator.md',
    locator: '{{live',
    guardedBy: ['tests/tool-prose-live-price-guard.test.ts'],
    note: 'AI 图片成本工具正文：单张价 / 订阅档位 / 月度成本必须走 live token',
  },
  {
    id: 'tool-prose:ai-image-cost-calculator:zh',
    layer: 'tool-prose',
    file: 'src/content/tools/solopreneur-ai-image-cost-calculator.zh.md',
    locator: '{{live',
    guardedBy: ['tests/tool-prose-live-price-guard.test.ts'],
    note: '同上（中文版）',
  },
  {
    id: 'tool-prose:ai-training-cost-estimator',
    layer: 'tool-prose',
    file: 'src/content/tools/solopreneur-ai-training-cost-estimator.md',
    locator: '{{live',
    guardedBy: ['tests/tool-prose-live-price-guard.test.ts'],
    note: 'AI 训练成本工具正文：GPU 时薪 / 存储 / 数据处理单价必须走 live token',
  },
  {
    id: 'tool-prose:ai-training-cost-estimator:zh',
    layer: 'tool-prose',
    file: 'src/content/tools/solopreneur-ai-training-cost-estimator.zh.md',
    locator: '{{live',
    guardedBy: ['tests/tool-prose-live-price-guard.test.ts'],
    note: '同上（中文版）',
  },

  // ── 主题页（editorial content）────────────────────────────────────────
  {
    id: 'topic-compare:llm-provider-comparison',
    layer: 'topic-page',
    file: 'src/data/topic-content.ts',
    locator: 'llm-provider-comparison',
    guardedBy: ['tests/topic-live-price-guard.test.ts', 'tests/topic-live-price-build-guard.test.ts'],
    note: 'LLM 供应商对比页；价格已由 P158 派生成 live token',
  },
  {
    id: 'topic-guide:llm-api-cost-optimization',
    layer: 'topic-page',
    file: 'src/data/topic-content.ts',
    locator: 'llm-api-cost-optimization',
    guardedBy: ['tests/topic-live-price-guard.test.ts', 'tests/topic-live-price-build-guard.test.ts'],
    note: 'LLM 成本优化指南页；价格已由 P158 派生成 live token',
  },
  {
    id: 'topic-benchmark:llm-api-cost-optimization',
    layer: 'topic-page',
    file: 'src/data/topic-content.ts',
    locator: 'llm-api-cost-optimization',
    guardedBy: ['tests/topic-live-price-guard.test.ts', 'tests/topic-live-price-build-guard.test.ts'],
    note: 'LLM 基准表页；价格已由 P158 派生成 live token',
  },
  {
    id: 'topic-page-template:compare',
    layer: 'topic-page',
    file: 'src/pages/[lang]/[letter]/[topic]-compare.astro',
    locator: 'resolveLiveTokensDeep',
    guardedBy: ['tests/topic-live-price-build-guard.test.ts'],
    note: '对比页模板层；P161 已把 GPU 基准行派生成 token',
  },

  // ── 主题页新形态层（P166：修复优先级表 / 达标清单）────────────────────
  // 为什么要登记：这三个文件是**新开的**价格表述入口（B 类主题讲模型单价，
  // C / R 类主题讲 CAC / LTV / 回本周期这类经营阈值）。台账的契约是
  // 「新增一个讲价格的入口，必须同时在本表加一行 —— 否则守卫会红」。
  // ⭐ guardedBy 必须是**真的在看着它**的守卫，不能是一句空声明（P164 教训：
  // 「一条假的覆盖声明可以长期存在而 CI 全绿」）。
  {
    id: 'topic-priority:llm-api-cost-optimization',
    layer: 'topic-page',
    file: 'src/data/topic-priority/llm-api-cost-optimization.ts',
    locator: 'export const priority',
    guardedBy: ['tests/topic-priority-content-guard.test.ts'],
    note: 'P166 修复优先级表 / 达标清单；模型单价必须走 live token（守卫有一条专门的「每百万 token 的价格不许手写」断言）',
  },
  {
    id: 'topic-priority:customer-acquisition-cost',
    layer: 'topic-page',
    file: 'src/data/topic-priority/customer-acquisition-cost.ts',
    locator: 'export const priority',
    guardedBy: ['tests/topic-priority-content-guard.test.ts'],
    note: 'P166 修复优先级表 / 达标清单；CAC / LTV / 回本周期是经营阈值（用户自己的数字），允许手写但必须标口径',
  },
  {
    id: 'topic-priority:net-revenue-retention',
    layer: 'topic-page',
    file: 'src/data/topic-priority/net-revenue-retention.ts',
    locator: 'export const priority',
    guardedBy: ['tests/topic-priority-content-guard.test.ts'],
    note: 'P166 修复优先级表 / 达标清单；NRR / GRR / 流失率是经营指标（用户自己的数字），允许手写但必须标口径',
  },

  // ── 引擎 FAQ（5 个 LLM 引擎，P160）─────────────────────────────────────
  {
    id: 'engine-faq:comparison',
    layer: 'engine-faq',
    file: 'src/engines/ai-cost/ai-api-cost-comparison.ts',
    locator: 'faq:',
    guardedBy: ['tests/engine-faq-live-price-guard.test.ts', 'tests/engine-faq-live-price-build-guard.test.ts'],
    note: 'P160：FAQ 里的模型单价已派生成 token',
  },
  {
    id: 'engine-faq:claude',
    layer: 'engine-faq',
    file: 'src/engines/ai-cost/claude-api-cost-calculator.ts',
    locator: 'faq:',
    guardedBy: ['tests/engine-faq-live-price-guard.test.ts', 'tests/engine-faq-live-price-build-guard.test.ts'],
    note: 'P160：FAQ 里的模型单价已派生成 token',
  },
  {
    id: 'engine-faq:gemini',
    layer: 'engine-faq',
    file: 'src/engines/ai-cost/gemini-api-cost-calculator.ts',
    locator: 'faq:',
    guardedBy: ['tests/engine-faq-live-price-guard.test.ts', 'tests/engine-faq-live-price-build-guard.test.ts'],
    note: 'P160：FAQ 里的模型单价已派生成 token',
  },
  {
    id: 'engine-faq:deepseek',
    layer: 'engine-faq',
    file: 'src/engines/ai-cost/deepseek-api-cost-calculator.ts',
    locator: 'faq:',
    guardedBy: ['tests/engine-faq-live-price-guard.test.ts', 'tests/engine-faq-live-price-build-guard.test.ts'],
    note: 'P160：FAQ 里的模型单价已派生成 token',
  },
  {
    id: 'engine-faq:openai',
    layer: 'engine-faq',
    file: 'src/engines/ai-cost/openai-token-calculator.ts',
    locator: 'faq:',
    guardedBy: ['tests/engine-faq-live-price-guard.test.ts', 'tests/engine-faq-live-price-build-guard.test.ts'],
    note: 'P160：FAQ 里的模型单价已派生成 token',
  },
  {
    id: 'engine-faq:gpu',
    layer: 'engine-faq',
    file: 'src/engines/ai-cost/gpu-cloud-cost-calculator.ts',
    locator: 'faq:',
    guardedBy: ['tests/gpu-engine-faq-live-price-guard.test.ts', 'tests/gpu-engine-faq-live-price-build-guard.test.ts'],
    note: 'P162：FAQ 里的 GPU 单价/折扣/倍数已派生成 token',
  },
  {
    id: 'engine-faq:image',
    layer: 'engine-faq',
    file: 'src/engines/ai-cost/ai-image-generation-cost-calculator.ts',
    locator: 'faq:',
    guardedBy: ['tests/image-training-faq-live-price-guard.test.ts'],
    note: 'P163：FAQ 里的图片单价/订阅档位已派生成 token',
  },
  {
    id: 'engine-faq:training',
    layer: 'engine-faq',
    file: 'src/engines/ai-cost/ai-training-cost-estimator.ts',
    locator: 'faq:',
    guardedBy: ['tests/image-training-faq-live-price-guard.test.ts'],
    note: 'P163：FAQ 里的 GPU 小时价/存储价已派生成 token',
  },

  // ── 引擎 prose（引擎自身 calculate() 产出的文案）────────────────────────
  {
    id: 'engine-prose:gemini',
    layer: 'engine-prose',
    file: 'src/engines/ai-cost/gemini-api-cost-calculator.ts',
    locator: 'cheapest frontier-quality model',
    // P164：原来写的是 tests/engine-faq-live-price-guard.test.ts —— 但那份守卫
    // 只读引擎源码里的 `faq: [...]` 数组（readEngineFaq），**不扫 calculate() 的
    // prose** ⇒ 覆盖声明是假的，这一层当时无人看守。
    // 现在指向真正扫 prose 层的新守卫。
    guardedBy: ['tests/engine-prose-live-price-guard.test.ts'],
    note: 'P164：$价与「支持缓存的模型数」改为派生（gf.input/gf.output + cacheModelCount）；' +
      '实测数据集里 supportsCache 的交互模型有 5 个，旧文案写死的「the newest 3 models」当时就是错的',
  },
  {
    id: 'engine-prose:image',
    layer: 'engine-prose',
    file: 'src/engines/ai-cost/ai-image-generation-cost-calculator.ts',
    locator: 'calc_out.label.pricing',
    guardedBy: ['tests/price-render-defect-guard.test.ts'],
    note: 'P163：prose 里的手写单价改为派生；$$ 双美元号在此修',
  },
  {
    id: 'engine-prose:training',
    layer: 'engine-prose',
    file: 'src/engines/ai-cost/ai-training-cost-estimator.ts',
    locator: 'calc_out.label.gpu_compute',
    guardedBy: ['tests/price-render-defect-guard.test.ts'],
    note: 'P163：Spot/Reserved 折扣带改为派生；$$ 双美元号在此修',
  },

  // ── 引擎 customFn（客户端交互态，与服务端 calculate() 平行的第二实现）────
  {
    id: 'engine-customfn:gemini',
    layer: 'engine-customfn',
    file: 'src/engines/ai-cost/gemini-api-cost-calculator.ts',
    locator: 'cheapest frontier-quality model',
    // P164：同上 —— engine-faq 那份守卫只读 faq 数组，看不见 customFn 正文。
    guardedBy: ['tests/engine-prose-live-price-guard.test.ts'],
    note: 'P164：customFn 里那份手写价改为派生（gf3.i/gf3.o + ccm 计数）；' +
      '同一守卫同时校验「服务端 prose 与客户端 customFn 这一句逐字节相同」（live = static parity）',
  },
  {
    id: 'engine-customfn:image',
    layer: 'engine-customfn',
    file: 'src/engines/ai-cost/ai-image-generation-cost-calculator.ts',
    locator: 'const customFn',
    guardedBy: ['tests/price-render-defect-guard.test.ts'],
    note: 'P163：customFn 里的手写单价与写死倍数改为派生',
  },
  {
    id: 'engine-customfn:training',
    layer: 'engine-customfn',
    file: 'src/engines/ai-cost/ai-training-cost-estimator.ts',
    locator: 'const customFn',
    guardedBy: ['tests/price-render-defect-guard.test.ts'],
    note: 'P163：customFn 里的 Spot/Reserved 折扣带改为派生',
  },

  // ── 引擎 staticExamples ──────────────────────────────────────────────
  {
    id: 'engine-static-example:image',
    layer: 'engine-static-example',
    file: 'src/engines/ai-cost/ai-image-generation-cost-calculator.ts',
    locator: 'staticExamples: [',
    guardedBy: ['tests/price-render-defect-guard.test.ts'],
    note: 'P163：第 2 个元素是手写且 codegen 不碰（锚点只覆盖第 1 项）⇒ 本批删除',
  },
  {
    id: 'engine-static-example:training',
    layer: 'engine-static-example',
    file: 'src/engines/ai-cost/ai-training-cost-estimator.ts',
    locator: 'staticExamples: [',
    guardedBy: ['tests/price-render-defect-guard.test.ts'],
    note: 'codegen 产物（第 1 项）；但含 $$ 双美元号，随 prose 一起修',
  },
  {
    id: 'engine-static-example:gpu',
    layer: 'engine-static-example',
    file: 'src/engines/ai-cost/gpu-cloud-cost-calculator.ts',
    locator: 'staticExamples: [',
    guardedBy: ['tests/gpu-live-price-guard.test.ts'],
    note: 'codegen 产物（第 1 项）',
  },
  {
    id: 'engine-static-example:openai',
    layer: 'engine-static-example',
    file: 'src/engines/ai-cost/openai-token-calculator.ts',
    locator: 'staticExamples: [',
    guardedBy: ['tests/engine-faq-live-price-guard.test.ts'],
    note: 'codegen 产物（第 1 项）',
  },
  {
    id: 'engine-static-example:claude',
    layer: 'engine-static-example',
    file: 'src/engines/ai-cost/claude-api-cost-calculator.ts',
    locator: 'staticExamples: [',
    guardedBy: ['tests/engine-faq-live-price-guard.test.ts'],
    note: 'codegen 产物（第 1 项）',
  },
  {
    id: 'engine-static-example:gemini',
    layer: 'engine-static-example',
    file: 'src/engines/ai-cost/gemini-api-cost-calculator.ts',
    locator: 'staticExamples: [',
    guardedBy: ['tests/engine-faq-live-price-guard.test.ts'],
    note: 'codegen 产物（第 1 项）',
  },
  {
    id: 'engine-static-example:deepseek',
    layer: 'engine-static-example',
    file: 'src/engines/ai-cost/deepseek-api-cost-calculator.ts',
    locator: 'staticExamples: [',
    guardedBy: ['tests/engine-faq-live-price-guard.test.ts'],
    note: 'codegen 产物（第 1 项）',
  },
  {
    id: 'engine-static-example:comparison',
    layer: 'engine-static-example',
    file: 'src/engines/ai-cost/ai-api-cost-comparison.ts',
    locator: 'staticExamples: [',
    guardedBy: ['tests/engine-faq-live-price-guard.test.ts'],
    note: 'codegen 产物（第 1 项）',
  },
];
