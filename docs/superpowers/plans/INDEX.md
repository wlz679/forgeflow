# Plans Index

> **目录索引** — 所有 implementation plans 按类别分组，按日期升序。
> **Specs:** 参见 `../specs/INDEX.md`（44 个 spec 文件索引）。
> **Excluded:** `pr-body-2026-06-24-audit-polish.md` 是 PR description 模板（非 plan），不在本 INDEX。
> **最后更新:** 2026-12-31（登记 P168 批次 13 实施计划 —— 补复审扫出的盲区 + 更正两处文档算术：⭐⭐⭐ **独立复审（审 `f95f7f3..5ffa099` = 批次 12 的 diff）判 PASS**（产品行为无缺陷；F1/F2/F4/F5/F6 逐条确认修好）⇒ 但扫出 **2 条 Important + 3 条 Minor**：⭐⭐ **I-1** F1 的新推导路径只解析 tier 的「等值部分」⇒ 路由条件变成合取/析取时**活页集合被高估** ⇒ 断言假绿 ⇒ 修法 = **整条** `TOPICS.filter(...)` 参数必须是单条 tier 等值，否则**抛错**；⭐⭐ **I-2** 活页集合的「分类段」仍与期望值同源 ⇒ 路由的 letter 映射改坏时照样绿 ⇒ 修法 = 同时钉住路由的 `categories.find((c) => c.id === topic.letterId)`；⭐⭐ **两个新断言当场有牙**（批次 12 台子新增变异）：**F**（路由 tier 加合取）⇒ 红 2 条 · **G**（路由 letter 映射改坏）⇒ 红 2 条；⚠️ **I-3** POST 断言收窄到「**我们这一层**」（真实 CF Assets 的无尾斜杠行为离线无法确证）；⚠️ **M-1** 手写正则剥注释会**删掉真代码** ⇒ 改用**已装的 typescript 在 AST 层剥**；⭐⭐ **M-2** 743 的分解算术不成立（304+236+126+8+82 = 756）⇒ 混了两个快照 ⇒ 正确 = **303+236+126+8+70 = 743**；⭐⭐ **M-3** 「87.9%」**推导写错（数字对）** ⇒ 真实推导 = **(438 − 53)/438** ⇒ ⚠️ 评审把它判成「未证实」是**误判** ⇒ 又一次「评审结论也要自己复算」；⚠️ **M-4** `src/lib/legacy-redirects.mjs` 头部数字过期 ⇒ 622 / 236 / 188；**维度 3 scan**：平台规则（CF Assets 对无尾斜杠路径的行为 ⇒ 官方文档与社区记录互斥 ⇒ 断言范围必须写清）/ 关键库版本（⚠️ Astro 5 起 `output:'hybrid'` 已移除 ⇒ 升级前重做落点判断）/ 搜索判据（GSC 通行做法 = 301 到规范 URL）/ 新信号（评审：**解析器遇到不认识写法必须响亮失败，不许「尽量解析」** · **存在性断言的每个维度都要与期望值不同源** · **判据的措辞不得强于它证明的**）；不碰 `src/engines/**`、Roadmap/Phase、P155 中间件；Section 9 计数 60→61、目录文件总数 131→132）。
> **上次更新:** 2026-12-30（登记 P168 批次 12 实施计划 —— 补门禁：让「守卫有牙」成立：⭐⭐⭐ **独立代码评审判定 FAIL：产品行为没错，但两条核心声明当时是空话** —— 审 `d7a75f9..f95f7f3` ⇒ 0 环 / 0 两跳 / 48 条目标全部真实存在 / 范围声明与事实相符 ⇒ 但 **F1 恒真式**（活页集合与期望值**共用同一个** `topicPageSuffix()` ⇒ 永不相差 ⇒ tier 一变线上就是 301 → 404）与 **F2 空断言**（mock 的 `env.ASSETS` 对**任意 URL** 都返 200 ⇒「目标页仍 200」证明不了目标存在）两条 major ⇒ **「守卫有牙」与「301 指向 404 必被机器拦住」都不成立** ⇒ 修法 = 活页集合改由**路由源码**推导（三个主题页路由各自的 tier 条件）+ mock 改**照 dist 真实文件**回答并加**负对照** ⇒ 新台子 `tests/scripts/p168b12-guard-teeth-mutation.mjs` 两个变异各自**精确红 1 条**（D tier 1→2 / E 挪走目标页）⇒ 另修 4 条 minor（F3 blog 两跳登记为已知代价 / F4 剥注释 / F5 不吞异常 / F6 `pageMap` 导出断言）+ F8 文档数字更正（872 变体 = 436×2，根页不参与）；⭐⭐⭐ **顺带把「索引率 35.7%」拆开**：未编入 743（**12-17 覆盖率导出自洽分解**）= 备用网页 303 + 404 236 + 重定向 126 + noindex 8 + 已抓取-未收录 70；**12-25 URL 清单**（另一个快照）alternate 304（**297 条是变体**）+ crawledNotIndexed 82（58 条 URL → **53 个不同的活页**）+ notFound 236 ⇒ **页面级真实收录率 ≤ 87.9% = (438 − 53)/438** ⇒ 批次 10/11 的 301 正是收掉变体的动作 ⇒ **不需要动 `src/engines/**`**；⭐⭐⭐ **53 条未收录活页的取证结论**：排除孤儿页 / 薄页 / 重复页 / 技术问题 / 从没进过索引（**53 条里 45 条曾有展示量**）五个解释 ⇒ **唯一有区分度的是语言**（51 en vs 2 zh）⇒ 四条技术路全堵死 ⇒ 需 user 拍板；**维度 3 scan**：CF `_redirects` 只治静态响应 / ⚠️ Astro 5 起 `output:'hybrid'` 已移除 / GSC 通行做法 = 301 到规范 URL（**未收录的 URL 不应 301**）/ 新信号（评审：存在性断言不得与期望值同源 · mock 必须有负对照 · 字符串断言前先剥注释 · `catch` 吞异常 = 把崩溃变成通过）；不碰 `src/engines/**`、Roadmap/Phase、P155 中间件；Section 9 计数 59→60、目录文件总数 130→131）。
> **上次更新:** 2026-12-30（登记 P168 批次 11 实施计划 —— 收掉 25 条旧结构路径（404 → 301）：⭐⭐⭐ **本批最有价值的一句话是「旧 slug 空间 = topic id 空间」** —— 批次 9/10 登记的欠账「25 条旧结构路径，注册表推导不出映射 ⇒ 要做 git 改名史考古」被实测**推翻**：25 条旧 slug **全部**是 `src/data/topics.ts` 的 topic id，且**旧路径的分类段与该 topic 的 `letterId` 对应的 `categories[].slug` 逐条吻合**（两处独立信息对上 ⇒ 不是巧合）⇒ 目标 = `/{lang}/{分类}/{topic.id}-{tier==='comparison' ? 'compare' : 'guide'}/` ⇒ **映射 25/25 确定、零歧义**。⭐⭐ **落点仍是 CF Worker 入口（批次 10 那一层）** —— 旧路径不是预渲染页 ⇒ `app.match` 返回 null ⇒ `env.ASSETS` 直接 404 ⇒ **Astro 中间件不会执行** ⇒ 放中间件就是批次 9 的死代码；新增 `src/lib/legacy-redirects.mjs`（**纯 ESM 唯一真相源** + 逐字节复制进 `dist/_worker.js/`）+ `resolveRedirectTarget` 扩成三段优先级（**旧结构先判** ⇒ 不两跳）+ 集成多复制一行（**wrapper 零改动**）。⭐⭐ **「表不是写死的期望值」** —— 守卫用 **GSC 清单 + 主题注册表**逐条复算：`from` 集合恰好等于清单里的 25 条 · 每条 `to` 按注册表复算 · 每条 `to` 确实存在（**301 指向 404 比 404 更糟**）· `from` 不是活页 · `to` 不成链 · 落在正确的层。⚠️ **一条要更正的定位**：这 25 条**在 git 历史里从未作为路由存在过** ⇒ 是**外链**指向的、我们从未提供过的路径 ⇒ 价值 = 「把硬 404 变成 301 + 回收外链权重」而非抢救历史权重。⭐ **顺带量到的索引率大头**：已抓取-未编入索引**且页面存在**的 **53** 条 ⇒ 实测**排除了「页面体积」「模板词占比」两个解释** ⇒ **301 修不了**（**已抓取但未收录的 URL 不应 301** —— 那会掩盖真实问题）⇒ 另做取证。**维度 3 scan**：平台规则（CF `_redirects` 只治静态响应）/ 关键库版本（⚠️ Astro 5 起 `output:'hybrid'` 已移除 ⇒ 升级前必须重做落点判断）/ 搜索判据（GSC 通行做法 = 301 到规范 URL；**未收录的 URL 不应 301**）/ 新信号（站内零坏内链 ⇒ 旧结构纯站外来源）；不碰 `src/engines/**`、Roadmap/Phase；Section 9 计数 58→59、目录文件总数 129→130）。
> **上次更新:** 2026-12-29（登记 P168 批次 10 实施计划 —— 把 URL 规范化搬到**真正生效的那一层**（CF Worker 入口）：⭐⭐⭐ **批次 9 的两条 301 一次都没跑过，而守卫是绿的** —— 部署后线上实测 `www` 与「无尾斜杠」两个变体**仍返回 200** ⇒ 根因 = **Astro 中间件对预渲染页根本不执行**（实测：`@astrojs/cloudflare` v10.4.2 的 `createExports.fetch` 拿不到 routeData 就直接 `env.ASSETS.fetch` 把页面 200 掉 ⇒ 437 个预渲染页一个都碰不到中间件；对照实测 `/{lang}/blog/*` 是 on-demand ⇒ 中间件执行 ⇒ P155 规则一直有效）⇒ **落点 = Worker 入口**（唯一既覆盖全部页面、又能被 CI 断言「效果」的位置；`_redirects` 只治静态响应、CF Dashboard 规则 CI 验不了 ⇒ 两者都不是候选）⇒ 新增 `src/lib/url-normalization.mjs`（**纯 ESM 唯一真相源** —— 要逐字节复制进 `dist/_worker.js/` ⇒ Worker 运行时只吃 ESM；TS 版已删）+ `src/integrations/wrap-cf-worker.mjs`（`astro:build:done` 里改名入口 + 复制规则 + 写 wrapper；**锚点找不到就抛错**；**只规范化 GET/HEAD** ⇒ POST 反馈接口不丢请求体）+ `src/middleware.ts` 删掉 host/slash 两条死规则（只留 P155 的 `/blog/*`）⇒ ⭐⭐ **守卫从「测接线」改成「测效果」**：新增 build-dep 守卫 `tests/url-normalization-effect-guard.test.ts`，**把构建产物当 Worker 跑**（mock `env.ASSETS`）⇒ 断言 www / 无尾斜杠的预渲染页**真的 301**、规范 URL 仍 200、`/blog/*` **仍一跳**、POST 与带扩展名路径不被规范化、**dist 规则副本与 src 逐字节一致**；⭐⭐ **当场有牙**：两个变异各精确红 1 条（规则失效 ⇒ 只红效果第 3 条；dist 副本漂移 ⇒ 只红第 1 条）；**维度 3 scan**：平台规则（CF `_redirects` 只治静态响应）/ 关键库版本（⚠️ Astro 5 起 `output:'hybrid'` 已移除 ⇒ 升级前必须重做本批落点判断，登记为欠账）/ 搜索判据（GSC 通行做法就是 301 到规范 URL）；不碰 `src/engines/**`、Roadmap/Phase；Section 9 计数 57→58、目录文件总数 128→129）。
> **上次更新:** 2026-12-29（登记 P168 批次 9 实施计划 —— 索引面收敛：URL 规范化 301 + 模板注释归位。⭐⭐ **「收录率下滑」不是一个数，是 622 条 URL** —— GSC「网页索引编制」快照（2026-12-25）已编入 396 / 未编入 762，其中**备用网页 304** · 404 **236** · 已抓取-未编入 **82**；三张清单逐条抓取归类 = **liveDup 355**（去掉 www / 补上尾斜杠后**就是一个活着的页面** ⇒ 同一页两个入口）/ blog 219（中间件已覆盖）/ 旧结构路径 25（登记欠账）/ 垃圾外链 23（修不了）。站内自查全部干净（438 页零坏内链、零坏锚、canonical 全自指、无 query 链接；sitemap 432 vs dist 438 差额 = 6 个故意排除的 shell 页 + 404；90 组 guide↔benchmark 正文只重合 27–30%）⇒ **+86 备用网页 / +32 404 不是站内结构造成的**。实测坐实两个「第二入口」：`www.forgeflowkit.com/en/saas-metrics/` 与 apex **61,833 B 逐字节相同**；`/en/solopreneur-mrr-calculator`（无斜杠）与带斜杠版 **159,912 B 逐字节相同**。落点 = **中间件**（实测 `dist/_routes.json` 的 `include` 是 `["/*"]` ⇒ 所有页面请求都过 Pages Function ⇒ `_redirects` 不生效、301 必须落应用层，与 P155 的 `/blog/*` 同一处）：新增 `src/lib/url-normalization.ts`（www→apex **精确主机名匹配** + 补尾部斜杠 · **不碰** `/api/*` 与带扩展名路径）+ 三条 301 依次 host → `/blog/*` → 斜杠（query 原样带走）+ 5 条源码级守卫 + 线上验收脚本 `tests/scripts/p168b9-index-normalization-check.mjs` 入库。顺带把 **32 条模板注释**（12 个文件：9 个组件/布局 + about/favorites/recent）挪进 frontmatter ⇒ 每页回收 **2,511 B** ⇒ 最大非根页 204,344 B → **201,833 B**（page-size 余量 456 B → **2,967 B**）+ 新守卫 `tests/template-comment-output-guard.test.ts`（源码级 + 产物级）；桶归类工具 `tests/scripts/p168b9-index-bucket-classify.mjs` + 622 条清单 fixture 入库 ⇒ 「622 / 355」可复算。**CF Dashboard 的 www→apex 规则因此降级为可选加速层**（中间件已覆盖）；不碰 `src/engines/**`、Roadmap/Phase；Section 9 计数 56→57、目录文件总数 127→128）。
> **上次更新:** 2026-12-28（登记 P168 批次 8 实施计划 —— 工具页「共享外壳去重」（AdSense 复审就绪度 · 第 2 条）：⚠️⚠️ **2026-12-22 记的「zh 16.84%」不可复算且口径有 bug** —— 本批把测量工具入库后修掉**四个真 bug**（闭合标签 `</p>` 未剥 / HTML 注释未剥 / 属性值里的 `>` 未处理 / 口径 B 用「区域文本拼接」造出页面上不存在的相邻关系）⇒ **修正后终值 zh 13.96% / en 8.63%**（同口径改前 zh 16.69% / en 11.56%）⇒ **与旧记录不可直接对账**（旧记录用的是有 bug 的口径）⇒ 本批即新的对账基准；⚠️ **「12.6% 那条线」是分类页的数**（P155 取证，19 个分类页）—— 同法实测分类页 en 6.82% / zh 10.29% ⇒ 工具页与分类页**不可用同一个数字互比** ⇒ 工具页的尺自己量自己钉⇒ **区域归因**：byline「编辑标准」长文 ×100 占 zh 重复量 **35%**、chrome **49%**、prose 9%、表单 UI 1.7% ⇒ 主因是**共享外壳**而非个别正文 ⇒ 改三处：① byline 改成每页一句针对性审核声明（用该工具自己的来源/审核人/复核日期 + 链到 `/about#editorial-standards`，长文保留在 about 页）② CalculatorProse 的 section badge 英文 key 本地化（顺带清 zh 页 43× 中英混排「methodology」）③ HowToUse 标题带工具名；判据 = **归档测量 + 基线棘轮 + per-page 上限**（user 2026-12-28 拍板 A）；Section 9 计数 55→56、目录文件总数 126→127）。
> **上次更新:** 2026-12-24（登记 P168 批次 7 实施计划 —— 5 个 AI 成本工具正文 token 化：结清批次 5 登记的欠账（5 工具 / 10 文件 · 实测 **169 处手写单价 → 0**）；三类数字判据（①数据集直接拥有 → 现成 token ②单项可直接算 → 能算的 token ③**复合算式 / 倍率声明 → 改写成 live 部件的算式、算出来的那个数从正文消失**）；顺带修掉 **5 处事实错误**（Claude「7 个模型」实为 **13** · OpenAI「14 个」实为 **18** · ai-training 规模表 70B/180B 高 **25%** 的混口径 · ai-image「10× cheaper」实为 **40×** · OpenAI zh 的 **$25** 微调价无数据集字段）；台账 `tool-prose` 层 **6 → 16** 条（台账共 **45** 条）；P161 GPU 守卫同步修 3 条；验收工具 `tests/scripts/p168b7-tool-prose-check.ts` 入库；Section 9 计数 54→55、目录文件总数 125→126）。
> **上次更新:** 2026-11-26（登记 P168 批次 3 B3-17 实施计划 —— 客户端动态卡片形态与 SSR 分叉 + 浏览器守卫去假绿：实测用户点「计算」后，**输出同时含 ' → ' 与 ' | ' 的引擎**（HEAD 上 **24/100** 个）其动态卡片只剩 3 行、正文 196~5187 字符全被塞进「查看详情」折叠区，而 SSR 静态卡片 35–88 行直接铺开 ⇒ 根因 = 客户端动态卡片的分支顺序让 analysis-card 分支**排在前面**劫持了 custom 分支（⚠️ 实测 100/100 引擎 `clientConfig.type` 都是 'custom'）⇒ 修法 = 客户端以 `config.type === 'custom'` 为准（与服务端 hideIndex 同一判据）+ tip 行与 preserveTip 对齐（真实条件 = BIZ_V3 **且** 决策区块未接管；共享实现经 define:vars 注入）+ 浏览器守卫去掉「折叠区算可见」的假绿、改为结构性判据、**先填表再点计算**、DYNAMIC 清单扩到 34（覆盖全部 24 个受害引擎）+ 追加 3 条**源码级顺序不变式**（覆盖 100/100 引擎 · 零浏览器成本）；⚠️ 实施中订正 3 条原前提（token 分隔符是裸 '|' 非 ' | '；nrr/roas 的「3 行」是空表单假象而非被劫持）；不碰 src/engines/**；Section 9 计数 52→53、目录文件总数 123→124）。
> **上次更新:** 2026-11-27（登记 P168 批次 3 B3-18 实施计划 —— 中英混排（中英混行·术语型）批次：
> > 口径订正 —— 上一轮「有 token ⇒ 只需改 locale」的判据被**推翻**（英文可能落在引擎整句 / token 的 params 值 / locale 模板字面部分三层）
> > ⇒ 四分类器（VAR / TERM_LOCALE / TERM_ENGINE_TEXT / TERM_ENGINE_ENUM）实测 **TERM_LOCALE = 0 行**
> > ⇒ 真实需改引擎 = **102 行 / 36 引擎**（user 2026-11-27 拍板授权 **83 行 / 29 引擎** = 形态① 72 + 枚举 11，其余 19 行另批）；
> > 审计工具修 HTML 实体解码（**785 → 783**，S&amp;P 500 的 amp 原被误算成英文词）；
> > 形态① **必须整行令牌化**（客户端 v3 区块识别靠行首 emoji，只包正文会让该行降级成纯文本 div ⇒ B3-17 形态退化复发）；
> > 枚举值修法 = 按分支拆 code（旧 locale 键同批手删，p168-locale-merge 只增不删）；
> > G9 基线钉 **361e6cc**；Section 9 计数 53→54、目录文件总数 124→125）。
> **上次更新:** 2026-11-25（登记 P168 批次 3 B3-16 实施计划 —— 修 3 条真实 locale 模板缺陷（其中 D-1 = revenue_projector 跑道行「第二个数字被冻成第一个」的用户可见错误数字；D-2/D-3 = deepseek/gemini 的 input_cost 列对齐差 2 空格）+ 把 G8 从「保比扰动」升级为「非等比扰动」⇒ 全站 2,715 个 code 的多形态守卫（升级前 2,403 ⇒ 差 312 = 非等比变体触达更多分支）；user 2026-11-25 拍板授权改 src/engines/**；D-4 登记不修；G9 基线钉 361e6cc；Section 9 计数 51→52、目录文件总数 122→123）。
> **上次更新:** 2026-11-24（登记 P168 批次 3 B3-15 实施计划 —— 结果卡片令牌化批次 3（B+C 档收官：27 个引擎 / 62 行 zh 整行英文清零 ⇒ 全站 zh 整行英文欠账归零；TOKENIZED 73→100 = 全部 100 个引擎，G4c/G6/G8/G9 覆盖范围首次达到全站；台账上限 27→0；G9 基线钉 361e6cc；沿用 B3-13/B3-14 已验证链路；Section 9 计数 50→51、目录文件总数 121→122）。
> **上次更新:** 2026-11-20（登记 P168 批次 3 B3-14 实施计划 —— 结果卡片文案令牌化批次 2（A 档余下 18 个引擎 / 347 行 zh 整行英文清零；TOKENIZED 55→73 · 全站 zh 整行英文 409→62 行 ⇒ 只剩 B+C 档 27 个引擎；台账上限 45→27；G9 基线钉 9abe1f0；沿用 B3-13 已验证链路；Section 9 计数 49→50、目录文件总数 120→121）。
> **上次更新:** 2026-11-19（登记 P168 批次 3 B3-13 实施计划 —— 结果卡片文案令牌化批次 1（A 档最重 10 个引擎 / 325 行 zh 整行英文清零；TOKENIZED 45→55 · 全站 zh 整行英文 734→409 行；新增 zh 整行英文欠账台账 + 4 条断言守卫 + M1–M4 变异台子；Section 9 计数 48→49、目录文件总数 119→120）。
> **上次更新:** 2026-11-17（登记 P168 批次 3 B3-9 实施计划 —— zh 结果卡片本地化第二批（展示量 top15 剩余引擎，+501 展示）+ customFn 单元素数组契约（G15 守卫 + 57 引擎欠账台账 + 6 个 AI cost 引擎动态卡片截断修复）；Section 9 计数 47→48、目录文件总数 118→119）。
> **上次更新:** 2026-11-16（登记 P168 批次 3 B3-8 实施计划 —— zh 页结果卡片本地化铺开，第一批 = GSC 展示量 top 15 引擎（覆盖 73% 展示）；含单一真相源 + G9 基线按引擎分组 + 新增 G13/G14；Section 9 计数 46→47、目录文件总数 117→118）。
> **上次更新:** 2026-11-13（B3-7 实施收尾 —— 补产物层 parity 工具 + G11/G4 判据 + P9 变异 + 7 条 tip token + 孤儿键守卫豁免（死键判定交给 G2 双向守恒）；Section 9 计数 45→46、目录文件总数 116→117）
> **上次更新:** 2026-11-11（登记 P168 批次 3 B3-6c 实施计划 —— 工具页 `lastmod` 降到单工具级 + B3-2 收尾两个 Minor；Section 9 计数 44→45、目录文件总数 115→116）
> **上次更新:** 2026-11-11（登记 P168 批次 3 B3-6 实施计划 —— sitemap `lastmod` 真实性修复；Section 9 计数 43→44、目录文件总数 114→115）
> **上次更新:** 2026-11-11（登记 P168 批次 3 B3-5 实施计划 —— 工具页 `<title>` 对齐 GSC 真实查询词；Section 9 计数 42→43、目录文件总数 113→114）
> **上次更新:** 2026-11-10（登记 P168 批次 3 B3-4 实施计划 —— 15 个残留中文 🧭 决策段迁出 + 建议码化；Section 9 计数 41→42、目录文件总数 112→113）
> **上次更新:** 2026-11-10（登记 P168 「zh 决策区块动态层英文缺陷修复」实施计划 —— 建议码 + locale 模板；Section 9 计数 40→41、目录文件总数 111→112）
> **上次更新:** 2026-11-06（登记 P168 批次 3 B3-2 实施计划 —— 工具页 `<title>` 瘦身 + 中文保留审计；Section 9 计数 39→40、目录文件总数 110→111）
> **上次更新:** 2026-08-26（Phase 5-A v2.5 Enterprise — client-side Enterprise layer (storage + 3 managers + report-builder + toast) + 3 features (A1 Saved Scenarios / A2 Decision Templates / A3 Decision Reports) + EnterpriseToolbar + 4 components + 15 i18n keys × 2 langs; 7 tasks on `feature/phase-5-v2.5-enterprise-ai-native`; 19 new tests; pnpm check 1280→1298 (+18); 9/01 AdSense unaffected (feature branch only); P5A-A.2 modal polish + P5B AI Native + P5C OS docs deferred per user "拆分 3 个 sub-projects" decision）

---

## 0 · Foundational / Schema / i18n / SEO / Deploy / Audit (pre-P)

| 文件 | 标题 | 日期 |
|---|---|---|
| `2026-06-23-deploy-forgeflowkit-tencent-dns.md` | Deploy ForgeFlowKit to forgeflowkit.com (Tencent Registrar + Cloudflare DNS-only + Pages) | 2026-06-23 |
| `2026-06-23-i18n-drift-fix.md` | i18n Drift Fix — Implementation Plan | 2026-06-23 |
| `2026-06-24-ai-cost-preset-chip-unification.md` | AI Cost v3 — Preset Chip 统一化 实施计划 | 2026-06-24 |
| `2026-06-24-audit-fix-batch.md` | Audit-Driven Fix Batch Implementation Plan | 2026-06-24 |
| `2026-06-24-audit-polish.md` | ForgeFlowKit Audit Polish — 2026-06-24 Implementation Plan | 2026-06-24 |
| `2026-06-25-add-gitattributes-normalize-line-endings.md` | Add .gitattributes + Renormalize Line Endings | 2026-06-25 |
| `2026-06-25-seo-og-image-automation.md` | og:image Automation Implementation Plan | 2026-06-25 |
| `2026-06-25-seo-schema-sitemap.md` | SEO Schema & Sitemap Implementation Plan | 2026-06-25 |
| `2026-06-26-ab-engines-tools-split.md` | A+B Split — engines/ Subdirectories + tools.ts Multi-File | 2026-06-26 |
| `2026-06-26-ai-cost-preset-chip-position-alignment.md` | AI Cost Preset Chip 位置+样式对齐 + 32 Chip Handler 统一 | 2026-06-26 |
| `2026-06-26-c-internal-links-multi-dim.md` | C Spec: Internal-Links Multi-Dimensional Recommendation | 2026-06-26 |
| `2026-06-26-drift-fix-engines-category.md` | Engines Category Field Drift Fix | 2026-06-26 |
| `2026-06-30-v2-cleanup-site-url-de-dup.md` | v2 Cleanup — Consolidate SITE_URL into `src/lib/site-config.ts` | 2026-06-30 |
| `2026-08-10-p141-ocr-batch-fix.md` | P141 OCR Batch Fix — 12 Quick Wins + 5 中型问题, 拆 3 批 ship (B1/B2/B3) — 17 tasks + 2 前置/收尾 | 2026-08-10 |
| `2026-08-13-p142-p141-followup.md` | P142 P141-followup — 4 candidates (A tsc gate + B dead code + C env-via + D a11y SVG), 3 batches ship — 4-5 atomic commits + 1 plan amend | 2026-08-13 |
| `2026-08-14-p143-build-dep-fixes.md` | P143 Build-Dep Fixes — 9 → 4 pre-existing build-dep failures closed (orphan slug delete + docs sync), 2 atomic commits + 2 plan/spec amendments — faq.7-14 + title violations deferred to P143-followup | 2026-08-14 |
| `2026-08-14-p144-p143-followup.md` | P144 P143-followup — 4 build-dep failures closed partially (#528/#529 fully; #525/#530 for 16 of 100 engines) + 6 doc drift items + run.mjs off-by-one, 8 atomic commits + 2 plan amends mid-execution — 261 remaining en-faq violations deferred to P145 | 2026-08-17 |
| `2026-08-17-p145-comprehensive-build-dep.md` | P145 Comprehensive Build-Dep — 261 en-faq text-mismatch violations closed (engine.en ↔ translations.en sync) + 1 defensive FAQ coverage guard + CHANGELOG drift fix; 3 atomic commits — text-match guard deferred | 2026-08-17 |
| `2026-08-17-p146-p145-followup.md` | P146 P145-followup — #707 + #249 closed (cache-bust buildWithEnv + CHANGELOG 1014 fix) + 1 build-dep HTML render guard + 5 zh strings QA review (no fixes); 3 atomic commits | 2026-08-18 |
| `2026-08-18-p140c-eeat-completion.md` | P140c E-E-A-T Completion — single real reviewer identity (王立柱) + About page 3 sections (Editorial Standards / Our Reviewers / Methodology, Medium depth) + EeatTrustBlock wire to real data (P140b-T6 placeholder closed) + 2 CI guards (tier-prose-completeness + sources-quality) + 5 zh H2 threshold drift fix + P140b doc catch-up; 6 atomic commits | 2026-08-18 |
| `2026-08-18-p140d-tier-threshold-tightening.md` | P140d Tier Threshold Tightening — C3 thresholds (+70%) + 31 H2 domain-specific expansions (22 T1 zh + 1 T1 en + 6 T2 zh + 2 T3 zh = +1480 chars; per-file subagent pattern); 5 conceptual commits + 33 branch commits on `feature/p140d-tier-threshold-tightening` | 2026-08-18 |
| `2026-08-18-p140g-author-bio-pages.md` | P140g Author Bio Pages — per-reviewer detail pages [Background / Credentials / Categories Reviewed] + JSON-LD Person schema + about-card 'Read full bio →' link + build-dep render guard; 5 atomic commits + Minimal scope (no new data fields) | 2026-08-19 |
| _(no plan file)_ | P141h AdSense P0 Audit Fixes — 2 i18n placeholder keys [renewal-rate-calculator] + prose-first refactor [sources + last reviewed] + new build-dep guard [placeholder leakage across all 100 engines]; 3 atomic commits on master; no spec/plan file (audit-driven targeted bug fix, not a planning-grade batch) — ship log: `memory/p141h-adsense-p0-fixes-shipped.md` | 2026-08-19 |
| `2026-08-19-p141i-prose-p1-deepening.md` | P141i Prose P1 Deepening — CalculatorProse schema extended with 2 optional H2s [Assumptions + Common Mistakes] + 18 per-file prose expansions [9 engines × en + zh] with inline HEALTH_BANDS source citations + 1 new warn-only build-dep Test 7 in content-prose-shape-guard; 13 atomic commits on `feature/p141i-prose-p1-deepening`; closes ChatGPT "professional credibility" gap from P141h audit | 2026-08-19 |
| `2026-08-19-p140f-batch-a-tier1-anchors.md` | P140f Batch A Tier 1 Anchor Topics — Topic data layer (15 Tier 1 anchor Topics) + 2 new components (Breadcrumb + TopicCard) + 2 new page templates (Topic Guide 6-section + Topic Benchmark 4-section data-table) generating 30 new pages + calculator page Related Topics section + 2 new build-dep guards; 7 atomic commits on `feature/p140f-batch-a-tier1-anchors`; closes nothing (P141j/P141i already closed rejection signals; first concrete deliver of v2.0 Topic Authority architecture) | 2026-08-19 |
| `2026-08-20-p140f-phase2-tier1-extension.md` | P140f Phase 2 Tier 1 Extension — 30 new Tier 1 extension Topics (15 letters × 2 each) × 2 templates (Guide + Benchmark) = 60 new pages; promote 30 from prose-tiers.ts TIER_2_SLUGS; new build-dep guard topic-content-coverage-guard (per-field tiered min lengths); 17 atomic commits on master (Wave 0 + 15 letter waves + final ship), letter-by-letter direct-to-master cadence; closes #525/#528/#529/#530 pre-AdSense resubmit window (~2026-09-15); static pages 511 → 623 [+112 = 56 pages × 2 langs]; pnpm check unchanged; RUN_BUILD_TESTS=1 1267/1267/0 [51 build-dep suites, +1 new] | 2026-08-21 |
| `2026-08-21-p140f-phase4-comparison-pages.md` | P140f Phase 4 Comparison Pages — 4 new "X vs Y" Comparison Topics (B llm-provider-comparison / C ltv-vs-cac / M roas-vs-mer / R nrr-vs-grr) × 2 langs = 8 new pages (623 → 631 [+8]); new `tier: 'comparison'` union + new `[topic]-compare.astro` template + new ComparisonHero.astro component + new TopicCompareContent registry + new build-dep guard comparison-shape-guard (52 suites total, 7 test cases); 5 atomic commits on master (W0 skeleton + sample + 3 letter waves + final ship ops, SHAs `063fb66`/`a867fd9`/`8a29fa3`/`0b7c079`), letter-by-letter direct-to-master cadence; pre-AdSense resubmit window ~2026-09-15; closes ChatGPT §12 "X vs Y" high-intent SEO gap; pnpm check 1256/0/0 unchanged | 2026-08-21 |
| `2026-08-21-p147-quick-wins.md` | P147 Quick Wins — Phase 4 followup batch: closes fable Minor #8 (relatedTopicIds cross-link) + Minor #9 (`<title>` optimization) + letter pages B/C/M/R Comparison grid + new build-dep guard comparison-cross-link-guard (5 cases); 4 atomic commits on master (C1+C2+C3+C4); direct-to-master cadence; 1163 → 1167 commits; pre-AdSense resubmit window ~2026-09-01 | 2026-08-21 |

---

## 1 · P0 — Content Pages (EEAT / About / Category / Polish)

| 文件 | 标题 | 日期 |
|---|---|---|
| `2026-06-27-content-pages-plan-about.md` | Plan 2: About 深度 Implementation Plan | 2026-06-27 |
| `2026-06-27-content-pages-plan-category.md` | Plan 3: Category 落地页 + Header + Breadcrumb | 2026-06-27 |
| `2026-06-27-content-pages-plan-eeat.md` | Plan 1: EEAT 全站 Implementation Plan | 2026-06-27 |
| `2026-06-27-p0-polish-batch-1.md` | Plan 4: P0 Polish Batch 1 — 5 项 reviewer 反馈 | 2026-06-27 |

---

## 2 · P1 — Schema Factory / Blog Markdown

| 文件 | 标题 | 日期 |
|---|---|---|
| `2026-06-27-p1-schema-factory-plan.md` | Plan 1/3: JSON-LD Schema Factory Unification | 2026-06-27 |
| `2026-06-29-p1-blog-markdown-plan.md` | Plan 2/3: Blog Markdown 迁移 | 2026-06-29 |

---

## 3 · P2 — LocalStorage trilogy (favorites / recent / history)

| 文件 | 标题 | 日期 |
|---|---|---|
| `2026-06-30-p2a-favorites-plan.md` | P2a LocalStorage 收藏 — Implementation Plan | 2026-06-30 |
| `2026-06-30-p2b-recent-viewed-plan.md` | P2b LocalStorage 最近浏览 — Implementation Plan | 2026-06-30 |
| `2026-07-01-p2c-history-snapshots-plan.md` | P2c LocalStorage 历史快照 — Implementation Plan | 2026-07-01 |

---

## 4 · P3 — Auth / Sync / Migration trilogy

| 文件 | 标题 | 日期 |
|---|---|---|
| `2026-07-01-p3-1-account-plan.md` | P3-1 Account Authentication Implementation Plan | 2026-07-01 |
| `2026-07-01-p3-2-sync-plan.md` | P3-2 Cross-Device Sync Implementation Plan | 2026-07-01 |
| `2026-07-02-p3-3-migration-plan.md` | P3-3 Migration Implementation Plan (LS-only → Cloud Account) | 2026-07-02 |

---

## 5 · P4-P16 — Calculator batches (vertical 扩展)

| 文件 | 标题 | 类别 | 日期 |
|---|---|---|---|
| `2026-07-03-p4-1-compound-interest-plan.md` | P4-1 Compound Interest Calculator | B (财务) | 2026-07-03 |
| `2026-07-03-p4-2-stripe-fee-plan.md` | P4-2 Stripe Fee Calculator | B (财务) | 2026-07-03 |
| `2026-07-03-p4-3-safe-convertible-note-plan.md` | P4-3 SAFE / Convertible Note Calculator | B (融资) | 2026-07-03 |
| `2026-07-04-p5-real-estate-batch.md` | P5 Real-Estate Calculator Batch | R (新房) | 2026-07-04 |
| `2026-07-06-p7-operations-batch.md` | P7 Operations / Inventory Calculator Batch | O (运营) | 2026-07-06 |
| `2026-07-07-p8-sales-batch.md` | P8 Sales / CRM Calculator Batch | S (销售) | 2026-07-07 |
| `2026-07-09-p9-retention-batch.md` | P9 Retention & Customer Success Calculator Batch | R (留存) | 2026-07-09 |
| `2026-07-09-p10-product-analytics-batch.md` | P10 Product Analytics Calculator Batch | P (产品分析) | 2026-07-09 |
| `2026-07-10-p11-hiring-team-batch.md` | P11 Hiring/Team Calculator Batch | H (招聘) | 2026-07-10 |
| `2026-07-10-p12-customer-support-batch.md` | P12 Customer Support Calculator Batch | T (客服) | 2026-07-10 |
| `2026-07-12-p13-knowledge-documentation-batch.md` | P13 Knowledge/Documentation Calculator Batch | K (知识) | 2026-07-12 |
| `2026-07-13-p14-legal-compliance-batch.md` | P14 Legal & Compliance Calculator Batch | L (合规) | 2026-07-13 |
| `2026-07-14-p14-followup-cross-cutting-audit.md` | P14-Followup: Cross-Cutting Input UX + Defensive Clamp | (跨切) | 2026-07-14 |
| `2026-07-14-p15-cross-cutting-audit.md` | P15 Cross-Cutting Audit | (跨切) | 2026-07-14 |
| `2026-07-15-p16-100-milestone.md` | P16 100-Milestone Batch | (里程碑) | 2026-07-15 |

**注意**: P4-4/5/6 + P6 无独立 plan（specs 有）；这些 calc 在 P4-P6 期间的 review/audit batches 中执行（P4-4/5/6 reviews 在 P5/P6 batch plans 内 inline）。

---

## 6 · P17b+ — Tech Debt / Cleanup / Cascade Audit

| 文件 | 标题 | 类别 | 日期 |
|---|---|---|---|
| `2026-07-16-p17b-i18n-completion.md` | P17b i18n Completion | i18n | 2026-07-16 |
| `2026-07-18-p18-i18n-tooling-hardening.md` | P18 i18n Tooling Hardening | i18n | 2026-07-18 |
| `2026-07-18-p19-tech-debt-cleanup.md` | P19 Tech Debt Cleanup | tech-debt | 2026-07-18 |
| `2026-07-18-p20-i18n-tooling-polish.md` | P20 i18n Tooling Polish | i18n | 2026-07-18 |
| `2026-07-18-p21-tech-debt-cleanup.md` | P21 Tech Debt Cleanup | tech-debt | 2026-07-18 |
| `2026-07-18-p22-stale-count-cleanup.md` | P22 Stale Count Cleanup | cleanup | 2026-07-18 |
| `2026-07-18-p22b-engine-count-constant.md` | P22b Engine Count Constant | refactor | 2026-07-18 |
| `2026-07-18-p23-og-sample-coverage.md` | P23 OG-Sample Coverage | build-fix | 2026-07-18 |
| `2026-07-19-p23b-satori-perf-skip-gate.md` | P23b Satori Perf Skip-Gate | test-tooling | 2026-07-19 |
| `2026-07-19-p27-memory-audit-pass.md` | P27 Memory Audit Pass | audit | 2026-07-19 |
| `2026-08-06-phase-1-kb4-adr-decision-layer.md` | P140f Phase 1 KB4 ADR + 决策支持层 | v2-strategy | 2026-08-06 |
| `2026-08-07-phase-2-p140e-5-blog-aio.md` | Phase 2 P140e 5 blog AIO-aware — blog schema 5 EEAT 字段 + 5 blog 重写 3000+ 字 + 新 AIO guard | v2-strategy | 2026-08-07 |
| `2026-08-07-phase-3-p140f-playbook-6-fields.md` | Phase 3 P140f Playbook 6 字段 — 100 calc 引擎统一 metadata + 5 demo 完整 playbook + 新 guard | v2-strategy | 2026-08-07 |
| `2026-08-26-phase-5-v2.5-enterprise-plan.md` | Phase 5-A v2.5 Enterprise — client-side Enterprise layer (storage + 3 managers + report-builder + toast) + 3 features (A1 Saved Scenarios / A2 Decision Templates / A3 Decision Reports) + EnterpriseToolbar + 4 components + 15 i18n keys × 2 langs; 7 tasks on `feature/phase-5-v2.5-enterprise-ai-native`; 19 new tests (15 unit + 3 integration + 1 i18n guard); pnpm check 1280→1298 (+18); 9/01 AdSense unaffected (feature branch only); P5A-A.2 modal polish + P5B AI Native + P5C OS docs deferred per user "拆分 3 个 sub-projects" decision | v2-strategy | 2026-08-26 |

---

## 7 · Multi-language mirrors

| 文件 | 标题 | 镜像 | 日期 |
|---|---|---|---|
| `2026-06-23-deploy-forgeflowkit-tencent-dns.zh.md` | ForgeFlowKit 上线 forgeflowkit.com（腾讯注册 + Cloudflare 仅 DNS + Pages）实施计划 | (Section 0 deploy 的中文版) | 2026-06-23 |

---

## 8 · Excluded (非 plan 文件)

| 文件 | 原因 |
|---|---|
| `pr-body-2026-06-24-audit-polish.md` | PR description 模板（H1 = `## Summary`），不属于 plan。Audit Polish 的真正 plan 在 `2026-06-24-audit-polish.md`。 |

---

## 9 · P48+ — 后续批次（P48 → P166）

> ⚠️ **本节由 P167 一次性补登记**（此前 38 个文件未登记）。
> 维护约定见文末；新增 plan 时请同步登记到对应批次段。

### P48

| 文件 | 标题 | 日期 |
|---|---|---|
| `2026-07-20-p48-claude-md-lessons.md` | P48 — CLAUDE.md Operational Lessons Implementation Plan | 2026-07-20 |

### P49

| 文件 | 标题 | 日期 |
|---|---|---|
| `2026-07-20-p49-engine-count-table.md` | P49 — Engine Count per Category Table Implementation Plan | 2026-07-20 |

### P50

| 文件 | 标题 | 日期 |
|---|---|---|
| `2026-07-20-p50-codegen-customfn-drift-guard.md` | P50 — codegen-customfn drift guard — implementation plan | 2026-07-20 |

### P51

| 文件 | 标题 | 日期 |
|---|---|---|
| `2026-07-21-p51-codegen-examples-mock-apply.md` | P51 — codegen-examples mock-apply drift guard — implementation plan | 2026-07-21 |

### P52

| 文件 | 标题 | 日期 |
|---|---|---|
| `2026-07-21-p52-test-infra-hardening.md` | P52 — Test Infrastructure Hardening — Implementation Plan | 2026-07-21 |

### P53

| 文件 | 标题 | 日期 |
|---|---|---|
| `2026-07-21-p53-p1-batch.md` | P53 — P1 Critical Batch + TS Sweep — Implementation Plan | 2026-07-21 |

### P59

| 文件 | 标题 | 日期 |
|---|---|---|
| `2026-07-23-p59-engines-freelance-subdir-merge.md` | P59 — Engine Subdir Merge (Freelance D-category) Implementation Plan | 2026-07-23 |

### P60

| 文件 | 标题 | 日期 |
|---|---|---|
| `2026-07-23-p60-engines-cost-subdir-fix.md` | P60 — Engine subdir fix (Cost E-category, saas-pricing-planner) Implementation Plan | 2026-07-23 |

### P61

| 文件 | 标题 | 日期 |
|---|---|---|
| `2026-07-23-p61-m-category-fixes.md` | P61 M-Category Audit Fixes Implementation Plan | 2026-07-23 |

### P62

| 文件 | 标题 | 日期 |
|---|---|---|
| `2026-07-24-p62-category-page-i18n-fix.md` | P62 Category Page i18n Fix Implementation Plan | 2026-07-24 |

### P63

| 文件 | 标题 | 日期 |
|---|---|---|
| `2026-07-24-p63-ci-cjk-guard.md` | P63 CI CJK Guard Implementation Plan | 2026-07-24 |

### P120–P129

| 文件 | 标题 | 日期 |
|---|---|---|
| `2026-07-28-p124-en-composite-i18n-guard.md` | P124: Engine EN-Page Composite i18n Guard Implementation Plan | 2026-07-28 |
| `2026-07-28-p125-claude-md-invariant-matrix-guard.md` | P125: CLAUDE.md Invariant Matrix Guard Implementation Plan | 2026-07-28 |
| `2026-07-28-p126-changelog-catchup-v6.md` | P126: CHANGELOG catch-up v6 (M22.0) Implementation Plan | 2026-07-28 |
| `2026-07-28-p127-p123-latent-false-positive-fix.md` | P127: P123 Latent False-Positive Fix Implementation Plan | 2026-07-28 |
| `2026-07-28-p128-faq-howtouse-coverage-extension.md` | P128: FAQ `q/a[1+]` + how_to_use `[1+]` Coverage Extension Implementation Plan | 2026-07-28 |
| `2026-07-28-p129-missing-translation-assertion.md` | P129 Missing-Translation Assertion Implementation Plan (EXPANDED) | 2026-07-28 |

### P130–P139

| 文件 | 标题 | 日期 |
|---|---|---|
| `2026-07-28-p130-changelog-catchup-v7.md` | P130 CHANGELOG catch-up v7 (M23.0) Implementation Plan | 2026-07-28 |
| `2026-07-28-p131-single-test-split.md` | P131 Single-Test Split Implementation Plan | 2026-07-28 |
| `2026-07-29-p137-tier2-round7-composite-data-driven-lines.md` | P137 — Tier-2 Round 7 Composite Data-Driven Lines | 2026-07-29 |

### P140–P149

| 文件 | 标题 | 日期 |
|---|---|---|
| `2026-07-31-p140a-adsense-scaffold.md` | P140a — AdSense 骨架 + 内容 Schema 实施计划 | 2026-07-31 |
| `2026-07-31-p140b-content-mass-write.md` | P140b — Calculator Content Mass-Write + E-E-A-T 深化实施计划 | 2026-07-31 |

### P150–P159

| 文件 | 标题 | 日期 |
|---|---|---|
| `2026-08-28-p150-i18n-migration.md` | P150 i18n JSON Migration Implementation Plan | 2026-08-28 |
| `2026-08-28-p150-p151-retrospective.md` | Sub-project A: P150 + P151 Retrospective Implementation Plan | 2026-08-28 |
| `2026-08-28-p151-preset-chip.md` | P151 Preset Chip Unification Implementation Plan | 2026-08-28 |
| `2026-08-31-p150-uc-advisor-phase1.md` | P150 User-Centric Advisor Phase 1 — Feedback Widget Implementation Plan | 2026-08-31 |
| `2026-08-31-p150-uc-advisor-phase2.md` | P150 UC-advisor Phase 2 - Feedback Backend Implementation Plan | 2026-08-31 |
| `2026-09-01-p151-dimension-1-audit.md` | P151 Dimension 1 Audit Implementation Plan | 2026-09-01 |
| `2026-09-01-p151-l5-backfill-batch1.md` | P151 L5 Backfill Batch 1 Implementation Plan | 2026-09-01 |
| `2026-09-01-p151-l5-backfill-batch2.md` | P151 L5 Backfill Batch 2 Implementation Plan | 2026-09-01 |

### P160+

| 文件 | 标题 | 日期 |
|---|---|---|
| `2026-10-30-p162-gpu-engine-faq-provenance.md` | P162 GPU 引擎 FAQ 的价格单一真相源 — 实施计划 | 2026-10-30 |
| `2026-10-30-p163-price-claim-ledger-and-image-training-derivation.md` | P163 — 价格主张覆盖面台账 + 图片/训练引擎派生化 Implementation Plan | 2026-10-30 |
| `2026-11-03-p166-pricing-bot-closure-and-topic-priority-tables.md` | P166 Implementation Plan — 定价 bot 闭环 + 主题页「修复优先级表 / 达标清单」试点 | 2026-11-03 |
| `2026-11-06-p168-b3-1-decision-support-migration.md` | P168 批次 3 B3-1 —— 决策支持迁出到区块独占（3 个异类引擎：ltv-by-channel / gdpr-fine / cac） | 2026-11-06 |
| `2026-11-06-p168-b3-2-title-slimming-and-zh-audit.md` | P168 批次 3 B3-2 —— 工具页 `<title>` 瘦身（新增 `tools.<slug>.seoTitle`）+ 中文保留审计（keep_all） | 2026-11-06 |
| `2026-11-10-p168-zh-decision-tip-i18n.md` | P168 —— zh 决策区块动态层英文缺陷修复（「建议码 + locale 模板」，4 个工具 / 18 个建议码 / 三集合守恒） | 2026-11-10 |
| `2026-11-10-p168-b3-4-decision-migration-15.md` | P168 批次 3 B3-4 —— 15 个残留中文 🧭 决策段迁出 + 建议码化（英文页零中文 · 决策支持 4/100 → 19/100） | 2026-11-10 |
| `2026-11-11-p168-b3-5-title-query-alignment.md` | P168 批次 3 B3-5 —— 工具页 `<title>` 对齐 GSC 真实查询词（15 条「排名进前 10 却 0 点击」→ 8 个工具 / 11 条可映射） | 2026-11-11 |
| `2026-11-11-p168-b3-6-sitemap-lastmod-truthfulness.md` | P168 批次 3 B3-6 —— sitemap `lastmod` 真实性修复（每次部署都告诉 Google「431 个页面全新」⇒ 索引率 65%→41.8% 的根因；真相源换成 git 内容变更时间） | 2026-11-11 |
| `2026-11-11-p168-b3-6c-tool-level-lastmod.md` | P168 批次 3 B3-6c —— 工具页 `lastmod` 降到「单工具级」（200 个工具页 1 种取值 → 5 种；改一个引擎受影响页面 200 → 2）+ B3-2 收尾（`seoTitle` 键归位 + 生成器 `--check` 漂移闸门） | 2026-11-11 |
| `2026-11-16-p168-b3-8-zh-card-localization-rollout.md` | P168 批次 3 B3-8 —— zh 页结果卡片本地化铺开（第一批 = GSC 展示量 top 15 引擎，覆盖 73% 展示；单一真相源 + G9 基线按引擎分组 + 新增 G13/G14；含 248 行英文逐行清单与 6 例漂移裁定表） | 2026-11-16 |
| `2026-11-12-p168-b3-7-zh-calc-output-i18n.md` | P168 批次 3 B3-7 —— zh 页结果卡片英文化：引擎吐「语义码 + 值」+ locale 模板拼装（试点 10 个工具；token 自带英文兜底 · G1~G9 判据 + 产物层 G4/G4b/G4c + G11 tip 标记语言无关 · P1~P9 变异台子 · 孤儿键守卫豁免（calc_out.* 动态键，死键判定交给 G2）· 单引擎闸门 / 体检 / 产物层 parity 脚本入库） | 2026-11-12 |
| `2026-11-17-p168-b3-9-zh-card-localization-and-customfn-single-element.md` | P168 批次 3 B3-9 —— zh 结果卡片本地化第二批（展示量 top15 剩余引擎，+501 展示）+ customFn 单元素数组契约（6 个 AI cost 引擎动态卡片截断修复 + 新增 G15 守卫 + 57 引擎欠账台账） | 2026-11-17 |
| `2026-11-20-p168-b3-14-tokenize-batch2.md` | P168 批次 3 B3-14 —— 结果卡片文案令牌化批次 2（A 档余下 18 个引擎 / 347 行 zh 整行英文清零；TOKENIZED 55→73 · 全站 zh 整行英文 409→62 行 ⇒ 只剩 B+C 档 27 个引擎；台账上限 45→27；G9 基线钉 9abe1f0） | 2026-11-20 |
| `2026-11-19-p168-b3-13-tokenize-batch1.md` | P168 批次 3 B3-13 —— 结果卡片文案令牌化批次 1（A 档最重 10 个引擎 / 325 行 zh 整行英文清零；TOKENIZED 45→55 · 全站 zh 整行英文 734→409 行；新增 zh 整行英文欠账台账 + 4 条断言守卫 + M1–M4 变异台子） | 2026-11-19 |
| `2026-11-24-p168-b3-15-tokenize-batch3.md` | P168 批次 3 B3-15 —— 结果卡片令牌化批次 3（B+C 档收官：27 个引擎 / 62 行 zh 整行英文清零 ⇒ 全站欠账归零；TOKENIZED 73→100 = 全部 100 个引擎；台账上限 27→0；G9 基线钉 361e6cc；沿用 B3-13/B3-14 已验证链路） | 2026-11-24 |
| `2026-11-25-p168-b3-16-fix-template-defects-upgrade-g8.md` | P168 批次 3 B3-16 —— 修 3 条真实 locale 模板缺陷（D-1 用户可见的错误跑道数字 + D-2/D-3 AI cost 列对齐差 2 空格）+ G8 升级为「非等比扰动」守卫（全站 2,715 code 多形态；升级前 2,403）；D-4 登记不修；G9 基线钉 361e6cc | 2026-11-25 |
| `2026-11-26-p168-b3-17-client-dynamic-card-v3-parity.md` | P168 批次 3 B3-17 —— 客户端动态卡片形态与 SSR 分叉 + 浏览器守卫去假绿（实测：**24/100** 个引擎的动态卡片正文被藏进「查看详情」折叠区；根因 = analysis-card 分支排在 custom 分支之前；修法 = 客户端以 `config.type === 'custom'` 为准 + tip 与 preserveTip 对齐 + 守卫改结构性判据并覆盖全部受害引擎 + 3 条源码级顺序不变式） | 2026-11-26 |

| `2026-11-27-p168-b3-18-mixed-language-terminology-batch.md` | P168 批次 3 B3-18 —— 中英混排（中英混行·术语型）批次：四分类器把「混排行」拆成 VAR / TERM_LOCALE / TERM_ENGINE_TEXT / TERM_ENGINE_ENUM ⇒ 实测 TERM_LOCALE=0 ⇒ 上一轮「只改 locale 就够」判据被推翻，真实需改引擎 = 102 行 / 36 引擎（user 拍板授权 83 行 / 29 引擎 = 形态① 72 行 / 24 引擎 + 枚举 11 行 / 6 引擎）；形态① 整行令牌化（行首 emoji 必须留在行首）；枚举值按分支拆 code；新增行级混排台账 + 守卫；审计工具修 HTML 实体解码（785→783） | 2026-11-27 |
| `2026-12-24-p168b7-tool-prose-tokenization.md` | P168 批次 7 —— 5 个 AI 成本工具正文 token 化（结清批次 5 登记的欠账：claude / openai / gpu / ai-image / ai-training 共 10 个文件 · 实测 **169 处手写单价 → 0**；三类数字判据 = ①数据集直接拥有→现成 token ②单项可直接算→能算的 token ③**复合算式 / 倍率声明→改写成 live 部件的算式、算出来的那个数从正文消失**；顺带修掉 **5 处事实错误**：Claude「7 个模型」实为 **13**、OpenAI「14 个」实为 **18**、ai-training 规模表 70B/180B 高 **25%** 的混口径、ai-image「10× cheaper」实为 **40×**、OpenAI zh 的 **$25** 微调价（数据集无此字段 ⇒ 改定性表述）；台账 `tool-prose` 层 **6 → 16** 条（台账共 **45** 条）；P161 GPU 守卫同步修 3 条（白名单腐烂 10 条删除 ⇒ **判据变严** / 合计数断言改成「部件渲染值相加 == 独立重算总额」/ 两个新 token 进钉死清单）；验收工具 `tests/scripts/p168b7-tool-prose-check.ts` 入库） | 2026-12-24 |
| `2026-12-28-p168b8-tool-page-shell-dedup.md` | P168 批次 8 —— 工具页「共享外壳去重」（AdSense 复审就绪度 · 第 2 条）：⚠️⚠️ **旧记录（2026-12-22 的 zh 16.84%）口径有 bug** —— 测量工具入库后修掉四个真 bug（闭合标签未剥 / 注释未剥 / 属性值 `>` / 区域拼接造虚假相邻）⇒ **终值 zh 13.96% / en 8.63%**（改前 zh 16.69% / en 11.56%）⇒ 与旧记录不可直接对账；⚠️ **12.6% 是分类页的数**（同法实测分类页 en 6.82% / zh 10.29%）⇒ 工具页的尺自己量自己钉⇒ 区域归因：byline「编辑标准」长文 ×100 占 zh 重复量 **35%**、chrome **49%**、prose 9%、表单 UI 1.7% ⇒ 主因是**共享外壳**而非个别正文 ⇒ 改三处：① byline 改成每页一句针对性审核声明（用该工具自己的来源/审核人/复核日期 + 链到 `/about#editorial-standards`，长文保留在 about 页）② CalculatorProse 的 section badge 英文 key 本地化（顺带清 zh 页 43× 中英混排「methodology」）③ HowToUse 标题带工具名；判据 = **归档测量 + 基线棘轮 + per-page 上限**（user 2026-12-28 拍板 A） | 2026-12-28 |
| `2026-12-29-p168b9-index-normalization.md` | P168 批次 9 —— 索引面收敛（AdSense 复审就绪度 · 第 3 条「索引率 35.7% 且下滑」）：⭐⭐ **「收录率下滑」不是一个数，是 622 条 URL** —— GSC 快照（2026-12-25）备用网页 **304** · 404 **236** · 已抓取-未编入 **82**，逐条归类 = **liveDup 355**（同一页两个入口）/ blog 219（已覆盖）/ 旧结构路径 25（欠账）/ 垃圾外链 23（修不了）；站内自查零坏链/零坏锚/canonical 全自指 ⇒ **+86 备用网页 / +32 404 不是站内结构造成的**；实测坐实 `www` 与 apex **61,833 B 逐字节相同**、无尾斜杠与带斜杠版 **159,912 B 逐字节相同** ⇒ 落点 = **中间件**（`dist/_routes.json` 的 `include:["/*"]` ⇒ `_redirects` 不生效）：新增 `src/lib/url-normalization.ts`（www→apex 精确主机名 + 补尾斜杠，不碰 `/api/*` 与带扩展名路径）+ 三条 301（host → `/blog/*` → 斜杠）+ 5 条源码级守卫 + 线上验收脚本 `tests/scripts/p168b9-index-normalization-check.mjs` 入库；顺带 **32 条模板注释挪进 frontmatter** ⇒ 每页回收 **2,511 B**、page-size 余量 456 B → **2,967 B** + 新守卫「模板注释不进产物」；桶归类工具 + 622 条清单 fixture 入库 ⇒ 「622 / 355」可复算；CF 的 www→apex 规则降级为**可选加速层**；不碰 `src/engines/**` | 2026-12-29 |
| `2026-12-29-p168b10-worker-url-normalization.md` | P168 批次 10 —— 把 URL 规范化搬到**真正生效的那一层**（CF Worker 入口）：⭐⭐⭐ **批次 9 的两条 301 一次都没跑过，而守卫是绿的** —— 部署后线上实测 `www` 与「无尾斜杠」两个变体**仍返回 200** ⇒ 根因 = **Astro 中间件对预渲染页根本不执行**（实测 `@astrojs/cloudflare` v10.4.2 的 `createExports.fetch` 拿不到 routeData 就直接 `env.ASSETS.fetch` 把页面 200 掉 ⇒ **437 个预渲染页一个都碰不到中间件**；对照实测 `/{lang}/blog/*` 是 on-demand ⇒ 中间件执行 ⇒ P155 规则一直有效）⇒ **落点 = Worker 入口**（四个候选里唯一既覆盖全部页面、又能被 CI 断言「效果」的位置：中间件 ❌ / `_redirects` ❌（只治理静态响应 + `include:["/*"]`）/ CF Dashboard ⚠️（CI 验不了 ⇒ 静默失败））⇒ 新增 `src/lib/url-normalization.mjs`（**纯 ESM 唯一真相源** —— 要逐字节复制进 `dist/_worker.js/` ⇒ Worker 运行时只吃 ESM；TS 版已删）+ `src/integrations/wrap-cf-worker.mjs`（`astro:build:done` 里把 Astro 入口改名 `astro-entry.mjs` + 复制规则 + 写 wrapper；**锚点 `createExports(` 找不到就抛错** ⇒ 静默跳过 = 又一次假绿；**只规范化 GET/HEAD** ⇒ `/api/feedback` 的 POST 不丢请求体）+ `src/middleware.ts` 删掉 host/slash 两条死规则（只留 P155 的 `/blog/*`）⇒ ⭐⭐ **守卫从「测接线」改成「测效果」**：新增 build-dep 守卫 `tests/url-normalization-effect-guard.test.ts`，**把构建产物当 Worker 跑**（mock `env.ASSETS`）⇒ 断言 www / 无尾斜杠的预渲染页**真的 301**、规范 URL 仍 200、`/blog/*` **仍一跳**（不能两跳）、POST 与带扩展名路径不被规范化、**dist 规则副本与 src 逐字节一致**；⭐⭐ **当场有牙**：两个变异各精确红 1 条（规则失效 ⇒ 只红效果第 3 条；dist 副本漂移 ⇒ 只红第 1 条）；**维度 3 scan**：平台规则（CF `_redirects` 只治静态响应）/ 关键库版本（⚠️ Astro 5 起 `output:'hybrid'` 已移除 ⇒ 升级前必须重做落点判断，登记欠账）/ 搜索判据（GSC 通行做法 = 301 到规范 URL）；不碰 `src/engines/**`、Roadmap/Phase | 2026-12-29 |
| `2026-12-30-p168b11-legacy-structure-redirects.md` | P168 批次 11 —— 收掉 48 条旧结构路径（404 → 301）：⭐⭐⭐ **「旧 slug 空间 = topic id 空间」** —— 批次 9/10 登记的欠账「注册表推导不出映射 ⇒ 要做 git 改名史考古」被实测**推翻**（GSC 实测的 **24 个旧 slug 全部**是 `src/data/topics.ts` 的 topic id，且**旧路径分类段与 topic 的 `letterId` 对应分类逐条吻合** ⇒ **映射零歧义**）；**落点 = CF Worker 入口（批次 10 那一层）**（旧路径不是预渲染页 ⇒ 中间件不执行）⇒ 新增 `src/lib/legacy-redirects.mjs`（纯 ESM 唯一真相源 · 逐字节复制进 `dist/_worker.js/`）+ `resolveRedirectTarget` 三段优先级（**旧结构先判** ⇒ 不两跳）+ 集成多复制一行（wrapper 零改动）；**守卫用 GSC 清单 + 主题注册表逐条复算表**（`from` 集合恰好 == **GSC 实测 slug 集合 × {en, zh} = 48 条** · `to` 按注册表复算 · `to` 确实存在 · `from` 非活页 · `to` 不成链 · 落在正确层）+ build-dep 效果守卫把产物当 Worker 跑（全部 48 条真 301 · 一跳到位 · 目标仍 200 · POST 不 301 · dist 副本逐字节一致）+ **变异台子 3 个变异各自精确红在预期断言上**；⚠️ **更正定位**：这些旧结构路径在 git 历史里从未作为路由存在过 ⇒ 是外链指向的路径 ⇒ 价值 =「硬 404 → 301 + 回收外链权重」；⭐⭐ **范围更正（独立代码评审扫出）**：GSC 只报了 25 条但**旧结构双语并行**（`knowledge-base-coverage` 同时报了 en 与 zh）⇒ 完整集合 = **24 slug × 2 语言 = 48 条**（另 25 个未实测到的 topic **不进表**）；**顺带量到索引率大头 53 条活页未收录**（已排除页面体积与模板词占比两个解释 ⇒ 301 修不了 ⇒ 另做取证）；**维度 3 scan**：CF `_redirects` 只治静态响应 / ⚠️ Astro 5 起 `output:'hybrid'` 已移除（升级前重做落点判断）/ GSC 通行做法 = 301 到规范 URL（**未收录的 URL 不应 301**）/ 站内零坏内链 ⇒ 旧结构纯站外来源；不碰 `src/engines/**`、Roadmap/Phase | 2026-12-30 |
| `2026-12-31-p168b13-guard-eyes.md` | P168 批次 13 —— 补复审扫出的盲区 + 更正两处文档算术：⭐⭐⭐ **独立复审判 PASS，但扫出 2 条 Important + 3 条 Minor**（审 `f95f7f3..5ffa099`）—— ⭐⭐ **I-1** F1 的新推导路径只解析 tier 的「等值部分」⇒ 路由条件变合取/析取时**活页集合被高估** ⇒ 断言假绿 ⇒ 修法 = **整条** `TOPICS.filter(...)` 参数必须是单条 tier 等值，否则**抛错**；⭐⭐ **I-2** 活页集合的「分类段」仍与期望值同源 ⇒ 修法 = 同时钉住路由的 `categories.find((c) => c.id === topic.letterId)`；⭐⭐ **两个新断言当场有牙**（台子新增变异 **F** 路由 tier 加合取 ⇒ 红 2 条 · **G** 路由 letter 映射改坏 ⇒ 红 2 条）；⚠️ **I-3** POST 断言收窄到「**我们这一层**」+ 写明平台层不在范围内；⚠️ **M-1** 手写正则剥注释会**删掉真代码** ⇒ 改用**已装的 typescript 在 AST 层剥**；⭐⭐ **M-2** 743 的分解混了两个快照（= 756）⇒ 正确 = **303+236+126+8+70 = 743**；⭐⭐ **M-3** 「87.9%」**推导写错（数字对）** ⇒ 真实推导 = **(438 − 53)/438**，⚠️ 评审判它「未证实」是**误判**；⚠️ **M-4** `src/lib/legacy-redirects.mjs` 头部数字过期 ⇒ **622 / 236 / 188**；⭐ 顺带更正批次 11 的「3 分类页」实为「**3 个静态壳页**」；**维度 3 scan**：平台规则 / 关键库版本（⚠️ Astro 5 `output:'hybrid'` 已移除）/ 搜索判据 / 新信号（解析器遇到不认识写法必须响亮失败 · 每个维度都要与期望值不同源 · 措辞不得强于证明）；不碰 `src/engines/**`、Roadmap/Phase、P155 中间件 | 2026-12-31 |
| `2026-12-30-p168b12-guard-teeth.md` | P168 批次 12 —— 补门禁：让「守卫有牙」成立：⭐⭐⭐ **独立代码评审判定 FAIL：产品行为没错，但两条核心声明当时是空话** —— 审 `d7a75f9..f95f7f3` ⇒ 0 环 / 0 两跳 / 48 条目标全部真实存在 / 范围声明与事实相符 ⇒ 但 **F1 恒真式**（活页集合与期望值**共用同一个** `topicPageSuffix()` ⇒ 永不相差 ⇒ tier 一变线上就是 301 → 404）与 **F2 空断言**（mock 的 `env.ASSETS` 对**任意 URL** 都返 200 ⇒「目标页仍 200」证明不了目标存在）两条 major ⇒ **「守卫有牙」与「301 指向 404 必被机器拦住」都不成立** ⇒ 修法 = 活页集合改由**路由源码**推导（三个主题页路由各自的 tier 条件）+ mock 改**照 dist 真实文件**回答并加**负对照** ⇒ 新台子 `tests/scripts/p168b12-guard-teeth-mutation.mjs` 两个变异各自**精确红 1 条**（D tier 1→2 / E 挪走目标页）⇒ 另修 4 条 minor（F3 blog 两跳登记为已知代价 / F4 剥注释 / F5 不吞异常 / F6 `pageMap` 导出断言）+ F8 文档数字更正（872 变体 = 436×2，根页不参与）；⭐⭐⭐ **顺带把「索引率 35.7%」拆开**：未编入 743（**12-17 覆盖率导出自洽分解**）= 备用网页 303 + 404 236 + 重定向 126 + noindex 8 + 已抓取-未收录 70；**12-25 URL 清单**（另一个快照）alternate 304（**297 条是变体**）+ crawledNotIndexed 82（58 条 URL → **53 个不同的活页**）+ notFound 236 ⇒ **页面级真实收录率 ≤ 87.9% = (438 − 53)/438** ⇒ 批次 10/11 的 301 正是收掉变体的动作 ⇒ **不需要动 `src/engines/**`**；⭐⭐⭐ **53 条未收录活页的取证结论**：排除孤儿页 / 薄页 / 重复页 / 技术问题 / 从没进过索引（**53 条里 45 条曾有展示量**）五个解释 ⇒ **唯一有区分度的是语言**（51 en vs 2 zh）⇒ 四条技术路全堵死 ⇒ 需 user 拍板；**维度 3 scan**：CF `_redirects` 只治静态响应 / ⚠️ Astro 5 起 `output:'hybrid'` 已移除 / GSC 通行做法 = 301 到规范 URL（**未收录的 URL 不应 301**）/ 新信号（评审：存在性断言不得与期望值同源 · mock 必须有负对照 · 字符串断言前先剥注释 · `catch` 吞异常 = 把崩溃变成通过）；不碰 `src/engines/**`、Roadmap/Phase、P155 中间件 | 2026-12-30 |

### 其它

| 文件 | 标题 | 日期 |
|---|---|---|
| `2026-07-22-header-dropdown-mutex.md` | Header Dropdown Mutex — Implementation Plan | 2026-07-22 |
| `2026-07-30-v3-render-66-engines-batch-fix.md` | P138 — V3 渲染层 66 引擎批量补齐 Implementation Plan | 2026-07-30 |
| `2026-08-28-feat-merge-retro.md` | Feat Merge Retroactive Implementation Plan | 2026-08-28 |
| `2026-08-28-meta-qoder-migration.md` | Meta: Qoder Migration + AGENTS.md Constitution Implementation Plan | 2026-08-28 |
| `2026-08-31-last-modified-header.md` | Last-Modified + Sitemap lastmod Injection Implementation Plan (P149) | 2026-08-31 |

## 类别计数

| 类别 | 数量 |
|---|---|
| 0 · Foundational / Schema / i18n / SEO / Deploy / Audit (pre-P) | 27 |
| 1 · P0 — Content Pages | 4 |
| 2 · P1 — Schema / Blog Markdown | 2 |
| 3 · P2 — LocalStorage trilogy | 3 |
| 4 · P3 — Auth / Sync / Migration | 3 |
| 5 · P4-P16 — Calculator batches | 15 |
| 6 · P17b+ — Tech Debt / Cleanup / Audit (含 v2-strategy) | 14 |
| 7 · Multi-language mirrors | 1 |
| 8 · Excluded (pr-body) | 1 |
| 9 · P48+ — 后续批次（P48 → P168） | 61 |
| **目录文件总数** | **132** |

---

## 维护约定

- INDEX 是 navigator，**不**追踪 plan 的 ship status（memory 文件负责）。
- 新 plan 落盘后必须在本 INDEX 同步加一行 + 更新计数。
- 文件排序：**日期升序**；同日内按字母序。
- PR body 模板不收入本 INDEX（保留在目录但单独列 Section 8）。
- P4-P16 calculator batches 中如有 review-only plans（无独立 plan 文件），在 Section 5 注释行说明。
