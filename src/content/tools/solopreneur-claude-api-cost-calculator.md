---
slug: 'solopreneur-claude-api-cost-calculator'
engine_ref: 'solopreneur-claude-api-cost-calculator'
category_id: 'B'
reviewed_by: ['wlz']
author: 'wlz'
data_reviewed_at: '2026-10-21'
sources:
  - name: 'LiteLLM — Unified LLM Pricing Reference'
    url: 'https://github.com/BerriAI/litellm/blob/main/model_prices_and_context_window.json'
  - name: 'Anthropic Claude API Pricing — Official'
    url: 'https://www.anthropic.com/pricing'
  - name: 'Anthropic Prompt Caching Documentation'
    url: 'https://docs.anthropic.com/en/docs/build-with-claude/prompt-caching'
---

## What This Calculator Measures

This calculator projects API costs across {{livePopularModelCount:anthropic}}
Anthropic Claude models — the flagship Claude Fable 5, plus Claude Opus
5.5, Claude Sonnet 5.5, Claude Haiku 5.5, Claude Opus 5, Claude Sonnet 5,
Claude Mythos 5, Claude Opus 4.8, Claude Sonnet 4.6, Claude Haiku 4.5,
Claude Opus 4.1, and the legacy Haiku 3.5 / Haiku 3. It models
Anthropic's Prompt Caching economics (cache writes at 1.25× / 2×, cache
reads at 0.1× the input price) and Batch pricing (50% off all token
costs in async mode), plus cross-provider comparison against OpenAI,
DeepSeek, and Gemini baselines.

## How It Works (Methodology)

Anthropic charges per input and output token per model. With Prompt
Caching, the prompt is split into a cacheable prefix (system
instructions, long context) and a variable suffix (user query). Cache
writes happen on first hit and are 1.25× (5-min TTL) or 2× (1-hour
TTL) the standard input rate. Cache reads cost 0.1× input — a 90%
discount on subsequent hits.

```
BlendedInput   = NonCachedInputTokens × InputPrice
               + CacheMissTokens × InputPrice × WriteMultiplier
               + CacheHitTokens × InputPrice × 0.1

CostPerReq     = BlendedInput + (OutputTokens / 1M) × OutputPrice
MonthlyCost    = CostPerReq × RequestsPerDay × 30
```

| Variable             | Meaning                                                       |
| -------------------- | ------------------------------------------------------------- |
| `cacheWriteTokens`   | Stable prefix tokens to cache (system prompt, few-shot)       |
| `cacheTtl`           | `5min` (1.25× write) or `1hour` (2× write)                    |
| `cacheReadHitRate`   | % of requests where cached prefix is reused                   |
| `CACHE_READ_MULT`    | 0.1 (cached reads cost 10% of standard input)                 |
| `pricingMode`        | `realtime` or `batch` (50% discount on every token)           |
| `Break-even`         | ~2 cache reads for 5-min TTL, ~2 for 1-hour TTL               |

Cache writes are expensive, but cache reads are 90% off. Break-even
hits the second read — anything beyond is pure savings.

## Limitations & When Not To Use

This calculator assumes **Anthropic Messages API pricing**. It does
not model: Claude.ai subscription plans (Pro/Team/Enterprise),
Bedrock/Vertex AI surcharges (typically 5-15% markup), enterprise
contracts with committed-use discounts, or the new Claude vision API
(image input tokens billed separately). Prompt caching only works on
prefixes ≥ 1,024 tokens in the standard tier, and there's no benefit
for short prompts. Re-run before committing — Anthropic's prices drop
~10-30% every 6-12 months as new tiers release.

## Worked Example

A RAG application at 1,000 input tokens, 500 output tokens, 500
requests/day on Claude Sonnet 4.6 with a 1,000-token cached prefix at
60% cache hit rate, 5-minute TTL:

1. `Input cost` (no cache) = (1,000 / 1M) × {{liveIn:anthropic/claude-sonnet-4-6}} = **{{liveCostIn:anthropic/claude-sonnet-4-6|1000}}/req**
2. `Output cost` = (500 / 1M) × {{liveOut:anthropic/claude-sonnet-4-6}} = **{{liveCostOut:anthropic/claude-sonnet-4-6|500}}/req**
3. `With caching`: non-cached 0 token + miss 400 × {{liveIn:anthropic/claude-sonnet-4-6}} × 1.25 + hit 600 × {{liveIn:anthropic/claude-sonnet-4-6}} × 0.1 ⇒ **{{liveCostIn:anthropic/claude-sonnet-4-6|400}} × 1.25 + {{liveCostIn:anthropic/claude-sonnet-4-6|600}} × 0.1** input per request
4. `CostPerReq` = the cached input from step 3 plus the output cost from step 2
5. `MonthlyCost` without cache = **{{liveMonthlyAt:anthropic/claude-sonnet-4-6|15000}}/mo** (500 reqs/day × 30 days; the cached input from step 3 lowers it further)
6. `Batch pricing` = {{liveBatchIn:anthropic/claude-sonnet-4-6}} / {{liveBatchOut:anthropic/claude-sonnet-4-6}} per 1M tokens — the cheapest path when async turnaround is acceptable