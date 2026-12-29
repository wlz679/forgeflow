# P168 批次 9 —— 索引面收敛：URL 规范化 301 + 模板注释归位

> **一句话**：⭐⭐ **「收录率下滑」不是一个数，是 622 条 URL —— 而 355 条里没有一条是内容问题，是同一个页面有两个可访问的 URL。**
> 目标 = AdSense 复审就绪度 · 第 3 条（索引率 35.7% 且在下滑）的仓库侧收敛。

## 1 · 取证（2026-12-29，全部实测）

### 1.1 GSC「网页索引编制」快照（数据更新 2026-12-25）

| 指标 | 值 |
|---|---|
| 已编入索引 | 396 |
| 未编入索引 | 762 |
| 备用网页（有适当的规范标记） | **304** |
| 未找到 (404) | 236 |
| 网页会自动重定向 | 132 |
| 被 noindex 排除 | 8 |
| 已抓取 - 尚未编入索引 | **82** |
| 已发现 - 尚未编入索引 | 0 |

### 1.2 三张清单逐条抓取（浏览器导出，共 622 条）

「备用网页」304 + 「404」236 + 「已抓取-尚未编入」82。逐条与本地 `dist/`（438 页）比对后归类：

| 桶 | 条数 | 含义 | 本批处置 |
|---|---|---|---|
| **liveDup** | **355** | 去掉 www / 补上尾部斜杠后**就是一个活着的页面** ⇒ 同一页两个入口 | ✅ 本批修 |
| blog | 219 | `/{lang}/blog/*`（含 2 条裸 `/{lang}/blog/`）⇒ P155 的中间件规则已覆盖（实测生产上 301 正常；快照那批是旧抓取结果） | 已修 |
| 旧结构路径 | 25 | 旧分类前缀 + 旧 slug（如 `/zh/saas-metrics/arr-multiple-valuation/`）⇒ 需历史 slug→新 slug 映射 | ❌ 登记欠账 |
| 垃圾外链 | 23 | `/img`、`/image)`、`/min` … ⇒ 站外垃圾链接 | 修不了 |

### 1.3 站内自查（结论：**站内结构没问题**）

- 438 页**零坏内链、零坏锚点、canonical 全部自指、无 query 链接**
- sitemap 432 条 vs dist 438 页 ⇒ 差额正好是 6 个**故意排除**的 shell 页（history/favorites/recent）+ 404
- 90 组 guide↔benchmark 正文只重合 **27–30%** ⇒ 够不到重复阈值，不制造「备用网页」

⇒ **+86 备用网页 / +32 404 不是站内结构造成的。**

### 1.4 两个「第二入口」实测坐实

| 变体 | 实测 |
|---|---|
| `www.forgeflowkit.com/en/saas-metrics/` vs apex | **61,833 B，逐字节相同**，两边 canonical 都是 apex |
| `forgeflowkit.com/en/solopreneur-mrr-calculator`（无尾部斜杠）vs 带斜杠版 | **159,912 B，逐字节相同**，两边 canonical 都指向带斜杠版 |

⇒ 这两类 URL 就是 GSC 说的「备用网页（有适当的规范标记）」。

## 2 · 落点（为什么在中间件）

`dist/_routes.json` 的 `include` 是 `["/*"]`（只排除 `/`、`/_astro/*`、`/og/*`、`/ads.txt`、`/favicon.svg`、`/llms.txt`）⇒ **所有页面请求都由 Pages Function 处理** ⇒ Cloudflare 文档明写 `_redirects` 对 Pages Function 处理的请求**不生效** ⇒ 301 必须落在应用层（与 P155 的 `/blog/*` 规则同一处）。

## 3 · 做什么

1. **`src/lib/url-normalization.ts`（新）** —— 两条纯函数：
   - `resolveHostRedirect(hostname)`：www → apex（**精确匹配**主机名，`www.evil-forgeflowkit.com` 之类不动）
   - `resolveSlashRedirect(pathname)`：缺尾部斜杠 → 补上（**不碰** `/api/*`（POST 接口）与带扩展名的路径（`/robots.txt` / `/sitemap-index.xml`））
2. **`src/middleware.ts`（改）** —— 三条 301 依次：host → `/blog/*` → 斜杠；query string 原样带走。
3. **`tests/url-normalization-guard.test.ts`（新 · 5 条断言）** —— 规则语义 · **不成环** · **注册表里每个活页面的无斜杠形式都被收口** · 中间件真的接线（防死代码）。
4. **`tests/scripts/p168b9-index-normalization-check.mjs`（新 · 线上验收）** —— 对每个活页面构造两个变体逐个 HEAD，**只要还有一个返回 200 就报红**（部署后跑；未部署时报红是预期的）。
5. **模板注释归位（12 个文件 · 32 条注释）** —— Astro 模板里的 `<!-- -->` 会**原样进 HTML**（每页凭空多 ~2.5 KB，而 page-size 守卫余量只剩 **456 B**）⇒ 说明全部挪进 frontmatter（`//` 注释，绝不进产物）⇒ **可见文字一个字不变**（实测对照构建：同一 git 状态、只换 src 的两次构建 ⇒ **437/437 页剥注释+剥标签后逐字节相同**；唯一差异是每删一条注释 Astro 在原位留一个空格 ⇒ **空白位置**变化，不是内容变化 ⇒ HTML 语义等价）。⚠️ **实施中实测更正**：`{/* ... */}` **不进产物**（构建产物里标记串 0 次）⇒ 只有 `<!-- -->` 这一种需要搬 ⇒ 顺带更正「两种模板注释都会渲染」的旧说法（见 AGENTS.md 批次 9 note）。

## 4 · 不做什么（欠账）

- **25 条旧结构路径**（旧分类前缀 + 旧 slug）：需要历史 slug→新 slug 映射，当前注册表**推导不出来**（旧 slug 是 `arr-multiple-valuation`，现 slug 是 `solopreneur-arr-multiple-valuation-calculator`）⇒ 要做历史考古（git 内容文件改名史）⇒ 本批不做。
- **23 条垃圾外链**：站外产生，无解。
- **CF Dashboard 的 www→apex 规则**：中间件已覆盖 ⇒ 这条**变成可选的加速层**（省一次 Worker 往返），不是必需项。
- `src/engines/**` 的语义、Roadmap/Phase：不动。

## 5 · 验收

- `tsc --noEmit` exit 0 · 文档新鲜度守卫 **7/7** · AGENTS.md 元守卫（套件计数 **68 + 238 = 306**）**2/2**
- 新守卫 `tests/url-normalization-guard.test.ts` **5/5** · `tests/template-comment-output-guard.test.ts` **2/2**（源码级 + 产物级）
- **桶归类可复算**：622 条清单作为 fixture 入库（`tests/fixtures/p168-gsc/index-url-lists-2026-12-25.json`）+ 归类工具 `tests/scripts/p168b9-index-bucket-classify.mjs` ⇒ **liveDup 355 / blog 219 / 旧结构 25 / 垃圾外链 23**，合计 **622 == 622**；liveDup 在 GSC 桶里的分布 = 备用网页 **297** + 已抓取-未编入 **58**
- **产物级**：438 页 · **零 `<!--`** · 最大非根页 **201,833 B**（上限 204,800 B ⇒ **余量 2,967 B**；批次 8 时 204,344 B / 456 B ⇒ **每页回收 2,511 B**）
- **线上**（部署后）：`node tests/scripts/p168b9-index-normalization-check.mjs` ⇒ 变体全部不再是 200
- 全量套件 **11 批 / 2,035 断言 / 306 套件**（build-dep **68** + source-only **238**）/ `# fail 0` × 11
- **渲染结果对照验证**（worktree 里同一 git 状态、只换 `src/` 的两次构建）：**可见文字一个字不变**（实测对照构建：同一 git 状态、只换 src 的两次构建 ⇒ **437/437 页剥注释+剥标签后逐字节相同**；唯一差异是每删一条注释 Astro 在原位留一个空格 ⇒ **空白位置**变化，不是内容变化 ⇒ HTML 语义等价）
- ⚠️ **被本批改动弄坏的守卫必须一起修（判据跟着形态走）** —— 把模板注释搬进 frontmatter 之后，`tests/a11y-scattered.test.ts` 的 `/<a[^>]*>[^<]*<button/` 判据**匹配到了 frontmatter 注释里「`<a>` 嵌套 `<button>`」的字面量** ⇒ 精确报红。⇒ 修法 = **判据只看模板区**（frontmatter 不进产物 ⇒ 浏览器看不到）⇒ 抽出共享实现 `tests/_astro-template-region.ts`（一份实现、两处调用：a11y 守卫 + 模板注释守卫）⇒ **不是**去改注释的字面量（那是把判据的错误藏起来）。

**维度 3 scan**：基于信号 ① **GSC 的 URL 级清单**（本批的 622 条实测 ⇒ 备用网页 304 里 355 条是「第二入口」）② **CF Pages 的 `_routes.json` 形状**（`include:["/*"]` ⇒ 规范化必须落在中间件而非 `_redirects`）③ **站内自查的反证**（零坏链 ⇒ 站内结构不是成因 ⇒ 不要再往内容层找原因）④ **P155 的既有先例**（`/blog/*` 301 已证明中间件这条路可行）。