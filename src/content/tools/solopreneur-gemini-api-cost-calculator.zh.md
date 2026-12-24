---
engine_ref: 'solopreneur-gemini-api-cost-calculator'
category_id: 'B'
reviewed_by: ['wlz']
author: 'wlz'
data_reviewed_at: '2026-10-21'
sources:
  - name: 'LiteLLM — 统一 LLM 定价参考'
    url: 'https://github.com/BerriAI/litellm/blob/main/model_prices_and_context_window.json'
  - name: 'Google Gemini API 定价 — 官方'
    url: 'https://ai.google.dev/pricing'
  - name: 'Gemini Context Caching 文档'
    url: 'https://ai.google.dev/gemini-api/docs/caching'
---

## 这个计算器衡量什么

这个计算器预测 {{livePopularModelCount:google}} 个 Google Gemini 模型的 API 成本——
{{liveName:google/gemini-3.5-flash}}（{{liveIn:google/gemini-3.5-flash}} / {{liveOut:google/gemini-3.5-flash}}）、
{{liveName:google/gemini-3.1-pro}}（{{liveIn:google/gemini-3.1-pro}} / {{liveOut:google/gemini-3.1-pro}}）、
{{liveName:google/gemini-3-flash}}（{{liveIn:google/gemini-3-flash}} / {{liveOut:google/gemini-3-flash}}），
外加 {{liveName:google/gemini-4-argon}}、{{liveName:google/gemini-3.8-flash}}，以及遗留的
{{liveName:google/gemini-2.5-flash}} / {{liveName:google/gemini-1.5-pro}} / {{liveName:google/gemini-1.5-flash}}。
它建模 Gemini 的 Context Caching（系统 prompt 缓存读取 9 折）和 Batch
模式（异步、24 小时内交付，全 token 5 折）。与 OpenAI、Anthropic、
DeepSeek 基线对比，找到工作负载形状下最便宜的供应商。

## 计算方法

Gemini 按每百万输入和输出 token 计费。启用 Context Caching 后，
输入中被缓存的部分按标准输入价的 0.1× 计费。Batch 模式把异步作业
的所有 token 费率减半，24 小时内交付。

```
单次请求成本 = (输入 token × (1 − 缓存命中率) / 1M) × 输入费率
            + (输入 token × 缓存命中率 / 1M) × 输入费率 × 0.1
            + (输出 token / 1M) × 输出费率

月成本      = 单次请求成本 × 每日请求数 × 30
```

| 变量          | 含义                                                |
| ------------- | --------------------------------------------------- |
| `Gemini 3.5 Flash`| {{liveIn:google/gemini-3.5-flash}} / {{liveOut:google/gemini-3.5-flash}}——前沿多模态，1M 上下文           |
| `Gemini 3.1 Pro`| {{liveIn:google/gemini-3.1-pro}} / {{liveOut:google/gemini-3.1-pro}}——最强推理，1M 上下文              |
| `Gemini 3 Flash`| {{liveIn:google/gemini-3-flash}} / {{liveOut:google/gemini-3-flash}}——预算级前沿质量，1M 上下文         |
| `缓存读取倍数`| 0.1——缓存读取按标准输入的 10% 计费                 |
| `Batch 折扣`  | 全费率 5 折（实时 → 批量）；24 小时 SLA             |
| `缓存支持`    | {{liveCacheModelCount:google}} / {{livePopularModelCount:google}} 个模型支持——遗留 1.5/2.5 不支持|

Context Caching 和 Batch 互斥——二选一。Batch 全 token 直接 5 折；
缓存命中率可变（通常 >60%）。

## 局限性 / 何时不适用

Context Caching 和 Batch 模式互斥——本计算器按顺序应用它们，在生产
中组合使用需要核对模型的实际费率表。遗留模型（1.5 Pro、1.5 Flash、
2.5 Flash）不支持缓存和批量——只按标准费率计费。区域附加费（欧盟
主权云、通过 Vertex AI 的本地部署）不在建模范围内。Gemini 通过
AI Studio 的免费层有独立的限速（部分模型 1,500 次/天），此处不覆
盖。Google 每隔几个月会调整价格，使用前务必重新核对。

## 案例走读

一个 RAG 应用，每次请求 1,000 输入 token + 500 输出 token，每天
1,000 次，使用 {{liveName:google/gemini-3-flash}}，缓存命中率 80%：

1. `输入成本`（无缓存）= (1,000 / 1M) × {{liveIn:google/gemini-3-flash}} = **{{liveCostIn:google/gemini-3-flash|1000}}/次**
2. `启用缓存`：未缓存 200 × {{liveIn:google/gemini-3-flash}} + 命中 800 × {{liveIn:google/gemini-3-flash}} × 0.1 ⇒ **{{liveCostIn:google/gemini-3-flash|200}} + {{liveCostIn:google/gemini-3-flash|800}} × 0.1** 输入/次
3. `输出成本` = (500 / 1M) × {{liveOut:google/gemini-3-flash}} = **{{liveCostOut:google/gemini-3-flash|500}}/次**
4. `单次请求成本` = 第 2 条的缓存输入 + 第 3 条的输出成本
5. `月成本`（未计缓存）= **{{liveMonthlyAt:google/gemini-3-flash|30000}}/月**（每天 1,000 次 × 30 天；按第 2 条的缓存命中还会更低）
6. `Batch 模式`（无缓存）= 每百万 token {{liveBatchIn:google/gemini-3-flash}} / {{liveBatchOut:google/gemini-3-flash}}——高命中率时缓存胜出