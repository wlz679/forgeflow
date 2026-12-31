// P168 批次 11 —— 旧结构路径 301 表（唯一真相源 · 纯 ESM）。
//
// 这是什么
// ----------
// 旧结构 = `/{lang}/{分类}/{旧slug}/`（三段式，末段**没有** -guide / -benchmark / -compare 后缀）。
// 现行结构 = `/{lang}/{slug}/`（工具页）· `/{lang}/{分类}/`（分类页）·
//             `/{lang}/{分类}/{topic}-guide|-benchmark|-compare/`（主题页）。
// ⇒ 分类段已废弃 ⇒ 旧路径的**分类段与 slug 都还在**，只是缺了主题页的后缀。
//
// 实测依据（GSC「网页索引编制」快照 2026-12-25，真实导出）
// ---------------------------------------------------------
// · 清单去重后 **622** 条 URL（alternate 304 + crawledNotIndexed 82 + notFound 236）；
//   **未找到(404) 桶 236 条** = 旧结构 **25** + blog **188**（P155 的中间件规则已覆盖）
//   + 垃圾外链 23（站外产生，修不了）。
//   ⚠️ 口径更正（2026-12-31 · 独立复审 M-4）：旧注释写的「492 条 / 404 桶 181 / blog 133」
//   是更早一版快照的数字，与当前 fixture（tests/fixtures/p168-gsc/index-url-lists-2026-12-25.json）
//   不符 ⇒ 已按 fixture 复算后改正。
// · 这 25 条**全部**落在 404 桶 ⇒ Google 抓到它们并拿到 404 ⇒ 是真 404，
//   不是「同一个页面的第二个入口」。
// · ⚠️ 这 25 条**在本仓库 git 历史里从未作为路由存在过**（1489 个提交，
//   页面结构自 2026-05-31 起就是 `/{lang}/{slug}.astro` + 分类页 + 主题页，
//   从来没有过无后缀的三段式路由；站内也无任何指向旧结构的内链）
//   ⇒ 它们是**外部链接**指向的、我们从未提供过的路径
//   ⇒ 价值 = 「把硬 404 变成 301 + 回收外链权重」，不是抢救历史权重。
//
// ⭐⭐ **范围 = 48 条，不止 GSC 列出的 25 条**（实测更正，2026-12-30）
// ----------------------------------------------------------------
// GSC 清单只报了 **25** 条，但**旧结构在两种语言下都存在**：同一个 slug 的 en 与 zh
// 变体**都是**旧 URL（清单里 `knowledge-base-coverage` 就同时报了 en 与 zh 两条 404
// ⇒ 旧站确实是双语并行的）⇒ Google 只是**恰好**报出了其中一部分。
// ⇒ 只收 25 条 ⇒ 留下 **23 条**同 slug 的另一语言仍是硬 404（实测：线上全 404，
//   而对应目标页全 200）⇒ **范围声明会不等于事实**。
// ⇒ 完整集合 = **24 个 slug × 2 语言 = 48 条**（24 slug 全部来自 GSC 实测，
//   没有一个 slug 是凭空加的）⇒ 守卫按「GSC 实测 slug 集合 × 2 语言」复算。
//
// 目标怎么定（可机器复算 ⇒ 见 tests/legacy-redirects-guard.test.ts）
// ----------------------------------------------------------------
// 旧 slug 空间就是 `src/data/topics.ts` 的 **topic id 空间**：25/25 旧 slug
// 在 TOPICS 里找到同名 topic；25/25 旧路径的分类段与该 topic 的 `letterId`
// 对应的 `categories[].slug` **逐条吻合**（两处独立信息对上 ⇒ 不是巧合）。
// ⇒ 目标 = `/{lang}/{categories[topic.letterId].slug}/{topic.id}-{tier === 'comparison' ? 'compare' : 'guide'}/`
//    （后缀依据：三个主题页路由的 getStaticPaths 分别只取 tier===1 / tier===1 / tier==='comparison'）。
// ⇒ 48/48 目标页在 dist 里**确实存在** ⇒ 不会出现「301 指向 404」（那比 404 更糟）。
//
// 为什么是静态数据、不是运行时从注册表算
// --------------------------------------
// 本文件要**逐字节复制**进 `dist/_worker.js/`（Cloudflare Worker 运行时只吃 ESM，
// 吃不了 TS）⇒ 运行时没法 import `src/data/topics.ts` ⇒ 表必须是静态数据。
// ⇒ 代价是「表可能与注册表漂移」⇒ **守卫逐条按注册表复算**（抄错一个字母就红）。
//
// ⚠️ 查表**必须早于**批次 10 的斜杠规范化：旧路径 `/{lang}/{cat}/{slug}`（无尾斜杠）
//   同时命中斜杠规则 ⇒ 若先补斜杠，就会「301 到加了斜杠的旧路径」再 301 到目标
//   ⇒ 两跳链（权重掉）。见 src/lib/url-normalization.mjs 的 resolveRedirectTarget。

/**
 * 旧结构路径 → 现存页面（48 条 = 24 slug × en/zh）。
 *
 * ⚠️ 这 48 条**不是**「写死的期望值」：守卫会用 GSC 清单（取 slug 集合）
 *   + 主题注册表**重新推导**并逐条比对（多一条、少一条、拼错一个字母都会红）。
 *
 * @type {ReadonlyArray<{ from: string, to: string }>}
 */
export const LEGACY_REDIRECTS = [
{ from: '/en/ai-cost-tools/ai-image-cost-optimization/', to: '/en/ai-cost-tools/ai-image-cost-optimization-guide/' },
  { from: '/zh/ai-cost-tools/ai-image-cost-optimization/', to: '/zh/ai-cost-tools/ai-image-cost-optimization-guide/' },
  { from: '/en/saas-metrics/arr-multiple-valuation/', to: '/en/saas-metrics/arr-multiple-valuation-guide/' },
  { from: '/zh/saas-metrics/arr-multiple-valuation/', to: '/zh/saas-metrics/arr-multiple-valuation-guide/' },
  { from: '/en/knowledge/article-freshness-optimization/', to: '/en/knowledge/article-freshness-optimization-guide/' },
  { from: '/zh/knowledge/article-freshness-optimization/', to: '/zh/knowledge/article-freshness-optimization-guide/' },
  { from: '/en/operations-inventory/carrying-cost-optimization/', to: '/en/operations-inventory/carrying-cost-optimization-guide/' },
  { from: '/zh/operations-inventory/carrying-cost-optimization/', to: '/zh/operations-inventory/carrying-cost-optimization-guide/' },
  { from: '/en/legal-compliance/consent-revenue-optimization/', to: '/en/legal-compliance/consent-revenue-optimization-guide/' },
  { from: '/zh/legal-compliance/consent-revenue-optimization/', to: '/zh/legal-compliance/consent-revenue-optimization-guide/' },
  { from: '/en/retention/customer-health-score-optimization/', to: '/en/retention/customer-health-score-optimization-guide/' },
  { from: '/zh/retention/customer-health-score-optimization/', to: '/zh/retention/customer-health-score-optimization-guide/' },
  { from: '/en/legal-compliance/dsar-cost-optimization/', to: '/en/legal-compliance/dsar-cost-optimization-guide/' },
  { from: '/zh/legal-compliance/dsar-cost-optimization/', to: '/zh/legal-compliance/dsar-cost-optimization-guide/' },
  { from: '/en/hiring-team/employee-cost-planning/', to: '/en/hiring-team/employee-cost-planning-guide/' },
  { from: '/zh/hiring-team/employee-cost-planning/', to: '/zh/hiring-team/employee-cost-planning-guide/' },
  { from: '/en/customer-support/first-response-time-optimization/', to: '/en/customer-support/first-response-time-optimization-guide/' },
  { from: '/zh/customer-support/first-response-time-optimization/', to: '/zh/customer-support/first-response-time-optimization-guide/' },
  { from: '/en/hiring-team/fully-loaded-employee-cost-optimization/', to: '/en/hiring-team/fully-loaded-employee-cost-optimization-guide/' },
  { from: '/zh/hiring-team/fully-loaded-employee-cost-optimization/', to: '/zh/hiring-team/fully-loaded-employee-cost-optimization-guide/' },
  { from: '/en/product-analytics/funnel-conversion-optimization/', to: '/en/product-analytics/funnel-conversion-optimization-guide/' },
  { from: '/zh/product-analytics/funnel-conversion-optimization/', to: '/zh/product-analytics/funnel-conversion-optimization-guide/' },
  { from: '/en/legal-compliance/gdpr-compliance-strategy/', to: '/en/legal-compliance/gdpr-compliance-strategy-guide/' },
  { from: '/zh/legal-compliance/gdpr-compliance-strategy/', to: '/zh/legal-compliance/gdpr-compliance-strategy-guide/' },
  { from: '/en/ai-cost-tools/gpu-cloud-cost-optimization/', to: '/en/ai-cost-tools/gpu-cloud-cost-optimization-guide/' },
  { from: '/zh/ai-cost-tools/gpu-cloud-cost-optimization/', to: '/zh/ai-cost-tools/gpu-cloud-cost-optimization-guide/' },
  { from: '/en/retention/grr-optimization/', to: '/en/retention/grr-optimization-guide/' },
  { from: '/zh/retention/grr-optimization/', to: '/zh/retention/grr-optimization-guide/' },
  { from: '/en/operations-inventory/inventory-turnover-optimization/', to: '/en/operations-inventory/inventory-turnover-optimization-guide/' },
  { from: '/zh/operations-inventory/inventory-turnover-optimization/', to: '/zh/operations-inventory/inventory-turnover-optimization-guide/' },
  { from: '/en/knowledge/knowledge-base-coverage/', to: '/en/knowledge/knowledge-base-coverage-guide/' },
  { from: '/zh/knowledge/knowledge-base-coverage/', to: '/zh/knowledge/knowledge-base-coverage-guide/' },
  { from: '/en/ai-cost-tools/llm-api-cost-optimization/', to: '/en/ai-cost-tools/llm-api-cost-optimization-guide/' },
  { from: '/zh/ai-cost-tools/llm-api-cost-optimization/', to: '/zh/ai-cost-tools/llm-api-cost-optimization-guide/' },
  { from: '/en/ai-cost-tools/llm-provider-comparison/', to: '/en/ai-cost-tools/llm-provider-comparison-compare/' },
  { from: '/zh/ai-cost-tools/llm-provider-comparison/', to: '/zh/ai-cost-tools/llm-provider-comparison-compare/' },
  { from: '/en/saas-metrics/mrr-growth-strategies/', to: '/en/saas-metrics/mrr-growth-strategies-guide/' },
  { from: '/zh/saas-metrics/mrr-growth-strategies/', to: '/zh/saas-metrics/mrr-growth-strategies-guide/' },
  { from: '/en/retention/net-revenue-retention/', to: '/en/retention/net-revenue-retention-guide/' },
  { from: '/zh/retention/net-revenue-retention/', to: '/zh/retention/net-revenue-retention-guide/' },
  { from: '/en/retention/nrr-vs-grr/', to: '/en/retention/nrr-vs-grr-compare/' },
  { from: '/zh/retention/nrr-vs-grr/', to: '/zh/retention/nrr-vs-grr-compare/' },
  { from: '/en/operations-inventory/reorder-point-optimization/', to: '/en/operations-inventory/reorder-point-optimization-guide/' },
  { from: '/zh/operations-inventory/reorder-point-optimization/', to: '/zh/operations-inventory/reorder-point-optimization-guide/' },
  { from: '/en/customer-support/resolution-time-optimization/', to: '/en/customer-support/resolution-time-optimization-guide/' },
  { from: '/zh/customer-support/resolution-time-optimization/', to: '/zh/customer-support/resolution-time-optimization-guide/' },
  { from: '/en/customer-support/support-cost-optimization/', to: '/en/customer-support/support-cost-optimization-guide/' },
  { from: '/zh/customer-support/support-cost-optimization/', to: '/zh/customer-support/support-cost-optimization-guide/' },
];

/** 查表键 = 去掉尾斜杠的旧路径（这样带斜杠与不带斜杠两种形式都命中）。 */
const LOOKUP = new Map(LEGACY_REDIRECTS.map((r) => [r.from.replace(/\/$/, ''), r.to]));

/**
 * 旧结构路径 → 目标路径。
 *
 * @param {string} pathname 请求路径
 * @returns {string | null} 目标路径（带尾斜杠），或 null（不是旧结构路径）
 */
export function resolveLegacyRedirect(pathname) {
  if (typeof pathname !== 'string' || !pathname.startsWith('/')) return null;
  const key = pathname.replace(/\/$/, '');
  return LOOKUP.get(key) ?? null;
}
