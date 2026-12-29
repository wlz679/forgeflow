# Components Index

> **Astro 组件目录索引** — `src/components/` 下 18 个 `.astro` 组件，按用途 tier 分组。
> **总数验证:** 18 components / 631 LOC (Windows CRLF warning on `article-freshness-calculator.ts` 仅是 pre-existing line-ending issue)
> **最后更新:** 2026-07-19 (P43 batch)

---

## 顶层结构

```
src/components/
├── INDEX.md (本文件)
└── 19 .astro 组件 — 按用途分 5 tier
    ├── Layout tier (2):     Header.astro · Footer.astro
    ├── List tier (2):       ToolCard.astro · CategoryOtherNav.astro
    ├── Category tier (4):   CategoryHero · CategoryGuides · CategoryFaq · CategorySection
    ├── Tool-page tier (9):  ResultCard · RelatedTools · RecentViewed · HistoryList · HowToUse · FAQ · EeatTrustBlock · CopyButton · DecisionSupport
    └── Utility tier (1):    SearchBar.astro
```

| Tier | Components | Total LOC | Avg LOC |
|---|---|---|---|
| Layout (per-page) | 2 | 159 | 79.5 |
| List rendering | 2 | 58 | 29 |
| Category-specific | 4 | 112 | 28 |
| Tool-page widget | 9 | 347 | 38.6 |
| Utility | 1 | 25 | 12.5 |
| **Total** | **19** | **701** | **36.9** |

---

## 1 · Layout tier — 跨页面 chrome (per-page, 26 consumer files each)

| Component | LOC | Props / Purpose | Consumers |
|---|---|---|---|
| `Header.astro` | 126 | Logo + nav + lang toggle + Clerk/Supabase env-aware auth + sync menu. Reads `categories` from `src/data/categories.ts`. Builds other-language URL via path-segment swap. | 26 |
| `Footer.astro` | 33 | Legal links (privacy/terms/contact/about) per lang. i18n via `t()` + `getLang()`. | 26 |

**Env-awareness invariant**: `Header` checks `hasClerkEnv()` / `hasSupabaseEnv()` at SSR time and conditionally renders auth/sync UI. Missing env → blocks don't render (no client-side crashes). Per P15 polish, `tests/scripts/check-clerk-env.mjs` warns but doesn't fail.

---

## 2 · List rendering tier — cards + nav lists (15 consumers each)

| Component | LOC | Props | Consumers |
|---|---|---|---|
| `ToolCard.astro` | 33 | `{ slug, title, description }` — card link to a single tool. Favorite star toggle (declarative `data-favorite-toggle` hook, JS layer handles events). | 15 |
| `CategoryOtherNav.astro` | 25 | `{ currentCategoryId, categories[] }` — horizontal nav of all categories except current. Filters in frontmatter. | 15 |

---

## 3 · Category tier — category landing page blocks (6 consumers each)

| Component | LOC | Props |
|---|---|---|
| `CategoryHero.astro` | 32 | `{ categoryId, categoryName, categoryDesc, toolCount }` — hero with category metadata + tool count + **派生的「最近审核」日期**（P168：真值源 `src/lib/content-review-dates.ts`，与工具页同一口径） |
| `CategoryGuides.astro` | 22 | `{ categoryId, manualGuides[] }` — 3 manual guides |
| `CategoryFaq.astro` | 26 | `{ categoryId, faqItems[] }` — 5 pre-translated FAQ items per category |
| `CategorySection.astro` | 20 | `{ id, name, description, tools[] }` — sectioned tool grouping within category page (wraps `ToolCard` list) |

These 4 components are rendered ONLY on category landing pages (`src/pages/[lang]/[category].astro` × 15 categories × 2 langs = 30 page renders). Updating one tier-3 component touches 6 consumer files (the category page + 5 cross-listing refs).

---

## 4 · Tool-page widget tier — `[slug].astro` per-engine blocks (1-2 consumers each)

| Component | LOC | Props | Consumers |
|---|---|---|---|
| `ResultCard.astro` | 82 | `{ text, index, hideIndex? }` — wraps a single result block from `generate()`. Has internal `CopyButton` import. Strips `💡 Tip:` lines; shows title + body. | 2 |
| `RelatedTools.astro` | 20 | `{ tools[] }` — flex-wrap chips linking to related tools (per `internal-links.ts` 4-algorithm) | 1 |
| `RecentViewed.astro` | 24 | `{ lang }` — data-driven (LS `recent_viewed` key); `data-recent-container` hook, init layer populates | 1 |
| `HistoryList.astro` | 29 | `{ lang }` — full-page view of LS history snapshots; `data-history-count` hook | 1 |
| `HowToUse.astro` | 21 | `{ steps[], title? }` — numbered steps list; `title` 可选（P168 批次 8：工具页传**带工具短名**的标题 ⇒ 100 页互不相同），缺省回落 `t('how_to_use.title')` | 1 |
| `FAQ.astro` | 26 | `{ items[] }` — collapsible Q+A list | 1 |
| `EeatTrustBlock.astro` | 51 | `{ reviewedBy, dataReviewedAt, sources[], author, bioLink? }` — EEAT trust signals per content-depth spec；`bioLink?` 可选（P168 批次 8：指向全站编辑标准页 `/about#editorial-standards` 的补充链接） | 1 |
| `CopyButton.astro` | 24 | `{ text }` — clipboard copy button with `data-copy` hook + label i18n. Used ONLY inside `ResultCard`. | 0 (transitively via `ResultCard`) |
| `DecisionSupport.astro` | 78 | `{ goal, recommendation, constraint, nextTool, sampleOutput }` — P168 批次 3 的「🧭 算完之后」区块：**四层静态内容**（决策问题 / 据此该怎么定 / 适用边界 / 下一步工具，SSR 进 `<main>` 可见正文）+ 一层动态建议（容器 `#decision-next-step`，由 `src/scripts/decision-support.client.ts` 在用户点计算后填入引擎刚算出的 💡 Tip）。⭐ **决策支持只有这一个家** —— 引擎输出里的 🧭 决策四段已整段迁进 i18n（双语），否则同页会出现两处决策建议（实测逐字重叠 7.4%）。**只渲染已激活的工具**（判定 = 四个 i18n 键是否存在 ⇒ 不维护「已激活清单」，清单会漂、键不会）。⭐ **迁出 = 三件事**（翻译进 locale + 从引擎删除 + 补真动态 Tip）—— P168 B3-1 已迁 4 个工具（burn-rate / ltv-by-channel / gdpr-fine / cac），实测同页逐字重叠 en 0.00% / zh 0.00% ⇒ 零重复是**结构性**的 | 1 (`[lang]/[slug].astro`) |

**CopyButton caveat**: 0 direct consumer files because grep searches for `components/CopyButton` literal; actual usage is `import CopyButton from './CopyButton.astro'` inside `ResultCard.astro`. INDEX records consumer count via transitive scan to avoid this grep trap.

---

## 5 · Utility tier — cross-page utilities (1-4 consumers)

| Component | LOC | Props | Consumers |
|---|---|---|---|
| `SearchBar.astro` | 14 | None — `<input type="search" id="tool-search">` with JS init layer | 1 |
| ~~`AdUnit.astro`~~ | — | *Removed in P140a — see `docs/superpowers/specs/2026-07-31-adsense-low-value-content-fix-design.md` §4. Google AdSense Auto Ads handles all ad placement via the global script in `BaseLayout.astro`.* | — |

---

## Consumer count crosswalk

`grep -rln "<ComponentName>" src/` counts (corrected for transitive imports):

| Component | Direct | Transitive | Total reach |
|---|---|---|---|
| Header | 26 | 0 | 26 |
| Footer | 26 | 0 | 26 |
| ToolCard | 15 | + CategorySection | 16 |
| CategoryOtherNav | 15 | 0 | 15 |
| ResultCard | 2 | + CopyButton (inside) | 3 |
| CopyButton | 0 | via ResultCard | 1 indirect |
| All others | 1 | 0 | 1 |

---

## 维护约定

- **navigator, not catalog** — INDEX 列 props shape + 用途 + LOC + consumer count; 不重述 template markup
- 新增 component 必须：(1) 添加到合适 tier section；(2) 若有 props interface 简述 1 行；(3) 更新 consumer count
- Tier 1-2 components (Header / Footer / ToolCard / CategoryOtherNav) 修改需 cascade review (15-26 consumer impact)
- Tier 3 components 修改前先检查所有 6 consumer files (category landing pages)
- Tier 4-5 components 修改 isolated (1-3 consumers)
- `ResultCard` 内部 import 变化会触发 `CopyButton` cascade；一起 review

---

## 与其他 INDEX 的关系

| Surface | Scope | Audience |
|---|---|---|
| `src/engines/INDEX.md` (P39) | 100 engines × 15 subdirs | Engines contributors |
| `src/data/INDEX.md` (P40) | 6 top-level + tools/ 16 barrels | Data contributors |
| `src/components/INDEX.md` (P43, 本文件) | 18 .astro components × 5 tiers | UI contributors / Astro template reviewers |

P39 + P40 + P43 = src/ 树三 INDEX triad，覆盖 engines (logic) + data (metadata) + components (UI) 三大资产。
