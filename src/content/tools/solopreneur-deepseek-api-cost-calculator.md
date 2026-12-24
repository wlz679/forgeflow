---
slug: 'solopreneur-deepseek-api-cost-calculator'
engine_ref: 'solopreneur-deepseek-api-cost-calculator'
category_id: 'B'
reviewed_by: ['wlz']
author: 'wlz'
data_reviewed_at: '2026-10-21'
sources:
  - name: 'LiteLLM — Unified LLM Pricing Reference'
    url: 'https://github.com/BerriAI/litellm/blob/main/model_prices_and_context_window.json'
  - name: 'DeepSeek API Pricing — Official'
    url: 'https://api-docs.deepseek.com/quick_start/pricing/'
  - name: 'DeepSeek Automatic Caching Announcement'
    url: 'https://api-docs.deepseek.com/news/news0802/'
---

## What This Calculator Measures

This calculator prices out DeepSeek's API across {{livePopularModelCount:deepseek}} models — V4 Flash
({{liveIn:deepseek/deepseek-v4-flash}} input / {{liveOut:deepseek/deepseek-v4-flash}} output per 1M tokens), V4 Pro
({{live:deepseek/deepseek-v4-pro}}) and its 75% promo
({{live:deepseek/deepseek-v4-pro-promo}}), V4.1 Flash
({{live:deepseek/deepseek-v4.1-flash-1017}}), and the legacy R1 reasoning model ({{live:deepseek/deepseek-r1}}).
DeepSeek's standout feature is automatic prefix caching — every repeated
prefix in the conversation is auto-cached at 0.02× input price (98%
discount) with zero code changes. Use this calculator to model
high-volume workloads where DeepSeek's caching and aggressive pricing
beat OpenAI/Claude by 10-100×.

## How It Works (Methodology)

DeepSeek's API mirrors OpenAI's per-token pricing. The killer feature
is Automatic Caching — the server detects repeated prompt prefixes
(system instructions, tool schemas) and bills them at 0.02× the
standard input rate on cache hits.

```
CostPerReq   = (InputTokens × (1 − CacheHitRate) / 1M) × InputPrice
             + (InputTokens × CacheHitRate / 1M) × InputPrice × 0.02
             + (OutputTokens / 1M) × OutputPrice

MonthlyCost  = CostPerReq × RequestsPerDay × 30
```

| Variable          | Meaning                                                       |
| ----------------- | ------------------------------------------------------------- |
| `V4 Flash`        | {{live:deepseek/deepseek-v4-flash}} — general chat, RAG, code completion            |
| `V4 Pro`          | {{live:deepseek/deepseek-v4-pro}} — multi-step reasoning, complex code           |
| `V4 Pro Promo`    | {{live:deepseek/deepseek-v4-pro-promo}} — 75% off V4 Pro (limited-time promotion)                        |
| `V4.1 Flash`      | {{live:deepseek/deepseek-v4.1-flash-1017}} — newest flash tier                          |
| `DeepSeek R1`     | {{live:deepseek/deepseek-r1}} — legacy reasoning model                        |
| `CacheReadMult`   | 0.02 — automatic prefix cache reads cost 2% of input price    |
| `No batch API`    | DeepSeek does not offer a batch pricing tier                   |

DeepSeek is OpenAI-compatible — the API endpoint, request format, and
streaming all match. Migration is a one-line change to the base URL.

## Limitations & When Not To Use

DeepSeek does not offer Batch API (no async discount), so 100% of your
workload pays real-time rates. There's no multimodal tier — vision,
audio, and image generation are not available. The 75% V4 Pro promo
is time-limited and may end without notice. Enterprise contracts with
committed-use discounts are not modeled. If your workload needs
vision, image generation, or sub-second latency for voice agents,
DeepSeek alone is not enough — pair it with OpenAI/Claude for those
specific calls. Always check the latest pricing before committing.

## Worked Example

A RAG app at 1,000 input tokens, 500 output tokens, 500 reqs/day on
DeepSeek V4 Flash with 60% cache hit rate:

1. `Input cost` (no cache) = (1,000 / 1M) × {{liveIn:deepseek/deepseek-v4-flash}} = **{{liveCostIn:deepseek/deepseek-v4-flash|1000}}/req**
2. `With caching`: uncached 400 × {{liveIn:deepseek/deepseek-v4-flash}} + cached 600 × {{liveIn:deepseek/deepseek-v4-flash}} × 0.02 ⇒ **{{liveCostIn:deepseek/deepseek-v4-flash|400}} + {{liveCostIn:deepseek/deepseek-v4-flash|600}} × 0.02** input per request
3. `Output cost` = (500 / 1M) × {{liveOut:deepseek/deepseek-v4-flash}} = **{{liveCostOut:deepseek/deepseek-v4-flash|500}}/req**
4. `CostPerReq` = the cached input from step 2 plus the output cost from step 3
5. `MonthlyCost` without cache = **{{liveMonthlyAt:deepseek/deepseek-v4-flash|15000}}/mo** (500 reqs/day × 30 days; the cached input from step 2 lowers it further)
6. `Same workload on GPT-5 Mini` = **{{liveMonthlyAt:openai/gpt-5-mini|15000}}/mo** — DeepSeek is cheaper per request and per month