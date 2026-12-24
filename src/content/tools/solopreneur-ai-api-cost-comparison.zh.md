---
engine_ref: 'solopreneur-ai-api-cost-comparison'
category_id: 'B'
reviewed_by: ['wlz']
author: 'wlz'
data_reviewed_at: '2026-10-21'
sources:
  - name: 'LiteLLM — 统一 LLM 定价参考'
    url: 'https://github.com/BerriAI/litellm/blob/main/model_prices_and_context_window.json'
  - name: 'OpenAI API 定价'
    url: 'https://openai.com/api/pricing/'
  - name: 'Anthropic Claude API 定价'
    url: 'https://www.anthropic.com/pricing'
---

## 这个计算器衡量什么

这个计算器按月成本排序 {{liveFlagshipModelCount}} 个旗舰 AI 模型（OpenAI、Anthropic、
Google、DeepSeek 各一家）——基于你的输入/输出 token 数和每日请求量。它会
给出全网最便宜的模型、各供应商最便宜的模型、以及最便宜和最贵之
间的价差。可切换实时和批量定价（5 折、异步）。用来为新功能选型，
或给超支 App 做成本归因。

## 计算方法

计算器从 LiteLLM 集中式定价 JSON 拉取每个模型的输入和输出费率
（同一份数据源驱动 LiteLLM、Portkey 等生产 LLM 网关）。每个模型
的成本走标准按 token 公式，可选 batch 模式乘数。

```
单次请求成本 = (输入 token / 1M) × 输入费率 × Batch 倍数
            + (输出 token / 1M) × 输出费率 × Batch 倍数

月成本      = 单次请求成本 × 每日请求数 × 30
Batch 倍数  = 0.5（batch 模式）或 1.0
```

| 供应商    | 最便宜模型      | 输入 $/M | 输出 $/M | 备注            |
| --------- | --------------- | -------- | -------- | --------------- |
| OpenAI    | {{liveName:openai/gpt-5-mini}} | {{liveIn:openai/gpt-5-mini}} | {{liveOut:openai/gpt-5-mini}} | 272K 上下文 |
| Anthropic | {{liveName:anthropic/claude-haiku-3}} | {{liveIn:anthropic/claude-haiku-3}} | {{liveOut:anthropic/claude-haiku-3}} | 200K 上下文 |
| Google    | {{liveName:google/gemini-1.5-flash}} | {{liveIn:google/gemini-1.5-flash}} | {{liveOut:google/gemini-1.5-flash}} | 1M 上下文 |
| DeepSeek  | {{liveName:deepseek/deepseek-v4.1-flash-1017}} | {{liveIn:deepseek/deepseek-v4.1-flash-1017}} | {{liveOut:deepseek/deepseek-v4.1-flash-1017}} | 1M 上下文，自动缓存|

最大单一成本驱动是 **把简单查询路由到高端模型**。本次比较里最便宜
和最贵的模型，输入价差 {{liveRatioIn:google/gemini-1.5-flash|openai/gpt-5-mini}} 倍——80% 生产流量通常可以跑在最便宜档次，
质量损失可忽略。

## 局限性 / 何时不适用

这个计算器比较 **{{liveFlagshipModelCount}} 个旗舰模型（每家供应商最便宜的那个）**——要看各家
完整目录，请用对应供应商的专用计算器。它不建模：免费层（Gemini AI
Studio 部分模型每日 1,500 次）、企业合约的承诺用量折扣、本地部署
成本、微调 token 费率（比推理贵 3-5 倍）。模型间的质量差异不建模
——最便宜不一定最适合你的任务。承诺前请在前 3 候选上跑 50 个
prompt 的评估。

## 案例走读

客服工作负载：每次请求 1,000 输入 + 500 输出 token，每天 100 次，
对比上面这 {{liveFlagshipModelCount}} 个模型：

1. `{{liveName:google/gemini-1.5-flash}}` = (1,000 × {{liveIn:google/gemini-1.5-flash}} + 500 × {{liveOut:google/gemini-1.5-flash}}) / 1M × 100 × 30 = **{{liveMonthlyAt:google/gemini-1.5-flash|3000}}/月** 🏆
2. `{{liveName:deepseek/deepseek-v4.1-flash-1017}}` = **{{liveMonthlyAt:deepseek/deepseek-v4.1-flash-1017|3000}}/月**
3. `{{liveName:anthropic/claude-haiku-3}}` = **{{liveMonthlyAt:anthropic/claude-haiku-3|3000}}/月**
4. `{{liveName:openai/gpt-5-mini}}` = **{{liveMonthlyAt:openai/gpt-5-mini|3000}}/月**——四者中最贵
5. **路由策略**：90% 简单查询走 `{{liveName:google/gemini-1.5-flash}}` + 10% 复杂查询走 `{{liveName:openai/gpt-5-mini}}` ⇒ ≈ 0.9 × {{liveMonthlyAt:google/gemini-1.5-flash|3000}} + 0.1 × {{liveMonthlyAt:openai/gpt-5-mini|3000}}——成本/质量最佳平衡