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
// · 去重后 492 条 URL；**未找到(404) 桶 181 条** = 旧结构 **25** + blog 133
//   （P155 的中间件规则已覆盖） + 垃圾外链 23（站外产生，修不了）。
// · 这 25 条**全部**落在 404 桶 ⇒ Google 抓到它们并拿到 404 ⇒ 是真 404，
//   不是「同一个页面的第二个入口」。
// · ⚠️ 这 25 条**在本仓库 git 历史里从未作为路由存在过**（1489 个提交，
//   页面结构自 2026-05-31 起就是 `/{lang}/{slug}.astro` + 分类页 + 主题页，
//   从来没有过无后缀的三段式路由；站内也无任何指向旧结构的内链）
//   ⇒ 它们是**外部链接**指向的、我们从未提供过的路径
//   ⇒ 价值 = 「把 25 个硬 404 变成 301 + 回收外链权重」，不是抢救历史权重。
//
// 目标怎么定（可机器复算 ⇒ 见 tests/legacy-redirects-guard.test.ts）
// ----------------------------------------------------------------
// 旧 slug 空间就是 `src/data/topics.ts` 的 **topic id 空间**：25/25 旧 slug
// 在 TOPICS 里找到同名 topic；25/25 旧路径的分类段与该 topic 的 `letterId`
// 对应的 `categories[].slug` **逐条吻合**（两处独立信息对上 ⇒ 不是巧合）。
// ⇒ 目标 = `/{lang}/{categories[topic.letterId].slug}/{topic.id}-{tier === 'comparison' ? 'compare' : 'guide'}/`
//    （后缀依据：三个主题页路由的 getStaticPaths 分别只取 tier===1 / tier===1 / tier==='comparison'）。
// ⇒ 25/25 目标页在 dist 里**确实存在** ⇒ 不会出现「301 指向 404」（那比 404 更糟）。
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
 * 旧结构路径 → 现存页面。
 *
 * ⚠️ 这 25 条**不是**「写死的期望值」：守卫会用 GSC 清单 + 主题注册表**重新推导**
 *   并逐条比对（多一条、少一条、拼错一个字母都会红）。
 *
 * @type {ReadonlyArray<{ from: string, to: string }>}
 */
export const LEGACY_REDIRECTS = [
  { from: '/en/customer-support/support-cost-optimization/', to: '/en/customer-support/support-cost-optimization-guide/' },
  { from: '/en/knowledge/article-freshness-optimization/', to: '/en/knowledge/article-freshness-optimization-guide/' },
  { from: '/en/knowledge/knowledge-base-coverage/', to: '/en/knowledge/knowledge-base-coverage-guide/' },
  { from: '/en/product-analytics/funnel-conversion-optimization/', to: '/en/product-analytics/funnel-conversion-optimization-guide/' },
  { from: '/zh/ai-cost-tools/ai-image-cost-optimization/', to: '/zh/ai-cost-tools/ai-image-cost-optimization-guide/' },
  { from: '/zh/ai-cost-tools/gpu-cloud-cost-optimization/', to: '/zh/ai-cost-tools/gpu-cloud-cost-optimization-guide/' },
  { from: '/zh/ai-cost-tools/llm-api-cost-optimization/', to: '/zh/ai-cost-tools/llm-api-cost-optimization-guide/' },
  { from: '/zh/ai-cost-tools/llm-provider-comparison/', to: '/zh/ai-cost-tools/llm-provider-comparison-compare/' },
  { from: '/zh/customer-support/first-response-time-optimization/', to: '/zh/customer-support/first-response-time-optimization-guide/' },
  { from: '/zh/customer-support/resolution-time-optimization/', to: '/zh/customer-support/resolution-time-optimization-guide/' },
  { from: '/zh/hiring-team/employee-cost-planning/', to: '/zh/hiring-team/employee-cost-planning-guide/' },
  { from: '/zh/hiring-team/fully-loaded-employee-cost-optimization/', to: '/zh/hiring-team/fully-loaded-employee-cost-optimization-guide/' },
  { from: '/zh/knowledge/knowledge-base-coverage/', to: '/zh/knowledge/knowledge-base-coverage-guide/' },
  { from: '/zh/legal-compliance/consent-revenue-optimization/', to: '/zh/legal-compliance/consent-revenue-optimization-guide/' },
  { from: '/zh/legal-compliance/dsar-cost-optimization/', to: '/zh/legal-compliance/dsar-cost-optimization-guide/' },
  { from: '/zh/legal-compliance/gdpr-compliance-strategy/', to: '/zh/legal-compliance/gdpr-compliance-strategy-guide/' },
  { from: '/zh/operations-inventory/carrying-cost-optimization/', to: '/zh/operations-inventory/carrying-cost-optimization-guide/' },
  { from: '/zh/operations-inventory/inventory-turnover-optimization/', to: '/zh/operations-inventory/inventory-turnover-optimization-guide/' },
  { from: '/zh/operations-inventory/reorder-point-optimization/', to: '/zh/operations-inventory/reorder-point-optimization-guide/' },
  { from: '/zh/retention/customer-health-score-optimization/', to: '/zh/retention/customer-health-score-optimization-guide/' },
  { from: '/zh/retention/grr-optimization/', to: '/zh/retention/grr-optimization-guide/' },
  { from: '/zh/retention/net-revenue-retention/', to: '/zh/retention/net-revenue-retention-guide/' },
  { from: '/zh/retention/nrr-vs-grr/', to: '/zh/retention/nrr-vs-grr-compare/' },
  { from: '/zh/saas-metrics/mrr-growth-strategies/', to: '/zh/saas-metrics/mrr-growth-strategies-guide/' },
  { from: '/zh/saas-metrics/arr-multiple-valuation/', to: '/zh/saas-metrics/arr-multiple-valuation-guide/' },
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
