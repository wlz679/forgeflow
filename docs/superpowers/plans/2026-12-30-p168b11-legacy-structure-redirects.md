# P168 批次 11 · 收掉 48 条旧结构路径（404 → 301）

> **日期**: 2026-12-30 · **状态**: 实施中 · **里程碑**: AdSense 复审就绪度 · 第 3 条（索引率）
> **前置**: [`2026-12-29-p168b10-worker-url-normalization.md`](./2026-12-29-p168b10-worker-url-normalization.md)

**Goal**: 把旧结构路径（`/{lang}/{分类}/{旧slug}/`）改成 301，指向语义最接近且**确实存在**的现存页面。**范围 = 48 条**（24 slug × en/zh），不止 GSC 恰好列出的 25 条（见 §1.3）。

**Architecture**: 落点复用批次 10 已验证的 **CF Worker 入口**（不是 Astro 中间件）。新增一份纯 ESM 的旧结构表（唯一真相源），逐字节复制进 `dist/_worker.js/`；重定向决策仍由 `resolveRedirectTarget(url)` 统一出口 ⇒ **wrapper 本身零改动**。

**Tech Stack**: Astro 4.16 + `@astrojs/cloudflare` v10.4.2 · Node ESM（Worker 运行时只吃 ESM）· node:test + tsx。

## Global Constraints

- 不改 `src/engines/**` 的**语义**；不擅自改 Roadmap / Phase。
- `bing-block-urls.csv` **永不入库**（必须显式 `git add -- ':(literal)...'`）。
- 新增实测/验收脚本进 `tests/scripts/`，**文件名不能带 `.test.ts` / `.test.mjs`**（`tests/build-dep-suites.mjs` 的 `walkTestSuites` 只收该后缀 ⇒ 否则套件计数漂移、meta-守卫变红）。
- 脚本内相对路径按**仓库根**算，必须从仓库根跑。
- commit 前先问 user（带选项 + 推荐项）；push 前必须先 `git fetch` 并确认 0 behind。

## 1. 为什么有这一批

批次 9/10 把「同一个页面的第二个入口」（www / 无尾斜杠）收掉了，但 GSC 清单里还有一类**不是入口重复、是真 404** 的 URL 没处理：旧结构路径 `/{lang}/{分类}/{旧slug}/`。

### 1.1 取证（可复算）

清单 = `tests/fixtures/p168-gsc/index-url-lists-2026-12-25.json`（**真实 GSC 导出**，域名属性 `sc-domain:forgeflowkit.com`，2026-12-25）。去重后 **492 条**：

| 桶 | 条数 | 构成 |
| --- | --- | --- |
| 未找到(404) | 181 | **旧结构 25** · blog 133（P155 中间件已覆盖，实测 0 条 301→404）· 垃圾外链 23（站外产生，修不了） |
| 已抓取-未编入索引 | 77 | 53 条页面存在（**索引率的大头**）· 24 条是 `/blog/best-*`（P155 会 301） |
| 备用网页 | 234 | www / 无尾斜杠变体 ⇒ 批次 9/10 已用 301 收掉 |

⇒ **25 条旧结构路径全部落在 notFound 桶** ⇒ Google 抓到它们并拿到 404 ⇒ 是真 404，不是「另一个入口」。

### 1.3 ⭐⭐ 范围更正：25 → 48（独立代码评审扫出来的）

GSC 清单只报了 **25** 条，但**旧结构在两种语言下都存在**：清单里 `knowledge-base-coverage` 就**同时**报了 en 与 zh 两条 404 ⇒ 旧站是双语并行的 ⇒ Google 只是**恰好**报出了其中一部分。

⇒ 只收 25 条 ⇒ 留下 **23 条**同 slug 的另一语言仍是硬 404（**实测**：线上全 404，而对应目标页全 200）⇒ **范围声明不等于事实**（违反 AGENTS.md 宪法）。

⇒ 完整集合 = **24 个 slug × 2 语言 = 48 条**（24 个 slug **全部来自 GSC 实测**，没有一个 slug 是凭空加的）⇒ 守卫按「GSC 实测 slug 集合 × {en, zh}」复算。

⚠️ **不做的事**：另外 25 个 topic（TOPICS 共 49 个，GSC 只实测到 24 个）**不进表** —— 没有证据表明它们的旧 URL 存在过 ⇒ 不凭空重定向。

### 1.2 ⭐ 一条要更正的定位

这 25 条**在本仓库 git 历史里从未作为路由存在过**（24 个 slug · 两种语言）：1489 个提交、页面结构自 2026-05-31 的 Astro scaffold 起就是 `/{lang}/{slug}.astro` + 分类页 + 主题页，**从来没有过无后缀的三段式路由**；站内也搜不到任何指向旧结构的内链（`src/` 全量 grep 零命中）。

⇒ 它们是**外部链接**指向的、我们从未提供过的路径。⇒ 价值定位 = **「把 25 个硬 404 变成 301 + 回收外链权重」**，不是「抢救我们自己的历史权重」。比批次 9 登记的欠账定位低一档，但成本也低。

## 2. 映射：48/48 确定（零 git 考古）

旧 slug 空间就是 `src/data/topics.ts` 的 **topic id 空间**。实测（`node --import tsx` 跑注册表对齐）：

- **24/24** 旧 slug 在 `TOPICS` 里找到同名 topic（GSC 实测的 25 条路径只覆盖 24 个 slug —— `knowledge-base-coverage` 被报了两种语言）；
- **24/24** 旧路径的分类段与该 topic 的 `letterId` 对应的 `categories[].slug` **逐条吻合**（两处独立信息对上 ⇒ 不是巧合）；
- **48/48** 目标页在 `dist/` 里**确实存在**（预渲染产物）⇒ 不会出现「301 指向 404」（那比 404 更糟：把权重交给另一个 404）。

| 旧路径（404） | 目标（现存页面） |
| --- | --- |
| `/${lang}/${cat}/${slug}/` | `/${lang}/${cat}/${target}/` |
| `/${lang}/${cat}/${slug}/` | `/${lang}/${cat}/${target}/` |
| `/${lang}/${cat}/${slug}/` | `/${lang}/${cat}/${target}/` |
| `/${lang}/${cat}/${slug}/` | `/${lang}/${cat}/${target}/` |
| `/${lang}/${cat}/${slug}/` | `/${lang}/${cat}/${target}/` |
| `/${lang}/${cat}/${slug}/` | `/${lang}/${cat}/${target}/` |
| `/${lang}/${cat}/${slug}/` | `/${lang}/${cat}/${target}/` |
| `/${lang}/${cat}/${slug}/` | `/${lang}/${cat}/${target}/` |
| `/${lang}/${cat}/${slug}/` | `/${lang}/${cat}/${target}/` |
| `/${lang}/${cat}/${slug}/` | `/${lang}/${cat}/${target}/` |
| `/${lang}/${cat}/${slug}/` | `/${lang}/${cat}/${target}/` |
| `/${lang}/${cat}/${slug}/` | `/${lang}/${cat}/${target}/` |
| `/${lang}/${cat}/${slug}/` | `/${lang}/${cat}/${target}/` |
| `/${lang}/${cat}/${slug}/` | `/${lang}/${cat}/${target}/` |
| `/${lang}/${cat}/${slug}/` | `/${lang}/${cat}/${target}/` |
| `/${lang}/${cat}/${slug}/` | `/${lang}/${cat}/${target}/` |
| `/${lang}/${cat}/${slug}/` | `/${lang}/${cat}/${target}/` |
| `/${lang}/${cat}/${slug}/` | `/${lang}/${cat}/${target}/` |
| `/${lang}/${cat}/${slug}/` | `/${lang}/${cat}/${target}/` |
| `/${lang}/${cat}/${slug}/` | `/${lang}/${cat}/${target}/` |
| `/${lang}/${cat}/${slug}/` | `/${lang}/${cat}/${target}/` |
| `/${lang}/${cat}/${slug}/` | `/${lang}/${cat}/${target}/` |
| `/${lang}/${cat}/${slug}/` | `/${lang}/${cat}/${target}/` |
| `/${lang}/${cat}/${slug}/` | `/${lang}/${cat}/${target}/` |
| `/${lang}/${cat}/${slug}/` | `/${lang}/${cat}/${target}/` |
| `/${lang}/${cat}/${slug}/` | `/${lang}/${cat}/${target}/` |
| `/${lang}/${cat}/${slug}/` | `/${lang}/${cat}/${target}/` |
| `/${lang}/${cat}/${slug}/` | `/${lang}/${cat}/${target}/` |
| `/${lang}/${cat}/${slug}/` | `/${lang}/${cat}/${target}/` |
| `/${lang}/${cat}/${slug}/` | `/${lang}/${cat}/${target}/` |
| `/${lang}/${cat}/${slug}/` | `/${lang}/${cat}/${target}/` |
| `/${lang}/${cat}/${slug}/` | `/${lang}/${cat}/${target}/` |
| `/${lang}/${cat}/${slug}/` | `/${lang}/${cat}/${target}/` |
| `/${lang}/${cat}/${slug}/` | `/${lang}/${cat}/${target}/` |
| `/${lang}/${cat}/${slug}/` | `/${lang}/${cat}/${target}/` |
| `/${lang}/${cat}/${slug}/` | `/${lang}/${cat}/${target}/` |
| `/${lang}/${cat}/${slug}/` | `/${lang}/${cat}/${target}/` |
| `/${lang}/${cat}/${slug}/` | `/${lang}/${cat}/${target}/` |
| `/${lang}/${cat}/${slug}/` | `/${lang}/${cat}/${target}/` |
| `/${lang}/${cat}/${slug}/` | `/${lang}/${cat}/${target}/` |
| `/${lang}/${cat}/${slug}/` | `/${lang}/${cat}/${target}/` |
| `/${lang}/${cat}/${slug}/` | `/${lang}/${cat}/${target}/` |
| `/${lang}/${cat}/${slug}/` | `/${lang}/${cat}/${target}/` |
| `/${lang}/${cat}/${slug}/` | `/${lang}/${cat}/${target}/` |
| `/${lang}/${cat}/${slug}/` | `/${lang}/${cat}/${target}/` |
| `/${lang}/${cat}/${slug}/` | `/${lang}/${cat}/${target}/` |
| `/${lang}/${cat}/${slug}/` | `/${lang}/${cat}/${target}/` |
| `/${lang}/${cat}/${slug}/` | `/${lang}/${cat}/${target}/` |
推导规则（守卫会逐条复算）：`to = /{lang}/{categories[topic.letterId].slug}/{topic.id}-{tier === 'comparison' ? 'compare' : 'guide'}/`。

## 3. 落点：必须是 Worker 入口

旧路径**不是预渲染页** ⇒ `app.match` 返回 null ⇒ `env.ASSETS` 直接 404 ⇒ **Astro 中间件不会执行**（批次 9/10 已实测这层对预渲染页是死代码）。

⇒ 落点 = `src/integrations/wrap-cf-worker.mjs` 包装出来的 `dist/_worker.js/index.js`（批次 10 已上线验证：872 个变体全部 301）。

⚠️ 旧路径与批次 10 的斜杠规则会撞：`/{lang}/{cat}/{slug}`（无尾斜杠）同时命中斜杠规则 ⇒ **旧结构判定必须先于斜杠规范化**，否则会先 301 到「加了斜杠的旧路径」再 301 到目标 ⇒ 两跳链（权重掉）。

## 4. 实施

### 4.1 表（唯一真相源 · 纯 ESM）

新增 `src/lib/legacy-redirects.mjs`：

- `LEGACY_REDIRECTS` —— 48 条 `{ from, to }`（静态数据，Worker 运行时只吃 ESM ⇒ 不能在运行时 import TS 注册表）；
- `resolveLegacyRedirect(pathname)` —— 按 `from`（去掉尾斜杠后）查表，命中返回 `to`，否则 null。

### 4.2 规则（决策出口不变）

`src/lib/url-normalization.mjs` 的 `resolveRedirectTarget(url)` 扩成三段优先级：

1. **旧结构**（先）⇒ 目标 = `canonical origin + to + search`（www 也一步到位，不两跳）；
2. **www → apex**；
3. **补尾斜杠**（host 与斜杠仍合并成一跳）。

⚠️ 两种规则的 host 处理**都**要归一到 `https://forgeflowkit.com` ⇒ 旧结构 + www 命中时只跳一次。

### 4.3 包装

`src/integrations/wrap-cf-worker.mjs` 增加**一行**：把 `src/lib/legacy-redirects.mjs` 逐字节复制进 `dist/_worker.js/legacy-redirects.mjs`（与 `url-normalization.mjs` 同一机制）。wrapper 本身**不需要改**（决策出口没变）。

## 5. 守卫：表必须能被机器复算

| 守卫 | 类型 | 守什么 |
| --- | --- | --- |
| `tests/legacy-redirects-guard.test.ts` | 源码级 | ① 表的 48 条 `from` **恰好等于**「GSC 实测 slug 集合 × {en, zh}」（不多不少）② 每条 `to` **逐条按注册表复算**（`TOPICS` + `categories`）③ `to` 在注册表里**确实存在**（topic 页）④ `from` 不是任何活页面（不把活页重定向走）⑤ `to` 不会再被本批规则二次重定向（不成链）⑥ 表落在正确的层（复制进 dist + 接线在 `resolveRedirectTarget`） |
| `tests/legacy-redirects-effect-guard.test.ts` | build-dep | 把 `dist/_worker.js/index.js` 当 Worker 跑（mock `env.ASSETS`）：① 全部 48 条旧路径**真的 301** 且 Location 正确 ② 无尾斜杠 / www 变体**一跳**到位 ③ 目标页仍 200 ④ POST 不被 301 ⑤ dist 里的表副本与 src **逐字节一致** |

⚠️ **表不是「写死的期望值」**：它是**数据**，但每条都被上面 ①②③ 用注册表**重新推导并比对** ⇒ 抄错一个字母就红。

## 6. 验收

- `tsc --noEmit` exit 0
- 全量套件（新增 2 个套件 ⇒ 计数 307 → 309）0 失败
- `pnpm build` ⇒ `dist/_worker.js/` 里 wrapper + 两份规则副本
- **变异台子入库** `tests/scripts/p168b11-legacy-redirects-mutation.mjs`：两个变异各精确红 1 条且互相隔离；还原后 src/dist sha256 一致
- 线上验收：48 条旧路径 × 3 变体 = 144 个全部 301 且一跳到位、48 个目标页全部 200（部署后跑）

## 7. 维度 3 scan

- **平台规则**：CF `_redirects` / `_headers` 只治静态资源响应（旧结论复核，仍不适用；何况旧路径是动态 404，更不可能靠它）。
- **关键库版本**：⚠️ Astro 5 起 `output:'hybrid'` 已移除（本仓库仍 4.16.19 ⇒ 当下无影响，**升级前必须重做落点判断**）—— 欠账不变。
- **搜索判据**：GSC 通行做法 = 301 到规范 URL ⇒ 本批做法一致；已抓取但未收录的 URL **不应** 301（那会掩盖真实问题）⇒ 只对**实测 slug** 的两种语言动手（48 条）；另 25 个未实测到的 topic 不进表。
- **新信号**：站内零坏内链（`src/` 全量 grep 零命中）⇒ 旧结构纯站外来源，不需要配套改内链。

## 8. 不做 / 欠账

- **53 条「已抓取-未编入索引」的活页**（37 英文工具页 + 13 主题页 + 3 分类页）—— 实测已排除「页面体积」「模板词占比」两个解释 ⇒ 原因在权重/抓取那一侧，**301 修不了**，另做取证（若最终动内容 ⇒ `src/engines/**` 语义 ⇒ 需 user 拍板）。
- 23 条垃圾外链（站外产生，修不了）。
- Astro 5 升级前重做落点判断。
- CF Dashboard 的 www→apex（Worker 入口已覆盖 ⇒ 可选加速层，user 手工）。
