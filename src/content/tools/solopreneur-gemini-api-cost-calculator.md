---
slug: 'solopreneur-gemini-api-cost-calculator'
engine_ref: 'solopreneur-gemini-api-cost-calculator'
category_id: 'B'
reviewed_by: ['wlz']
author: 'wlz'
data_reviewed_at: '2026-10-21'
sources:
  - name: 'LiteLLM — Unified LLM Pricing Reference'
    url: 'https://github.com/BerriAI/litellm/blob/main/model_prices_and_context_window.json'
  - name: 'Google Gemini API Pricing — Official'
    url: 'https://ai.google.dev/pricing'
  - name: 'Gemini Context Caching Documentation'
    url: 'https://ai.google.dev/gemini-api/docs/caching'
---

## What This Calculator Measures

This calculator projects API costs for {{livePopularModelCount:google}} Google Gemini models —
{{liveName:google/gemini-3.5-flash}} ({{liveIn:google/gemini-3.5-flash}} / {{liveOut:google/gemini-3.5-flash}}),
{{liveName:google/gemini-3.1-pro}} ({{liveIn:google/gemini-3.1-pro}} / {{liveOut:google/gemini-3.1-pro}}),
{{liveName:google/gemini-3-flash}} ({{liveIn:google/gemini-3-flash}} / {{liveOut:google/gemini-3-flash}}),
plus {{liveName:google/gemini-4-argon}}, {{liveName:google/gemini-3.8-flash}} and the legacy
{{liveName:google/gemini-2.5-flash}} / {{liveName:google/gemini-1.5-pro}} / {{liveName:google/gemini-1.5-flash}}.
It models Gemini's Context Caching (90% discount on cached reads of
system prompts) and Batch Mode (50% discount, async, 24-hour
turnaround). Compare against OpenAI, Anthropic, and DeepSeek baselines
to find the cheapest provider for your workload shape.

## How It Works (Methodology)

Gemini charges per million input and output tokens. With Context
Caching enabled, the cached portion of the input is billed at 0.1×
the standard input price. Batch Mode halves all token rates for async
jobs delivered within 24 hours.

```
CostPerReq    = (InputTokens × (1 − CacheHitRate) / 1M) × InputPrice
              + (InputTokens × CacheHitRate / 1M) × InputPrice × 0.1
              + (OutputTokens / 1M) × OutputPrice

MonthlyCost   = CostPerReq × RequestsPerDay × 30
```

| Variable          | Meaning                                                       |
| ----------------- | ------------------------------------------------------------- |
| `Gemini 3.5 Flash`| {{liveIn:google/gemini-3.5-flash}} / {{liveOut:google/gemini-3.5-flash}} — frontier multimodal, 1M context                |
| `Gemini 3.1 Pro`  | {{liveIn:google/gemini-3.1-pro}} / {{liveOut:google/gemini-3.1-pro}} — strongest reasoning, 1M context               |
| `Gemini 3 Flash`  | {{liveIn:google/gemini-3-flash}} / {{liveOut:google/gemini-3-flash}} — budget frontier-quality, 1M context            |
| `CACHE_READ_MULT` | 0.1 — cached reads cost 10% of standard input                  |
| `Batch discount`  | 50% off all rates (realtime → batch); 24-hour SLA              |
| `Cache support`   | {{liveCacheModelCount:google}} of the {{livePopularModelCount:google}} models — legacy 1.5/2.5 do not     |

Context Caching and Batch are mutually exclusive — pick one. Batch
gives a flat 50% off everything; caching is variable depending on
your hit rate (often >60%).

## Limitations & When Not To Use

Context Caching and Batch Mode are mutually exclusive — this calculator
applies them sequentially, so combining them in production requires
double-checking the model's actual rate sheet. Legacy models (1.5 Pro,
1.5 Flash, 2.5 Flash) do not support caching or batch — they're
priced at standard rates only. Region-specific surcharges (EU sovereign
clouds, on-prem via Vertex AI) are not modeled. Gemini's free tier
via AI Studio has separate rate limits (1,500 reqs/day on select
models) not captured here. Always re-verify pricing — Google adjusts
rates every few months.

## Worked Example

A RAG app at 1,000 input tokens, 500 output tokens, 1,000 reqs/day on
{{liveName:google/gemini-3-flash}} with an 80% cache hit rate:

1. `Input cost` (no cache) = (1,000 / 1M) × {{liveIn:google/gemini-3-flash}} = **{{liveCostIn:google/gemini-3-flash|1000}}/req**
2. `With caching`: uncached 200 × {{liveIn:google/gemini-3-flash}} + cached 800 × {{liveIn:google/gemini-3-flash}} × 0.1 ⇒ **{{liveCostIn:google/gemini-3-flash|200}} + {{liveCostIn:google/gemini-3-flash|800}} × 0.1** input per request
3. `Output cost` = (500 / 1M) × {{liveOut:google/gemini-3-flash}} = **{{liveCostOut:google/gemini-3-flash|500}}/req**
4. `CostPerReq` = the cached input from step 2 plus the output cost from step 3
5. `MonthlyCost` without cache = **{{liveMonthlyAt:google/gemini-3-flash|30000}}/mo** (1,000 reqs/day × 30 days; the cached input from step 2 lowers it further)
6. `Batch mode` (no cache) = {{liveBatchIn:google/gemini-3-flash}} / {{liveBatchOut:google/gemini-3-flash}} per 1M tokens — caching wins at high hit rates