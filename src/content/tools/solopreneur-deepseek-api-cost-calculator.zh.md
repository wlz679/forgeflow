---
engine_ref: 'solopreneur-deepseek-api-cost-calculator'
category_id: 'B'
reviewed_by: ['wlz']
author: 'wlz'
data_reviewed_at: '2026-10-21'
sources:
  - name: 'LiteLLM — 统一 LLM 定价参考'
    url: 'https://github.com/BerriAI/litellm/blob/main/model_prices_and_context_window.json'
  - name: 'DeepSeek API 定价 — 官方'
    url: 'https://api-docs.deepseek.com/quick_start/pricing/'
  - name: 'DeepSeek 自动缓存公告'
    url: 'https://api-docs.deepseek.com/news/news0802/'
---

## 这个计算器衡量什么

这个计算器核算 DeepSeek 的 API 价格，覆盖 {{livePopularModelCount:deepseek}} 个模型——V4 Flash
（{{liveIn:deepseek/deepseek-v4-flash}} 输入 / {{liveOut:deepseek/deepseek-v4-flash}} 输出每百万 token）、V4 Pro（{{live:deepseek/deepseek-v4-pro}}）及其 75 折促销
（{{live:deepseek/deepseek-v4-pro-promo}}）、V4.1 Flash
（{{live:deepseek/deepseek-v4.1-flash-1017}}）、遗留的 R1 推理模型（{{live:deepseek/deepseek-r1}}）。DeepSeek
的杀手锏是自动前缀缓存——对话中每次重复的前缀都会自动按输入价
0.02×（98 折）计费，零代码改动。用这个计算器建模高吞吐量工作负
载，DeepSeek 的缓存和激进定价比 OpenAI/Claude 便宜 10-100 倍。

## 计算方法

DeepSeek 的 API 沿用 OpenAI 的按 token 计费模型。杀手锏是自动缓
存——服务端自动识别 prompt 中的重复前缀（系统指令、工具 schema），
缓存命中按标准输入价格的 0.02× 计费。

```
单次请求成本 = (输入 token × (1 − 缓存命中率) / 1M) × 输入费率
            + (输入 token × 缓存命中率 / 1M) × 输入费率 × 0.02
            + (输出 token / 1M) × 输出费率

月成本      = 单次请求成本 × 每日请求数 × 30
```

| 变量          | 含义                                                |
| ------------- | --------------------------------------------------- |
| `V4 Flash`    | {{live:deepseek/deepseek-v4-flash}}——通用聊天、RAG、代码补全              |
| `V4 Pro`      | {{live:deepseek/deepseek-v4-pro}}——多步推理、复杂代码                  |
| `V4 Pro 促销` | {{live:deepseek/deepseek-v4-pro-promo}}——V4 Pro 75 折（限时促销）                             |
| `V4.1 Flash`  | {{live:deepseek/deepseek-v4.1-flash-1017}}——最新的 flash 档                       |
| `DeepSeek R1` | {{live:deepseek/deepseek-r1}}——遗留推理模型                         |
| `缓存读取倍数`| 0.02——自动前缀缓存读取按输入价的 2% 计费            |
| `无 Batch API`| DeepSeek 不提供批量定价层级                          |

DeepSeek 兼容 OpenAI 协议——API endpoint、请求格式、流式响应全部
对齐。迁移只需改一行 base URL。

## 局限性 / 何时不适用

DeepSeek 不提供 Batch API（无异步折扣），100% 工作负载按实时费率
计费。没有多模态层——视觉、音频、图片生成一律不支持。V4 Pro 75 折
是限时促销，可能随时结束。企业合约的承诺用量折扣不在建模范围内。
如果你的工作负载需要视觉、图片生成、或语音 agent 的亚秒级延迟，
单靠 DeepSeek 不够——把那部分调用搭配 OpenAI/Claude 处理。承诺使
用前务必核对最新定价。

## 案例走读

一个 RAG 应用，每次请求 1,000 输入 token + 500 输出 token，每天
500 次，使用 DeepSeek V4 Flash，缓存命中率 60%：

1. `输入成本`（无缓存）= (1,000 / 1M) × {{liveIn:deepseek/deepseek-v4-flash}} = **{{liveCostIn:deepseek/deepseek-v4-flash|1000}}/次**
2. `启用缓存`：未缓存 400 × {{liveIn:deepseek/deepseek-v4-flash}} + 命中 600 × {{liveIn:deepseek/deepseek-v4-flash}} × 0.02 ⇒ **{{liveCostIn:deepseek/deepseek-v4-flash|400}} + {{liveCostIn:deepseek/deepseek-v4-flash|600}} × 0.02** 输入/次
3. `输出成本` = (500 / 1M) × {{liveOut:deepseek/deepseek-v4-flash}} = **{{liveCostOut:deepseek/deepseek-v4-flash|500}}/次**
4. `单次请求成本` = 第 2 条的缓存输入 + 第 3 条的输出成本
5. `月成本`（未计缓存）= **{{liveMonthlyAt:deepseek/deepseek-v4-flash|15000}}/月**（每天 500 次 × 30 天；按第 2 条的缓存命中还会更低）
6. `同负载用 GPT-5 Mini` = **{{liveMonthlyAt:openai/gpt-5-mini|15000}}/月**——DeepSeek 在单次请求与月度口径上都更便宜