# P168 批次 8 · 工具页「共享外壳去重」实施计划（AdSense 复审就绪度 · 第 2 条）

> **For agentic workers:** 按本计划的任务顺序逐条执行；每条任务自带验收命令。
>
> ⚠️ **本计划已于 2026-12-28 执行完毕。** 执行过程中**测量工具自身修掉了四个真 bug**（见「现状取证」的更正段）⇒
> **本文件里原先记录的「12.29% / 16.86%」「12.6% 线」等数字全部作废**，以「现状取证（更正后）」一节与 `tests/fixtures/p168-template-words/baseline.json` 为准。

**Goal（已按实测更正）:** 把工具页 100 页共用的「外壳文案」去模板化，并把「组内模板词」这个数字变成**可复算 + 有牙**的基线。
⚠️ **原 Goal 写的「降到 12.6% 线以下」是错的**：12.6% 是**分类页**（hub/en）的数（P155 §10.1【C】），不是工具页的红线；
且工具页与分类页**不可用同一个数字互比**（同一套方法实测分类页 = en 6.82% / zh 10.29%）⇒ 工具页的尺必须**自己量、自己钉**。
**实测终值（同一口径）：zh 16.69% → 13.96%、en 11.56% → 8.63%。**

**Architecture:** 三处共享外壳（byline「编辑标准」长文 · CalculatorProse 的 section badge 英文 key · HowToUse 的固定标题）改成**按工具差异化**或**本地化**；测量与判据独立成工具 + 基线快照 + CI 检查（与 P168 的 GSC 快照检查同款）。

**Tech Stack:** Astro 5 · TypeScript · node:test / node --import tsx · GitHub Actions（ci.yml）

## Global Constraints

- ⚠ **红线**：`src/engines/**` 的**语义**不动；Roadmap / Phase 不动；`bing-block-urls.csv` 永不入库。
- ⚠ **范围声明必须等于事实**：本计划里的每个数字都标注口径与来源文件；改完必须复测。
- ⚠ **守卫的期望值不许写死**：模板词基线是**实测快照**（可重钉），不是拍脑袋的常量。
- ⚠ **新增脚本不得带 `.test.ts` 后缀**（否则 `walkTestSuites` 套件计数漂移、meta-守卫变红）⇒ 一律放 `tests/scripts/`。
- ⚠ 验收脚本必须**从仓库根**跑，`src/` 相对路径按仓库根算。
- ⚠ **不新增依赖**；不新增 token 种类。
- 维度 3 scan: 基于信号 ① **AdSense 复审就绪度**（2026-12-22 取证：① 过期价格声明【批次 7 已结清】· ② zh 工具页组内模板词偏高 · ③ 索引率 35.7% 且在下滑）② **本批的实测**（工具页终值 zh 13.96% / en 8.63%；**分类页同法校准 en 6.82% / zh 10.29%** ⇒ 12.6% 是分类页的数）③ **区域归因**（修正口径后：byline 8,111 / chrome 16,866 / faq 3,749 / howto 2,559 / prose 4,246 / form 785 重复 gram ⇒ 共享外壳是主因，不是某几篇正文差）④ **上游机制**（AdSense 有重提间隔 ⇒ 现在提交等于浪费窗口；③ 缺 URL 级清单只能站外取）。

---

## 现状取证（2026-12-28 实测 · ⚠️ **口径已更正**）

> ⚠️⚠️ **本节原先的数字全部作废。** 原记录「en 12.29% / zh 16.86%」是用**有 bug 的口径**测出来的（测量脚本当时没入库）。
> 把测量工具入库后**修掉了四个真 bug**（每个都让数字虚高）：
>
> | # | bug | 后果 |
> | --- | --- | --- |
> | ① | 闭合标签 `</p>` 没被剥掉（正则要求 `<` 后紧跟字母） | 分词器把 `p`/`div`/`section`/`span` 当成正文词（虚高最狠的一条） |
> | ② | HTML 注释没被剥掉 | 源码注释（`<ol>`、步骤说明…）被当成可见正文 |
> | ③ | 标签剥离没处理属性值里的 `>` | `data-calc-output-raw` 的残留被当成正文 |
> | ④ | 口径 B 用「各区域文本拼起来」当正文 | 造出**页面上并不存在的相邻关系**（表单「生成」按钮 ↔ HowToUse 标题，而真页面上隔着整段正文） |
>
> ⇒ **修正后的口径定义**：

| 口径 | 样本 | 组内模板词定义 |
| --- | --- | --- |
| **B**（对外口径） | 渲染页 `<main>` **整页原文**（按文档顺序） | 出现在 **≥2 个页面**里的 5-gram 占全部 5-gram 的份额 |
| **A**（诊断口径） | 正文源 `src/content/tools/*.md` | 同上（各自宇宙） |

**更正后的实测（改前 / 改后，同一口径）**：

| 指标 | en 改前 | en 改后 | zh 改前 | zh 改后 |
| --- | --- | --- | --- | --- |
| 口径 B 组内模板词 | 11.56% | **8.63%** | 16.69% | **13.96%** |
| 口径 B per-page 最差 | 27.6% | **24.2%** | 35.8% | **32.8%** |
| 口径 B per-page > 5% 的页数 | 100 / 100 | 96 / 100 | 100 / 100 | 100 / 100 |
| 口径 A 组内模板词 | 3.74% | 3.74% | 7.64% | 7.64% |

⚠️ **与 2026-12-22 记录的 en 12.27% / zh 16.84% 不可直接对账**（那个数用的是有 bug 的口径）⇒ 本批在 CHANGELOG 里显式说明。

**区域归因（zh · 口径B · 重复 gram 数）**：chrome **16,866** · byline **8,111** · prose **4,246** · faq **3,749** · howto **2,559** · form **785** · toolbar **200**。

| 指标 | en | zh |
| --- | --- | --- |
| 口径 B 组内模板词 | **12.29%**（记录 12.27%） | **16.86%**（记录 16.84%） |
| 口径 B per-page 中位 | 12.04% | 16.85% |
| 口径 B per-page > 5% 的页数 | 100 / 100 | 100 / 100 |
| 口径 B per-page > 10% 的页数 | 77 | 100 |
| 口径 A 组内模板词 | 3.74% | 7.64% |

**区域归因（zh · 口径B）**：byline「编辑标准」块 ≈ **35%** 的重复量 · chrome（HowToUse 标题 / FAQ 标题 / hero 等）≈ **49%** · prose 共用句 ≈ 9% · 表单与结果卡 UI 文案 ≈ 1.7%（**收益低 ⇒ 本批不做**）· enterprise toolbar 0.4%（体量小 ⇒ 不做）。

**三个具体缺陷**（都有源文件）：

| # | 缺陷 | 源文件 | 影响 |
| --- | --- | --- | --- |
| D1 | 工具页 byline 直接输出 `EDITORIAL.bio[lang]`（同一段 E-E-A-T 长文 × 100 页） | `src/pages/[lang]/[slug].astro:1467` | zh 35% / en 42% 的重复量；且该长文的完整版**已在** `/about#editorial-standards` ⇒ 工具页那份是冗余副本 |
| D2 | CalculatorProse 的 section badge 直接输出**英文 section key**（`intro`/`methodology`/`limitations`/`example`/`assumptions`） | `src/components/CalculatorProse.astro:288` | 5 个英文词 × 100 页 × 2 语；**zh 页上是中英混排**（实测 43×「methodology 我们使用的 v3 标准公式」） |
| D3 | HowToUse 的标题是固定 locale 串「如何使用此工具」/「How to Use This Tool」 | `src/components/HowToUse.astro:9` + locale | 标题 × 100 页 |

**残留项**：49 个 zh md + 22 个 en md 里同一句引导语「我们使用的 v3 标准公式：」/「The v3 standard formula we use:」⇒ 引导句相同、公式不同（≈ prose 重复量的 1/3）。

---

## 任务

### T1 · 测量工具 + 基线 + 检查脚本 + CI 接线

**Files:**
- Create `tests/scripts/p168-tool-page-template-words.mjs` — 测量：口径 A/B × en/zh 的组内比例、per-page 分布、区域归因、top 重复 5-gram
- Create `tests/fixtures/p168-template-words/baseline.json` — 实测基线（组内比例 + per-page 最差值 + 重复量分解）
- Create `tests/scripts/p168-template-words-check.mjs` — 重算并比对：① 组内比例不得劣于基线（容差 0.3pp）② per-page 不得超过基线里的上限 ③ 当前值优于基线时打印「可重钉基线」④ **基线披露守卫**（`CHANGELOG.md` 里必须有一行与基线文件逐字一致的「基线指纹」）
  ⚠️ **收尾时更正**：③ 的「优于」阈值**不能取带余量的上限**（否则永远为真 ⇒ 每次 CI 都误报）⇒ 基线每口径存**两个数**：`perPageMax`（红线）/ `perPageMeasured`（重钉时的实测值，判「变好」用它）；两个数**都进指纹**
- Create `tests/scripts/p168-template-words-negative-control.mjs` — 负对照台子：A 收紧基线 / B 删产物页 / C 放松基线 / D 绕过口 / **E 改实测值字段（须留痕）** / **F 提示阈值接实测值（应绿且提示重钉）** / P 正对照（各自断言退出码 + 报错文案 + 还原后 baseline 与 CHANGELOG 双文件 sha256 逐字节一致 + 起点自检「守卫绿且无误报」）
- Modify `.github/workflows/ci.yml` — 在 `p168-gsc-snapshot-check.mjs` 那一步旁边加一行同款调用

**Interfaces:**
- 测量脚本导出 `measure() => { langs: { en: { A, B, perPage, regions }, zh: { ... } } }`，同时 `--json` 打印 JSON
- 检查脚本读 `tests/fixtures/p168-template-words/baseline.json`，任何一条不达标 ⇒ exit 1

**验收:** `node tests/scripts/p168-tool-page-template-words.mjs` 输出与本计划取证表一致；`node tests/scripts/p168-template-words-check.mjs` exit 0。

### T2 · byline 去模板化（D1）

**Files:**
- Modify `src/data/editorial.ts` — 新增 `editorialStatementFor(lang, { title, sourceNames, reviewedAt })`：拼出**每页一句**的审核声明（含该工具自己的来源名与复核日期 + 指向 `/{lang}/about/#editorial-standards` 的链接文案）；**不删** `EDITORIAL.bio`（about 页与 JSON-LD 继续用）
- Modify `src/pages/[lang]/[slug].astro:1462-1477` — `bio: EDITORIAL.bio[lang]` ⇒ `bio: editorialStatementFor(lang, { title: toolMeta.title, sourceNames: proseFirstSourcesRich.map(s => s.name), reviewedAt: proseFirstDataReviewedAt })`

**约束:** `EeatTrustBlock` 的接口注释写明 `bio` 是「1 sentence preview」⇒ 这次改动是**让调用方回到组件自己的契约**。JSON-LD 里的 `EDITORIAL.bio` **保持不变**（那是站点级作者 bio，schema.org 语义正确）。

**验收:** 构建后 `dist/{en,zh}/<tool>/index.html` 的 byline 段落**逐页不同**（抽 3 个工具互相比对）。

### T3 · section badge 本地化（D2）

**Files:**
- Modify `src/components/CalculatorProse.astro:288` — `{section}` ⇒ 本地化标签（新增 `src/i18n/locales/{en,zh}.json` 的 `prose.section.*` 五个键：en = Introduction / Methodology / Limitations / Worked Example / Assumptions；zh = 概述 / 方法论 / 局限性 / 示例 / 假设）

**验收:** zh 页不再出现英文 `methodology` / `limitations` 等 badge；en 页显示英文标签；跑既有 i18n 守卫确认无新增欠账。

### T4 · HowToUse 标题带工具名（D3）

**Files:**
- Modify `src/components/HowToUse.astro` — 加可选 prop `title?: string`，缺省回落 `t('how_to_use.title', lang)`
- Modify 工具页调用处 — 传**短名**（`tools.<slug>.shortTitle`，缺键回落长名，照抄 seoTitle 的判等写法）
  ⚠️ **用 shortTitle 不用 toolTitle**：toolTitle 带整段 SEO 后缀（「MRR 计算器 — 免费追踪新增、流失与扩展（2026）」）
  ⇒ 标题又长又带年份；shortTitle 100 个互不相同 ⇒ 仍是逐页独有文本，不增加组内模板词。
- 新增两个 locale 键：`how_to_use.title_with_tool`（en = `How to use the {tool}`；zh = `如何使用 {tool}`）

**验收:** 100 个工具页的 HowToUse 标题互不相同；缺工具名时回落旧标题。

### T5 · 复测 + 重钉基线 + 落定上限

- 跑 T1 的测量脚本 ⇒ **把基线重钉到本批改动后的实测值**（重钉是显式动作，写进 CHANGELOG）
- per-page 写进基线**两个数**：`perPageMax` = 新实测的最差值 + 2pp 余量（红线）、`perPageMeasured` = 新实测的最差值（判「变好」的阈值）
- ⚠️ **本条的「12.6%」触发条件作废** —— 12.6% 是分类页的数，工具页没有这条线（见文首更正）。
  ⇒ T6 的触发条件改为「**按实测性价比判断**」：prose 区总共只有 4,246 重复 gram，
  T6 全部做掉也只降约 **0.2pp** ⇒ 性价比低 ⇒ **本批不做，登记为欠账**（user 2026-12-28 已拍板）。

### T6 · （条件）71 处引导句去重

**触发条件:** T5 复测后 zh 口径 B > 12.6%。

- 49 个 `*.zh.md`：`我们使用的 v3 标准公式：` ⇒ `<该工具指标名> 的 v3 标准公式：`
- 22 个 `*.md`：`The v3 standard formula we use:` ⇒ `The v3 standard formula for <tool>:`
- 指标名取自该 md 自身的标题（不得臆造）
- 改完逐文件 diff 复核（不得出现语法破损）

### T7 · 文档

- `CHANGELOG.md`：新块「批次 8 · 工具页共享外壳去重（AdSense 复审就绪度 · 第 2 条）」+ 验收实测数字
- `AGENTS.md`：新增一条 P168 note（批次 8）
- 本计划文档登记进 `docs/superpowers/plans/INDEX.md`（Section 9 计数 55→56、目录文件总数 126→127）

---

## 验收清单（执行后的实际结果）

1. 相关守卫全绿（文档新鲜度 / 不变量 / i18n 相关）—— ✅
2. `& node_modules/.bin/tsc.cmd --noEmit` exit 0 —— ✅
3. `pnpm exec astro build` ⇒ 438 页；产物里 byline 逐页不同、badge 无英文 key、zh 页 reviewer chip 已本地化 —— ✅
4. `node tests/scripts/p168-tool-page-template-words.mjs` ⇒ 数字可复算，与基线一致 —— ✅（zh B 13.96% / en B 8.63%）
5. `node tests/scripts/p168-template-words-check.mjs` exit 0 —— ✅
   **负对照四条 + 正对照，全部精确断言（退出码 + 报错文案）+ 还原后 sha256 逐字节一致**：
   - **A 收紧基线**（zh B 13.96% → 1.0%）⇒ exit 1，报「模板句回流了」
   - **B 删一个产物页**（`dist/zh/solopreneur-mrr-calculator/index.html`）⇒ exit 1，报「产物页数 99 ≠ 基线期望 100」
   - **C 放松基线**（zh B → 99.9%）⇒ exit 1，报「没有与基线文件逐字一致的基线指纹」
   ⚠️ **C 这条是本批补的**：棘轮只拦「变差」，不拦「基线被改大」⇒ 那是个后门
   ⇒ 加**基线披露守卫**（`CHANGELOG.md` 里必须有一行**与基线文件逐字一致的「基线指纹」** ⇒ 放松基线必须同时改这一行 ⇒ 必然留痕）。
   ⚠️ 负对照的**方向**必须是「**收紧**基线」，不是「改大」—— 改大反而是**放松**，守卫不报红是设计如此。
   - **D 绕过口**（zh B → 8.63%，即 CHANGELOG 里已有的 en 口径 B 值）⇒ exit 1 ⇒ 「逐个数字查」的判据被这条封死。
   - **P 正对照**：还原后 exit 0。台子另带**起点自检**（守卫当前必须是绿的才开跑 ⇒ 不写死基线数字，因基线会合法重钉）⇒ 不会在错的起点上白跑一轮。
6. 全量套件：`$env:CI='true'; $env:RUN_BUILD_TESTS='1'; pnpm test:unit` ⇒ 11 批 `# fail 0`
7. **页面体积守卫**（`tests/page-size-guard.test.ts`）⇒ 全站 **0 页超 200 KB** —— ⚠️ 本批在这里**踩到过一个真坑**：模板里的说明注释被原样输出到页面（每页多 ~3 KB）⇒ 把 2 个 en 页顶到 202 KB ⇒ 修法 = 模板里一个字不写、说明放 frontmatter（详见 CHANGELOG / AGENTS 的批次 8 note）

## 登记为欠账（本批不做，**已实测定价**）

- **表单 / 结果卡 UI 文案**（zh **785** 重复 gram，约占 2%）⇒ 收益低、风险高（改了会伤可用性）
- **引擎 FAQ 标题措辞**（zh FAQ 区 **3,749** 重复 gram，其中 `what is the difference between` 44×、`有什么区别` 29×）⇒ 在 `src/engines/**` ⇒ **语义改动需 user 拍板**
- **正文引导句**（43 个 zh + 22 个 en 的「我们使用的 v3 标准公式：」）⇒ 属 `src/content/tools/*.md`（非引擎）⇒ 可做，但实测只降约 **0.2pp**（prose 区总共才 5,204 重复 gram）⇒ 性价比低，留作下一批
- **结果卡按钮 / 提交改进建议 / 审计人身份行**（zh 合计约 **2,200** 重复 gram）⇒ **刻意统一的外壳**（信任信号该一致）⇒ 不去重
- **页面体积余量只剩几百字节（既存风险）** —— 本批把 page-size 守卫修绿后实测：全站最大非根页 **204,344 B**（上限 204,800 B）⇒ 余量仅 **456 B**；根因 = **模板注释会进 HTML**（单个工具页 21 条 ≈ 2.5 KB，其中一条 ads.txt 说明 976 B）⇒ 挪进 frontmatter 即可每页瘦 ~2.5 KB。本批不做（与「共享外壳去重」无关）
- **③ 索引率 35.7% 下滑 / 备用网页 +86 / 404 +32** ⇒ 覆盖率导出只给数量、**没有 URL 清单** ⇒ 需站外从 GSC 导出「网页索引报告 → 未编入索引」的 URL 清单才能定位（站外人工步骤）
- `www.forgeflowkit.com` 返回 200（未 301 到非 www）⇒ 修它要动 `src/**`（边缘重定向）⇒ 需 user 拍板
- 分类页那把「per-page > 5%」的尺不适用于工具页（本批另立工具页自己的上限，已落进 `baseline.json`）

---

## 执行记录（2026-12-28）

**user 拍板**：① byline 改成**每页一句针对性审核声明**（用该工具自己的来源/审核人/复核日期 + 链到 `/about#editorial-standards`，长文留在 about 页）② 判据 = **归档测量 + 基线棘轮 + per-page 上限**（不用「逐字比对」，也不用分类页那把 5% 的尺 —— 工具页 100/100 页超 5%）。

**本批实际改了什么**：
- 测量工具 + 棘轮守卫 + 基线快照 + **负对照台子** + CI 接线（**全部入库存档**，文件名不带 `.test.ts`）
- 三处共享外壳去模板化（byline / section badge / HowToUse 标题）
- 顺带修掉四个真缺陷（zh 页英文 reviewer chip；编辑标准链接文案 100× 相同；**836 处 section 的 `aria-label` 仍是英文**（aria-label 覆盖可见文本 ⇒ 中文读屏用户听到的是 `methodology`）；空节文案硬编码英文）
- 测量脚本自身的五个 bug（闭合标签 / HTML 注释 / 属性值里的 `>` / 区域拼接造虚假相邻 / `scopeStats` 用两个长度可能不同的数组取同一批下标 ⇒ 缺页时 slug 全体错位）

**收尾时又修掉一个守卫自身的缺陷**：棘轮守卫**每次 CI 都**报「建议重钉基线」—— 因为 per-page 的基线是「实测 + 2pp 余量」的**上限**，拿它判「变好」永远为真 ⇒ 拆成「上限 / 实测值」两个字段（判变差看上限、判变好看实测值，两个都进指纹）⇒ 红线数值一个没动，误报消失。详见 AGENTS.md 批次 8 note。

**本批的真正收获**：那个从 2026-12-22 起一直被当作事实引用的数字（zh 16.84%），**本身是错的** —— 口径有四个 bug。
⇒ 「先量、再定线」的价值不在于量出一个数，而在于**发现之前那个数不可信**。
