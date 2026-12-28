# P168 批次 7 · 5 个工具正文 token 化（设计 + 执行计划）

> 2026-12-24 · 承接批次 5 登记的欠账：台账 `price-claim-surface-ledger` 的 `tool-prose` 层只覆盖 **3 个工具 / 6 个文件**；余下 5 个工具 / 10 个文件仍手写单价。
>
> 本文件是**设计**，也是并行施工的**唯一口径说明**。实测基线：10 个文件共 **169 处**手写单价（claude 13+13、openai 14+15、gpu 11+11、ai-image 28+28、ai-training 18+18）。

## 维度 3 scan（宪法强制 · 不得跳过）

| 信号 | 实测 | 对本批的含义 |
| --- | --- | --- |
| 定价数据集新鲜度 | `src/data/ai-pricing.json` 的 `lastUpdated = 2026-12-21` | bot 在 12-21 正常刷新过（11-09 → 12-21 的 42 天停更已恢复）⇒ 「价格不再手写」仍是对的方向 |
| 数据集形状 | LLM 4 家 / 274 型号 · 图片 7 家 · 训练 5 种 GPU · GPU 云 6 家 | 策展集与正文提到的型号没有脱节 ⇒ 本批的 token 映射不会一落地就过期 |
| 上游刷新机制 | `scripts/sync-pricing.mjs` 只写 `data.llm` + `lastUpdated` | **LLM 单价每周变**（最需要派生）；图片 / 训练 / GPU 段是人工策展（也要派生，但变化频率低） |
| 法规 / 搜索算法 / 关键库 / 竞品 | 本批只动正文与守卫，不碰结构与渲染 | 无需调整方向的信号 |

## 用户拍板（2026-12-24，问卷三题全 A）

1. **判据** —— A：严格按批次 5 在 deepseek 那篇已定的先例（不新增 token 种类、不开白名单）。
2. **ai-training 规模表成本列** —— A：改写成公式，口径统一。
3. **范围** —— A：一次做完 5 个工具 / 10 个文件（台账 `tool-prose` 层 **6 → 16 条**）。

## 三类数字的判据（本批「另设计」的部分）

| 类 | 例子 | 处置 |
| --- | --- | --- |
| ① **数据集直接拥有** | `$3.00` 每 1M 输入价 · `$0.10/GB` · `$0.08` 每张图 · `$3.50/hr` | **现成 token** |
| ② **单项可直接算** | `$0.006/req` = 2000 × 输入价 · `$80/mo` = 1000 × 单张价 · `$18.75/mo` = 3000 次混合负载 | **能算的 token**（`liveCostIn` / `liveCostOut` / `liveImageMonthly` / `liveMonthlyAt` …）⇒ **具体数字全部保留** |
| ③ **复合算式 / 倍率声明** | `$0.0186/req` = 两项相加 · `$279/mo` = 缓存后的月支出 · `5× cheaper` | **改写成「live 部件的算式」或文字描述** ⇒ 算出来的那个数**从正文里消失**（与 deepseek 走读第 2 / 4 步同形） |

**为什么 ③ 不新增 token 种类**：`live*` token 要能算 ③，实现里就必须烧进第二套编辑场景常量（缓存命中 800/1200 token、15000 次/月、8×A100 …）⇒ 判据与实现同源的风险又回来了。批次 5 的先例已经证明「公式 + live 部件」既不失真也不漂。

## 已定稿的写法形状（照抄批次 5 已上线的 Gemini / DeepSeek 正文）

批次 5 的 Gemini / DeepSeek 两篇**已经用这套形状上线并被守卫锁住** ⇒ 本批照抄，不要另创格式：

```
1. `Input cost` (no cache) = (1,000 / 1M) × {{liveIn:MODEL}} = **{{liveCostIn:MODEL|1000}}/req**
2. `With caching`: uncached 400 × {{liveIn:MODEL}} + cached 600 × {{liveIn:MODEL}} × 0.02 ⇒ **{{liveCostIn:MODEL|400}} + {{liveCostIn:MODEL|600}} × 0.02** input per request
3. `Output cost` = (500 / 1M) × {{liveOut:MODEL}} = **{{liveCostOut:MODEL|500}}/req**
4. `CostPerReq` = the cached input from step 2 plus the output cost from step 3
5. `MonthlyCost` without cache = **{{liveMonthlyAt:MODEL|15000}}/mo** (500 reqs/day × 30 days; the cached input from step 2 lowers it further)
6. `Batch mode` = {{liveBatchIn:MODEL}} / {{liveBatchOut:MODEL}} per 1M tokens
```

**第 4 步不写合计数、第 5 步必须带「without cache」限定语、第 6 步只给批价不给月费总额** —— 这三条是批次 5 已经过的形态，守卫与维护者都熟悉。

⚠️ **`liveMonthlyAt` 的场景是固定的 1,000 输入 + 500 输出**（`SCENARIO`）⇒ 走读场景**必须对齐到 1,000 / 500**，否则月成本 token 与走读自相矛盾。

## token 词汇表（全部**实测值**，照抄即可）

```
{{liveIn:anthropic/claude-sonnet-4-6}}                => $3.00
{{liveOut:anthropic/claude-sonnet-4-6}}               => $15.00
{{liveCostIn:anthropic/claude-sonnet-4-6|2000}}       => $0.006
{{liveCostOut:anthropic/claude-sonnet-4-6|1000}}      => $0.015
{{liveCostIn:anthropic/claude-sonnet-4-6|400}}        => $0.0012
{{liveCostIn:anthropic/claude-sonnet-4-6|600}}        => $0.0018
{{liveMonthlyAt:anthropic/claude-sonnet-4-6|15000}}   => $157.50
{{liveBatchIn:anthropic/claude-sonnet-4-6}}           => $1.50
{{liveBatchOut:anthropic/claude-sonnet-4-6}}          => $7.50
{{livePopularModelCount:anthropic}}                   => 13
{{liveIn:openai/gpt-5}}                               => $1.25
{{liveOut:openai/gpt-5}}                              => $10.00
{{liveCostIn:openai/gpt-5|1000}}                      => $0.00125
{{liveCostOut:openai/gpt-5|500}}                      => $0.005
{{liveMonthlyAt:openai/gpt-5|3000}}                   => $18.75
{{liveMonthlyAt:openai/gpt-5-mini|3000}}              => $3.75
{{live:openai/gpt-5-mini}}                            => $0.25 / $2.00
{{liveShareMix:openai/gpt-5-mini|openai/gpt-5}}       => 20%
{{liveRatioIn:openai/gpt-5-mini|openai/gpt-5}}        => 5
{{livePopularModelCount:openai}}                      => 18
{{liveGpuStoragePerGB}}                               => $0.10
{{liveGpuEgressPerGB}}                                => $0.08
{{liveGpuMonthly:lambdalabs|A100|reserved|4|24}}      => $2,851.20
{{liveImagePerImageTrim:dalle-4}}                     => $0.12
{{liveImagePerImageTrim:dalle-3}}                     => $0.08
{{liveImagePerImageTrim:stable-diffusion-4}}          => $0.003
{{liveImagePerImageTrim:ideogram-3}}                  => $0.04
{{liveImagePerImageTrim:flux-pro}}                    => $0.05
{{liveImageMonthly:dalle-3|1000}}                     => $80.00
{{liveImageMonthly:dalle-4|1000}}                     => $120.00
{{liveImageMonthly:stable-diffusion-4|1000}}          => $3.00
{{liveImageMonthly:ideogram-3|1000}}                  => $40.00
{{liveImageSubRange:midjourney-v7}}                   => $10-$120/mo
{{liveImageSubTier:midjourney-v7|0}}                  => $10
{{liveImageSubTier:midjourney-v7|1}}                  => $30
{{liveImageSubRange:leonardo}}                        => $12-$49/mo
{{liveImageSubTier:leonardo|0}}                       => $12
{{liveImageSubTier:leonardo|1}}                       => $29
{{liveImageCheapest:stable-diffusion-4}}              => SD 4 (API)
{{liveTrainingGpuRate:H200-141GB}}                    => $3.50
{{liveTrainingGpuRate:H100-80GB}}                     => $2.50
{{liveTrainingGpuRate:A100-80GB}}                     => $1.50
{{liveTrainingGpuRate:L40S-48GB}}                     => $0.80
{{liveTrainingGpuRate:RTX-6000}}                      => $0.50
{{liveTrainingStorage}}                               => $0.10
{{liveTrainingDataProcess}}                           => $1.50
{{liveTrainingGpuCost:H100-80GB|8.4|2}}               => $42.00
```

⚠️ **两个坑**：
- `{{liveBatchIn:anthropic/claude-sonnet-4-5}}` **抛错**（该型号没有批价）⇒ Claude 一律用 `claude-sonnet-4-6`。
- `{{liveName:anthropic/*}}` 渲染成 "Claude Opus 48" / "Claude Sonnet 46"（数据集显示名缺小数点）⇒ **Claude 正文的手写型号名不要换成 liveName**，型号名不是价格，可以手写；只有**数量**必须走 token。

## 逐工具落点

### claude（`solopreneur-claude-api-cost-calculator.md` + `.zh.md`）

- 「7 Anthropic Claude models」/「7 个 Anthropic Claude 模型」⇒ `{{livePopularModelCount:anthropic}}`（真实 **13** ⇒ 正文现在写错）
  - **型号枚举要同步**：现役 13 个 = Fable 5 / Opus 5.5 / Sonnet 5.5 / Haiku 5.5 / Opus 5 / Sonnet 5 / Mythos 5 / Opus 4.8 / Sonnet 4.6 / Haiku 4.5 / Opus 4.1 / Haiku 3.5 / Haiku 3。正文不能「声称 13 个却只列 7 个」⇒ **按现役 13 个列全**（型号名手写，不用 liveName）。
- 走读场景**对齐到 1,000 输入 / 500 输出 / 500 reqs/day**（现为 2,000/1,000 ⇒ 与 `liveMonthlyAt` 场景不一致）
- 第 1 步 ⇒ `(1,000 / 1M) × {{liveIn:anthropic/claude-sonnet-4-6}} = **{{liveCostIn:anthropic/claude-sonnet-4-6|1000}}/req**`
- 第 2 步 ⇒ `(500 / 1M) × {{liveOut:anthropic/claude-sonnet-4-6}} = **{{liveCostOut:anthropic/claude-sonnet-4-6|500}}/req**`
- 第 3 步（缓存，60% 命中 ⇒ 未命中 400 / 命中 600）⇒ `uncached 400 × {{liveIn:...}} + miss 400 × {{liveIn:...}} × 1.25 + hit 600 × {{liveIn:...}} × 0.1` 形态，**合计数删掉**
- 第 4 步 `CostPerReq` ⇒ 文字化（`the cached input from step 3 plus the output cost from step 2`）
- 第 5 步 `MonthlyCost` ⇒ `{{liveMonthlyAt:anthropic/claude-sonnet-4-6|15000}}/mo`（500 reqs/day × 30 days），**必须带「without cache」限定语**
- 第 6 步 `Batch pricing` ⇒ `{{liveBatchIn:anthropic/claude-sonnet-4-6}} / {{liveBatchOut:anthropic/claude-sonnet-4-6}}` per 1M tokens，**不写月费总额**

### openai（`solopreneur-openai-token-calculator.md` + `.zh.md`）

- 「14 OpenAI models」/「14 个 OpenAI 模型」⇒ `{{livePopularModelCount:openai}}`（真实 **18** ⇒ 正文现在写错）
  - **型号枚举要同步**：现役 18 个 = GPT-6.1 Sol / 6 Astra / 6 Sol / 6 Luna / 5.5 / 5.2 / 5 / 5 Mini / 5 Nano / 4.1 / 4.1 Mini / 4.1 Nano / o3 / o4-mini / 4o / 4o-mini / 4 Turbo / 3.5 Turbo（现枚举只到 14 个）。
- 走读 1 / 2 步 ⇒ `{{liveIn:openai/gpt-5}}` + `{{liveCostIn:openai/gpt-5|1000}}` / `{{liveOut:openai/gpt-5}}` + `{{liveCostOut:openai/gpt-5|500}}`（场景已是 1,000/500 ✔）
- 第 3 步 `CostPerReq` ⇒ 文字化（合计数删掉）
- 第 4 步 ⇒ `{{liveMonthlyAt:openai/gpt-5|3000}}/mo`（100 reqs/day × 30 days）；**年化改成「× 12 个月」**（不写 `$225/yr`）
- 第 5 步 `Batch pricing` ⇒ `{{liveBatchIn:openai/gpt-5}} / {{liveBatchOut:openai/gpt-5}}`，**不写月费总额**
- 第 6 步 ⇒ `{{live:openai/gpt-5-mini}}` + `{{liveMonthlyAt:openai/gpt-5-mini|3000}}/mo` + 倍率改用 `{{liveShareMix:openai/gpt-5-mini|openai/gpt-5}}`（20% ⇒ 「one-fifth of GPT-5」）
- ⚠️ **zh 版多一句**：「微调（fine-tuning）按 $25/百万输入 token 单独计费」⇒ 数据集**没有**微调训练价字段、无对应 token ⇒ **删掉金额**，改成定性表述（训练 token 单独计费、本工具不建模）。en 版没有这句，不用加。

### gpu（`solopreneur-gpu-cloud-cost-calculator.md` + `.zh.md`）—— **P161 已 token 化过（49 个 token）**，只剩 11 处

- `$0.10/GB/month SSD` ⇒ `{{liveGpuStoragePerGB}}`；`$0.08/GB` ⇒ `{{liveGpuEgressPerGB}}`
- `StorageMonthly = StorageGB × $0.10` ⇒ `StorageGB × {{liveGpuStoragePerGB}}`；`EgressMonthly = 50 × $0.08` ⇒ `50 × {{liveGpuEgressPerGB}}`
- `500 GB × $0.10/GB = $50/mo` ⇒ **公式**：`500 GB × {{liveGpuStoragePerGB}}/GB`（**合计数删掉**）
- `50 GB × $0.08/GB = $4/mo` ⇒ **公式**：`50 GB × {{liveGpuEgressPerGB}}/GB`（合计数删掉）
- `= {{liveGpuMonthly:lambdalabs|A100|reserved|4|24}} + $50 + $4 = $2,905.20/mo` ⇒ **公式**：`= {{liveGpuMonthly:lambdalabs|A100|reserved|4|24}} + 500 GB × {{liveGpuStoragePerGB}}/GB + 50 GB × {{liveGpuEgressPerGB}}/GB`（总额删掉）
- ⚠️ **「~$120K A100 hardware」也要改成定性表述**（自带购摊销的锚点是那个被删掉的总额 ⇒ 总额没了这句就悬空）⇒ 写成「远低于自购同等 A100 集群的 3 年摊销成本」之类，**不写金额**。

### ai-image（`solopreneur-ai-image-cost-calculator.md` + `.zh.md`）

- 首段与表格的单价 ⇒ `{{liveImagePerImageTrim:<provider>}}`（dalle-4 / dalle-3 / stable-diffusion-4 / ideogram-3 / flux-pro）
- 订阅区间 ⇒ `{{liveImageSubRange:midjourney-v7}}` / `{{liveImageSubRange:leonardo}}`；档位价 ⇒ `{{liveImageSubTier:midjourney-v7|0}}` / `|1` / `{{liveImageSubTier:leonardo|0}}` / `|1`
- 走读 1 / 2 / 4 / 5 步 ⇒ `{{liveImageMonthly:dalle-3|1000}}` / `{{liveImageMonthly:dalle-4|1000}}` / `{{liveImageMonthly:stable-diffusion-4|1000}}` / `{{liveImageMonthly:ideogram-3|1000}}`
- 走读 3 / 6 步（Midjourney Pro、Leonardo Pro）⇒ `{{liveImageSubTier:midjourney-v7|1}}` / `{{liveImageSubTier:leonardo|1}}`
- ⚠️ **「10× cheaper」是错的**（$0.12 vs $0.003 = **40×**）⇒ 改成事实陈述：`{{liveImageCheapest:stable-diffusion-4}}` 是本表最便宜的一档（**不写倍数**）
- ⚠️ 表格里的 provider key 列（`sd-4 (api)` 等）是标识符不是价格 ⇒ 保留

### ai-training（`solopreneur-ai-training-cost-estimator.md` + `.zh.md`）

- 首段五种 GPU 时薪 ⇒ `{{liveTrainingGpuRate:<H200-141GB|H100-80GB|A100-80GB|L40S-48GB|RTX-6000>}}`
- 存储 ⇒ `{{liveTrainingStorage}}`；数据处理 ⇒ `{{liveTrainingDataProcess}}`
- **规模表成本列（用户拍板 A）**：删掉 `~$300 / ~$600 / ~$17K / ~$69K / ~$322K` 这些预乘总价 ⇒ 改成「GPU 小时数 × GPU 数 × 型号（@ 时薪）」的**公式**；表格标题与脚注要说明总价由计算器给出。
  - ⚠️ 顺带修掉一处**口径不一致**（实测）：7B / 13B 是裸值（25.2 × 8 × $1.50 = $302 ≈ ~$300 ✓），而 70B / 180B 比裸值高 **25%**（1,152 × 8 × $1.50 = $13,824，表里写 ~$17K ⇒ 恰好 ×1.25）⇒ 改写成公式后这个混口径自然消失。
  - 405B 行是 92,160 GPU-hours（128× H200, 720h）⇒ 公式写 `720 h × 128 × {{liveTrainingGpuRate:H200-141GB}}`
- 走读：`GpuCost = 8.4 × 2 × $2.50 = $42` ⇒ `{{liveTrainingGpuCost:H100-80GB|8.4|2}}`；`StorageCost = 50 × $0.10 × 0.023 ≈ $0.12` ⇒ **公式**（`50 GB × {{liveTrainingStorage}}/GB × 0.023 mo`，合计数删掉）
- **数据处理 `$20`** ⇒ 改成「50 GB × {{liveTrainingDataProcess}}/GB」（数据集体积沿用云存储的 50 GB，**明确标成编辑假设**），**不写美元总额**
- **`TotalCost` ⇒ 文字化**（把第 3/5 步与数据处理加起来），**合计数删掉**；**「under $65」也要删**（它也是被守卫的价格形态）
- 「5 个模型规模」是**编辑假设**（7B/13B/70B/180B/405B）⇒ 不是型号数量声明 ⇒ 保留原措辞即可（守卫 zh 正则的否定前瞻 `(?!\s*规模)` 已放行它）。

## 守卫与台账的改动（**已完成**，workers 不要动）

- `tests/tool-prose-live-price-guard.test.ts`
  - `MANAGED` 6 → **16** 个文件；`PAIRS` 3 → **8** 对
  - `EXPECTED_MODELS` 增加 claude（**`anthropic/claude-sonnet-4-6`**）与 openai（`openai/gpt-5`、`openai/gpt-5-mini`）
  - 新增**分段断言**（gpu / image / training 的价不在 LLM 段 ⇒ 不能用 LLM 那套判据）：`SEGMENT_PRICES` 表（gpu 存储/出网、image 5 个 provider、training 5 种 GPU + 存储 + 数据处理）
  - `REQUIRED_TOKENS` 增加 `{{livePopularModelCount:anthropic}}` / `{{livePopularModelCount:openai}}`
  - `MIN_TOKENS` 逐文件下限（claude/openai 8、ai-image 16、ai-training 12，其余 15）
  - `COUNT_PHRASE_RE` 的 zh 形态加了否定前瞻 `(?!\s*规模)`（放行「N 个模型规模」）
- `src/data/price-claim-surface-ledger.ts`：`tool-prose` 层 6 → **16** 条（台账总计 35 → **45** 条），欠账说明改成「批次 7 已结清、覆盖全部 8 个 AI 成本工具」
- `tests/scripts/p168b7-tool-prose-check.ts`（**新建入库存档**）：逐文件体检（剩余手写单价 + 行号、token 数与种类、未解析 token、en/zh 种类一致性）
- `tests/price-claim-surface-ledger-guard.test.ts`：期望清单 **35 → 45** 条（新增 10 条 tool-prose 入口）

## 本批**顺带修掉**的既有守卫（P161 GPU 守卫 · 3 条红）

改动 GPU 正文会弄坏 P161 守卫 —— 属于「任务必须触及的部分」，不能只改自己那半：

| 失败 | 原因 | 修法 |
| --- | --- | --- |
| 白名单腐烂 **10 条** | `$0.10` / `$0.08` / `$50` / `$4` / `$2,905.20/mo`（+ zh 同款）在 GPU 内容里**已不存在** | **删掉白名单**（不是把句子找回来）⇒ ⭐ 删掉之后**判据变严** |
| 走读合计数断言 | 守卫要求正文出现 `$2,905.20/mo`，而按判据③合计数已从正文消失 | 改成核对「三个部件的**渲染值**相加 == 独立重算的总额」⇒ **覆盖没丢，判据跟上新形态** |
| 两个新 token 未钉住 | `liveGpuStoragePerGB` / `liveGpuEgressPerGB` 不在 `PINNED_GPU_TOKEN_KINDS` | 补进钉死清单 + 期望值**从数据集现值派生** |

## 刷新模拟台子的扩展

`tests/scripts/p168b6-guard-refresh-simulation.mjs` 新增 `BATCH7_GUARDS`（tool-prose / 台账 / GPU 守卫）⇒ 纳入**正向**阶段（①②④⑥ 都必须全绿）⇒ 本批守卫也拿到「**刷完还绿**」的证据。
⚠️ **不进负对照**：批次 7 的 tool-prose 守卫在批次 5 引入时就**已经是派生的** ⇒ 它的「旧版」也是绿的 ⇒ 放进负对照会让台子自己变红 ⇒ 正向 / 负对照分成两组。


## 验收

1. `node --import tsx --test tests/tool-prose-live-price-guard.test.ts` ⇒ 全绿（**16 个文件**）
2. `node --import tsx --test tests/price-claim-surface-ledger-guard.test.ts` ⇒ 全绿（台账 **16 条**双向对账）
3. `node --import tsx tests/scripts/p168b6-derive-crosscheck.ts` ⇒ 零分歧（未新增 token 种类 ⇒ 46 token 仍是 46）
4. `& node_modules/.bin/tsc.cmd --noEmit` ⇒ exit 0
5. `pnpm exec astro build` ⇒ 无未解析 token；页面价格 = 数据集现值（抽查 dist）
6. 全量套件：`$env:CI='true'; $env:RUN_BUILD_TESTS='1'; pnpm test:unit` ⇒ 11 批 `# fail 0`
7. 变异验证：把某处 token 换回手写数字 ⇒ 守卫必须报红

## 评审收口（2026-12-28 · 独立代码评审的逐条落地）

批次 7 主体提交（`1beb5d9`）后做了一次**独立代码评审**（read-only verifier）⇒ 结论：**无 Critical** · 3 条 Important · 5 条 Minor ⇒ 本节记录**逐条修法**。

### Important

| 编号 | 评审意见 | 修法 | 判据落在哪 |
| --- | --- | --- | --- |
| **I-1** | 走读场景的 **payload** 无人看守 ⇒ 把 `{{liveMonthlyAt:anthropic/claude-sonnet-4-6|15000}}` 改成 `|500`，渲染出的月成本随之变小，而**所有价格断言仍然成立** ⇒ 守卫全绿 | 新增「场景 token 的 payload 钉死」断言（`SCENARIO_TOKENS`） | 期望值是**多重集**（出现次数也算数）⇒ 少写一处走读也红；⚠️ payload 是**编辑决策**、可以钉（数据集会刷新、场景不会），与「价格绝不许钉」不冲突 |
| **I-2** | ai-training 规模表把「每卡 GPU 小时」与「卡数」并成一列 ⇒ 用户会读成总 GPU 小时 | 拆成两列（GPU 小时 / 卡数），列名与脚注同步改 | 脚注不再声称「每行合计就是计算器的返回值」（**范围声明必须等于事实**） |
| **I-3** | 台账守卫的**反向扫描清单**只列批次 5 的 6 个工具文件 ⇒ 批次 7 这 10 个文件**漏登记也照样绿** | 清单补齐 10 个文件 | 与「期望入口清单」双向对账（漏一条 / 多一条都红） |

### Minor

| 编号 | 评审意见 | 修法 |
| --- | --- | --- |
| **M-1** | 台账守卫的用例标题写着「35 个入口」，实际 45 | 改 45 |
| **M-2** | openai 正文硬写「约五分之一」（倍率硬写） | 删掉，只留派生百分比 |
| **M-3** | gpu 正文「等价于自购集群」是**没有数字支撑的等价断言** | 改成比较建议（去和 3 年摊销成本比） |
| **M-4** | 「7 家供应商」/「5 种 GPU」是**手写数量**，无人看守 | 新增两条判据：① 数量声明 == 数据集现值 ② **正文引用到的 key 集合 == 数据集的 key 集合** ⇒ 「声称覆盖 N 个」= 「真的覆盖 N 个」 |
| **M-5** | CHANGELOG 写「刷新模拟 6 阶段全过」却列了 ①–⑦ | 改成「7 阶段（①–⑦）」 |

### 顺手修掉的台子自身缺陷（实测踩到）

刷新模拟的「⑦ 还原数据集」在 Windows 上会撞上 `astro build` 子进程的文件锁（`writeFileSync` 抛 `UNKNOWN`）⇒ **台子崩在还原上 = 仓库停在「模拟过的价格」上**（实测：`gpt-5` 输入价停在 `$1.30` 的模拟值）⇒ 写数据集改成**带重试**（10 次 × 300ms）⇒ 台子的不变量（「跑完仓库与跑之前完全一样」）重新成立。⚠ 这也说明**验收工具自己也得被验收** —— 崩掉的台子比红的守卫更危险：它会**u9759默留下脏仓库**（只有人手动看 `git status` 才发现）。

### 评审之外查到的真根因（R4）

评审把 `{{liveName:anthropic/*}}` 渲染成 "Claude Sonnet 46" 记在 `src/lib/live-price.ts` 头上 —— **实测根因不在那里**：实现只是 `String(model.name ?? key)` 照抄，**数据集的 `name` 字段本身缺小数点**（上游源的命名规范化把 '.' 吃掉了：`Claude Opus 48` / `Claude 3Opus`）⇒ 本地改会被周更 bot 覆盖 ⇒ **登记为上游数据欠账**，不做本地补丁（批次 7 的 Claude 正文因此保留**手写型号名**、不引用 `{{liveName:anthropic/*}}`）。

### 登记为欠账（本轮不做）

1. `MANAGED` / `priceFiles` / `EXPECTED_SURFACE_IDS` 三张**硬编码清单**应由内容集合派生（`src/data/tools/`（`index.ts` 汇总各分类的 tools 集合，每个条目带 `slug`）已有可派生的清单）—— 更大的重构，单独排。
2. P161 GPU 守卫的**写死期望值**派生化（`gpu` / `image` / `training` 段是人工策展、bot 只刷 `data.llm` ⇒ **不是周更定时炸弹**）。
3. `{{liveName:anthropic/*}}` 的显示名（上游数据问题，见上）。
4. ai-training 正文的「5 个模型规模」是**引擎预设数**（不在定价数据集里）⇒ 暂无数据源可派生。
5. **工具集合里的描述**（`src/data/tools/ai-cost.ts`）也有同款手写数量（「7 AI image providers」 / 「5 GPU types」 / 「6 cloud providers」）且**无人看守** ⇒ 属于另一个面（工具卡片 / meta），本轮不做。

维度 3 scan: 基于信号 ① **数据集形状**（图片 7 家 / 训练 5 种 GPU ⇒ 新增的数量判据直接按这两个现值派生）② **数据集 `name` 字段**（anthropic 显示名缺小数点 ⇒ 判定 R4 是上游问题而非本地实现问题）③ **上游刷新机制**（bot 只刷 `data.llm` ⇒ 图片 / 训练段的手写数量不会因周更而漂 ⇒ 这两条数量断言**不会**变成 CI 定时炸弹）④ **评审证据**（三条 Important 都有可复现的注入路径 ⇒ 洞是真的）。
