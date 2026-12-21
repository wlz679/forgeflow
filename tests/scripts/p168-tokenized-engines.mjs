// P168 B3-8 —— 「已令牌化引擎」的**单一真相源**。
//
// 为什么抽出来（2026-11-16 实测）
//   本批要把 15 个新引擎加进**全部**守卫（G4/G13 · G6 · G8 · G9 · G12/G12b · G4d），
//   而清单此前散在 4 个文件里（p168-card-text.mjs 的 PILOT、p168-server-client-parity.ts
//   的 PILOT_SLUGS、p168-en-page-parity.ts 的 PILOT_FILES、calc-output-i18n-guard.test.ts
//   的 PILOT_SLUGS Set）⇒ 散着加必然漏 ⇒ 抽成一处。
//
// ⭐ baseline 字段：B3-8 的 G9 需要**按引擎分组**的基线
//   · B3-7 的 10 个试点 → d3b3c1d（B3-7 令牌化之前，不变）
//   · B3-8 的 15 个     → 5c1c789（B3-8 令牌化之前的最后一个提交）
//   ⇒ 基线必须钉在**该组令牌化之前**（G9 工具的自检会验这一点）。

/** @type {{slug:string,file:string,alias:string,baseline:string}[]} */
export const B3_7_PILOTS = [
  { slug: 'solopreneur-mrr-calculator', file: 'src/engines/saas/mrr-calculator.ts', alias: 'mrr', baseline: 'd3b3c1d' },
  { slug: 'solopreneur-rent-vs-buy-calculator', file: 'src/engines/real-estate/rent-vs-buy-calculator.ts', alias: 'rent_vs_buy', baseline: 'd3b3c1d' },
  { slug: 'solopreneur-brrrr-calculator', file: 'src/engines/real-estate/brrrr-calculator.ts', alias: 'brrrr', baseline: 'd3b3c1d' },
  { slug: 'solopreneur-project-profitability-calculator', file: 'src/engines/freelance/project-profitability-calculator.ts', alias: 'project_profitability', baseline: 'd3b3c1d' },
  { slug: 'solopreneur-coupon-attribution-calculator', file: 'src/engines/marketing/coupon-attribution-calculator.ts', alias: 'coupon_attribution', baseline: 'd3b3c1d' },
  { slug: 'solopreneur-saas-valuation-calculator', file: 'src/engines/valuation/saas-valuation-calculator.ts', alias: 'saas_valuation', baseline: 'd3b3c1d' },
  { slug: 'solopreneur-acv-calculator', file: 'src/engines/sales/acv-calculator.ts', alias: 'acv', baseline: 'd3b3c1d' },
  { slug: 'solopreneur-funnel-step-calculator', file: 'src/engines/product-analytics/funnel-step-calculator.ts', alias: 'funnel_step', baseline: 'd3b3c1d' },
  { slug: 'solopreneur-activation-rate-calculator', file: 'src/engines/product-analytics/activation-rate-calculator.ts', alias: 'activation_rate', baseline: 'd3b3c1d' },
  { slug: 'solopreneur-stickiness-calculator', file: 'src/engines/product-analytics/stickiness-calculator.ts', alias: 'stickiness', baseline: 'd3b3c1d' },
];

/** @type {{slug:string,file:string,alias:string,baseline:string}[]} */
export const B3_8_BATCH = [
  { slug: 'solopreneur-time-value-calculator', file: 'src/engines/investment/time-value-calculator.ts', alias: 'time_value', baseline: '5c1c789' },
  { slug: 'solopreneur-freelance-rate-calculator', file: 'src/engines/freelance/freelance-rate-calculator.ts', alias: 'freelance_rate', baseline: '5c1c789' },
  { slug: 'solopreneur-reorder-point-calculator', file: 'src/engines/operations/reorder-point-calculator.ts', alias: 'reorder_point', baseline: '5c1c789' },
  { slug: 'solopreneur-feature-adoption-calculator', file: 'src/engines/product-analytics/feature-adoption-calculator.ts', alias: 'feature_adoption', baseline: '5c1c789' },
  { slug: 'solopreneur-safe-convertible-note-calculator', file: 'src/engines/valuation/safe-convertible-note-calculator.ts', alias: 'safe_convertible_note', baseline: '5c1c789' },
  { slug: 'solopreneur-stripe-fee-calculator', file: 'src/engines/valuation/stripe-fee-calculator.ts', alias: 'stripe_fee', baseline: '5c1c789' },
  { slug: 'solopreneur-stockout-cost-calculator', file: 'src/engines/operations/stockout-cost-calculator.ts', alias: 'stockout_cost', baseline: '5c1c789' },
  { slug: 'solopreneur-ai-api-cost-comparison', file: 'src/engines/ai-cost/ai-api-cost-comparison.ts', alias: 'ai_api_cost_comparison', baseline: '5c1c789' },
  { slug: 'solopreneur-rental-yield-calculator', file: 'src/engines/real-estate/rental-yield-calculator.ts', alias: 'rental_yield', baseline: '5c1c789' },
  { slug: 'solopreneur-sales-velocity-calculator', file: 'src/engines/sales/sales-velocity-calculator.ts', alias: 'sales_velocity', baseline: '5c1c789' },
  { slug: 'solopreneur-freelance-tax-calculator', file: 'src/engines/investment/freelance-tax-calculator.ts', alias: 'freelance_tax', baseline: '5c1c789' },
  { slug: 'solopreneur-quota-attainment-calculator', file: 'src/engines/sales/quota-attainment-calculator.ts', alias: 'quota_attainment', baseline: '5c1c789' },
  { slug: 'solopreneur-burn-rate-calculator', file: 'src/engines/saas/burn-rate-calculator.ts', alias: 'burn_rate', baseline: '5c1c789' },
  { slug: 'solopreneur-cart-abandonment-cost-calculator', file: 'src/engines/marketing/cart-abandonment-cost-calculator.ts', alias: 'cart_abandonment_cost', baseline: '5c1c789' },
  { slug: 'solopreneur-inventory-turnover-calculator', file: 'src/engines/operations/inventory-turnover-calculator.ts', alias: 'inventory_turnover', baseline: '5c1c789' },
];

/** @type {{slug:string,file:string,alias:string,baseline:string}[]} */
export const B3_9_BATCH = [
  { slug: 'solopreneur-email-list-revenue-calculator', file: 'src/engines/freelance/email-list-revenue-calculator.ts', alias: 'email_list_revenue', baseline: '5c1bd52' },
  { slug: 'solopreneur-cap-rate-calculator', file: 'src/engines/real-estate/cap-rate-calculator.ts', alias: 'cap_rate', baseline: '5c1bd52' },
  { slug: 'solopreneur-roas-calculator', file: 'src/engines/marketing/roas-calculator.ts', alias: 'roas', baseline: '5c1bd52' },
  { slug: 'solopreneur-cohort-retention-calculator', file: 'src/engines/marketing/cohort-retention-calculator.ts', alias: 'cohort_retention', baseline: '5c1bd52' },
  { slug: 'solopreneur-market-size-estimator', file: 'src/engines/saas/market-size-estimator.ts', alias: 'market_size_estimator', baseline: '5c1bd52' },
  { slug: 'solopreneur-ltv-by-channel-calculator', file: 'src/engines/marketing/ltv-by-channel-calculator.ts', alias: 'ltv_by_channel', baseline: '5c1bd52' },
  { slug: 'solopreneur-churn-rate-calculator', file: 'src/engines/saas/churn-rate-calculator.ts', alias: 'churn_rate', baseline: '5c1bd52' },
  { slug: 'solopreneur-pipeline-coverage-calculator', file: 'src/engines/sales/pipeline-coverage-calculator.ts', alias: 'pipeline_coverage', baseline: '5c1bd52' },
  { slug: 'solopreneur-cac-calculator', file: 'src/engines/valuation/cac-calculator.ts', alias: 'cac', baseline: '5c1bd52' },
  { slug: 'solopreneur-ai-training-cost-estimator', file: 'src/engines/ai-cost/ai-training-cost-estimator.ts', alias: 'ai_training_cost_estimator', baseline: '5c1bd52' },
  { slug: 'solopreneur-content-marketing-roi-calculator', file: 'src/engines/marketing/content-marketing-roi-calculator.ts', alias: 'content_marketing_roi', baseline: '5c1bd52' },
  { slug: 'solopreneur-revenue-projector', file: 'src/engines/saas/revenue-projector.ts', alias: 'revenue_projector', baseline: '5c1bd52' },
  { slug: 'solopreneur-logo-churn-rate-calculator', file: 'src/engines/retention/logo-churn-rate-calculator.ts', alias: 'logo_churn_rate', baseline: '5c1bd52' },
  { slug: 'solopreneur-email-campaign-roi-calculator', file: 'src/engines/marketing/email-campaign-roi-calculator.ts', alias: 'email_campaign_roi', baseline: '5c1bd52' },
  { slug: 'solopreneur-renewal-rate-calculator', file: 'src/engines/retention/renewal-rate-calculator.ts', alias: 'renewal_rate', baseline: '5c1bd52' },
];


/** @type {{slug:string,file:string,alias:string,baseline:string}[]} */
export const B3_9_AI_COST = [
  { slug: 'solopreneur-claude-api-cost-calculator', file: 'src/engines/ai-cost/claude-api-cost-calculator.ts', alias: 'claude_api_cost', baseline: '5c1bd52' },
  { slug: 'solopreneur-gemini-api-cost-calculator', file: 'src/engines/ai-cost/gemini-api-cost-calculator.ts', alias: 'gemini_api_cost', baseline: '5c1bd52' },
  { slug: 'solopreneur-deepseek-api-cost-calculator', file: 'src/engines/ai-cost/deepseek-api-cost-calculator.ts', alias: 'deepseek_api_cost', baseline: '5c1bd52' },
  { slug: 'solopreneur-ai-image-cost-calculator', file: 'src/engines/ai-cost/ai-image-generation-cost-calculator.ts', alias: 'ai_image_cost', baseline: '5c1bd52' },
  { slug: 'solopreneur-gpu-cloud-cost-calculator', file: 'src/engines/ai-cost/gpu-cloud-cost-calculator.ts', alias: 'gpu_cloud_cost', baseline: '5c1bd52' },
];

/**
 * P168 B3-13 组 1 —— 全站 zh 整行英文欠账里**最重的 5 个引擎**（177 行）。
 *
 * ⭐ baseline = `94bffb2`（本批令牌化**之前**的最后一个提交）
 *   —— 不得用 HEAD：一提交就失去意义（G9 会变成「token 对 token」的真空绿）。
 */
export const B3_13_BATCH = [
  { slug: 'solopreneur-meeting-cost-calculator', file: 'src/engines/cost/meeting-cost-calculator.ts', alias: 'meeting_cost', baseline: '94bffb2' },
  { slug: 'solopreneur-course-pricing-calculator', file: 'src/engines/freelance/course-pricing-calculator.ts', alias: 'course_pricing', baseline: '94bffb2' },
  { slug: 'solopreneur-employee-cost-calculator', file: 'src/engines/cost/employee-cost-calculator.ts', alias: 'employee_cost', baseline: '94bffb2' },
  { slug: 'solopreneur-equity-dilution-calculator', file: 'src/engines/investment/equity-dilution-calculator.ts', alias: 'equity_dilution', baseline: '94bffb2' },
  { slug: 'solopreneur-saas-pricing-planner', file: 'src/engines/cost/saas-pricing-planner.ts', alias: 'saas_pricing_planner', baseline: '94bffb2' },
  // P168 B3-13 组 2 —— 次重的 5 个引擎（148 行）。
  { slug: 'solopreneur-productivity-score', file: 'src/engines/cost/productivity-score.ts', alias: 'productivity_score', baseline: '94bffb2' },
  { slug: 'solopreneur-remote-vs-office-calculator', file: 'src/engines/cost/remote-vs-office-calculator.ts', alias: 'remote_vs_office', baseline: '94bffb2' },
  { slug: 'solopreneur-ltv-calculator', file: 'src/engines/valuation/ltv-calculator.ts', alias: 'ltv', baseline: '94bffb2' },
  { slug: 'solopreneur-compound-interest-calculator', file: 'src/engines/investment/compound-interest-calculator.ts', alias: 'compound_interest', baseline: '94bffb2' },
  { slug: 'solopreneur-unit-economics-calculator', file: 'src/engines/valuation/unit-economics-calculator.ts', alias: 'unit_economics', baseline: '94bffb2' },
];

/**
 * P168 B3-14 组 1 —— 全站 zh 整行英文欠账里**最重的 9 个引擎**（219 行）。
 *
 * ⭐ baseline = `9abe1f0`（本批令牌化**之前**的最后一个提交）
 *   —— 不得用 HEAD：一提交就失去意义（G9 会变成「token 对 token」的真空绿）。
 */
export const B3_14_BATCH = [
  { slug: 'solopreneur-sponsorship-rate-calculator', file: 'src/engines/investment/sponsorship-rate-calculator.ts', alias: 'sponsorship_rate', baseline: '9abe1f0' },
  { slug: 'solopreneur-openai-token-calculator', file: 'src/engines/ai-cost/openai-token-calculator.ts', alias: 'openai_token', baseline: '9abe1f0' },
  { slug: 'solopreneur-burn-multiple-rule-of-40-calculator', file: 'src/engines/valuation/burn-multiple-rule-of-40-calculator.ts', alias: 'burn_multiple_rule_of_40', baseline: '9abe1f0' },
  { slug: 'solopreneur-hourly-vs-fixed-calculator', file: 'src/engines/freelance/hourly-vs-fixed-calculator.ts', alias: 'hourly_vs_fixed', baseline: '9abe1f0' },
  { slug: 'solopreneur-arr-multiple-valuation-calculator', file: 'src/engines/valuation/arr-multiple-valuation-calculator.ts', alias: 'arr_multiple_valuation', baseline: '9abe1f0' },
  { slug: 'solopreneur-dscr-calculator', file: 'src/engines/real-estate/dscr-calculator.ts', alias: 'dscr', baseline: '9abe1f0' },
  { slug: 'solopreneur-mortgage-calculator', file: 'src/engines/real-estate/mortgage-calculator.ts', alias: 'mortgage', baseline: '9abe1f0' },
  { slug: 'solopreneur-affiliate-income-calculator', file: 'src/engines/freelance/affiliate-income-calculator.ts', alias: 'affiliate_income', baseline: '9abe1f0' },
  { slug: 'solopreneur-fulfillment-cost-calculator', file: 'src/engines/operations/fulfillment-cost-calculator.ts', alias: 'fulfillment_cost', baseline: '9abe1f0' },
  // P168 B3-14 组 2 —— 次重的 9 个引擎（128 行）。
  { slug: 'solopreneur-supplier-scorecard-calculator', file: 'src/engines/operations/supplier-scorecard-calculator.ts', alias: 'supplier_scorecard', baseline: '9abe1f0' },
  { slug: 'solopreneur-expansion-revenue-calculator', file: 'src/engines/retention/expansion-revenue-calculator.ts', alias: 'expansion_revenue', baseline: '9abe1f0' },
  { slug: 'solopreneur-nrr-calculator', file: 'src/engines/retention/nrr-calculator.ts', alias: 'nrr', baseline: '9abe1f0' },
  { slug: 'solopreneur-break-even-calculator', file: 'src/engines/valuation/break-even-calculator.ts', alias: 'break_even', baseline: '9abe1f0' },
  { slug: 'solopreneur-customer-health-score-calculator', file: 'src/engines/retention/customer-health-score-calculator.ts', alias: 'customer_health_score', baseline: '9abe1f0' },
  { slug: 'solopreneur-win-rate-by-stage-calculator', file: 'src/engines/sales/win-rate-by-stage-calculator.ts', alias: 'win_rate_by_stage', baseline: '9abe1f0' },
  { slug: 'solopreneur-pipeline-value-calculator', file: 'src/engines/sales/pipeline-value-calculator.ts', alias: 'pipeline_value', baseline: '9abe1f0' },
  { slug: 'solopreneur-carrying-cost-calculator', file: 'src/engines/operations/carrying-cost-calculator.ts', alias: 'carrying_cost', baseline: '9abe1f0' },
  { slug: 'solopreneur-funnel-value-calculator', file: 'src/engines/marketing/funnel-value-calculator.ts', alias: 'funnel_value', baseline: '9abe1f0' },
];

/**
 * P168 B3-15 组 1 —— B 档 3 个引擎（18 行 zh 整行英文）。
 *
 * ⭐ baseline = `361e6cc`（本批令牌化**之前**的最后一个提交）
 *   —— 不得用 HEAD：一提交就失去意义（G9 会变成「token 对 token」的真空绿）。
 */
export const B3_15_BATCH = [
  { slug: 'solopreneur-grr-calculator', file: 'src/engines/retention/grr-calculator.ts', alias: 'grr', baseline: '361e6cc' },
  { slug: 'solopreneur-power-user-curve-calculator', file: 'src/engines/product-analytics/power-user-curve-calculator.ts', alias: 'power_user_curve', baseline: '361e6cc' },
  { slug: 'solopreneur-time-to-value-calculator', file: 'src/engines/product-analytics/time-to-value-calculator.ts', alias: 'time_to_value', baseline: '361e6cc' },
  // P168 B3-15 组 2 —— C 档组 A（K 知识库 6 + L 法律合规 6）：22 行 zh 整行英文。
  { slug: 'solopreneur-article-freshness-calculator', file: 'src/engines/knowledge/article-freshness-calculator.ts', alias: 'article_freshness', baseline: '361e6cc' },
  { slug: 'solopreneur-article-helpfulness-calculator', file: 'src/engines/knowledge/article-helpfulness-calculator.ts', alias: 'article_helpfulness', baseline: '361e6cc' },
  { slug: 'solopreneur-deflection-quality-calculator', file: 'src/engines/knowledge/deflection-quality-calculator.ts', alias: 'deflection_quality', baseline: '361e6cc' },
  { slug: 'solopreneur-documentation-roi-calculator', file: 'src/engines/knowledge/documentation-roi-calculator.ts', alias: 'documentation_roi', baseline: '361e6cc' },
  { slug: 'solopreneur-search-effectiveness-calculator', file: 'src/engines/knowledge/search-effectiveness-calculator.ts', alias: 'search_effectiveness', baseline: '361e6cc' },
  { slug: 'solopreneur-kb-coverage-rate-calculator', file: 'src/engines/knowledge/kb-coverage-rate-calculator.ts', alias: 'kb_coverage_rate', baseline: '361e6cc' },
  { slug: 'solopreneur-breach-notification-cost-calculator', file: 'src/engines/legal-compliance/breach-notification-cost-calculator.ts', alias: 'breach_notification_cost', baseline: '361e6cc' },
  { slug: 'solopreneur-cmp-roi-calculator', file: 'src/engines/legal-compliance/cmp-roi-calculator.ts', alias: 'cmp_roi', baseline: '361e6cc' },
  { slug: 'solopreneur-consent-revenue-impact-calculator', file: 'src/engines/legal-compliance/consent-revenue-impact-calculator.ts', alias: 'consent_revenue_impact', baseline: '361e6cc' },
  { slug: 'solopreneur-dpa-cost-calculator', file: 'src/engines/legal-compliance/dpa-cost-calculator.ts', alias: 'dpa_cost', baseline: '361e6cc' },
  { slug: 'solopreneur-dsar-cost-calculator', file: 'src/engines/legal-compliance/dsar-cost-calculator.ts', alias: 'dsar_cost', baseline: '361e6cc' },
  { slug: 'solopreneur-gdpr-fine-calculator', file: 'src/engines/legal-compliance/gdpr-fine-calculator.ts', alias: 'gdpr_fine', baseline: '361e6cc' },
  // P168 B3-15 组 3 —— C 档组 B（T 客服 6 + H 招聘团队 6）：22 行 zh 整行英文。
  { slug: 'solopreneur-cost-per-support-ticket-calculator', file: 'src/engines/customer-support/cost-per-support-ticket-calculator.ts', alias: 'cost_per_support_ticket', baseline: '361e6cc' },
  { slug: 'solopreneur-deflection-rate-calculator', file: 'src/engines/customer-support/deflection-rate-calculator.ts', alias: 'deflection_rate', baseline: '361e6cc' },
  { slug: 'solopreneur-first-response-time-calculator', file: 'src/engines/customer-support/first-response-time-calculator.ts', alias: 'first_response_time', baseline: '361e6cc' },
  { slug: 'solopreneur-resolution-time-calculator', file: 'src/engines/customer-support/resolution-time-calculator.ts', alias: 'resolution_time', baseline: '361e6cc' },
  { slug: 'solopreneur-support-capacity-planning-calculator', file: 'src/engines/customer-support/support-capacity-planning-calculator.ts', alias: 'support_capacity_planning', baseline: '361e6cc' },
  { slug: 'solopreneur-csat-calculator', file: 'src/engines/customer-support/csat-calculator.ts', alias: 'csat', baseline: '361e6cc' },
  { slug: 'solopreneur-attrition-cost-calculator', file: 'src/engines/hiring-team/attrition-cost-calculator.ts', alias: 'attrition_cost', baseline: '361e6cc' },
  { slug: 'solopreneur-equity-refresh-calculator', file: 'src/engines/hiring-team/equity-refresh-calculator.ts', alias: 'equity_refresh', baseline: '361e6cc' },
  { slug: 'solopreneur-fully-loaded-employee-cost-calculator', file: 'src/engines/hiring-team/fully-loaded-employee-cost-calculator.ts', alias: 'fully_loaded_employee_cost', baseline: '361e6cc' },
  { slug: 'solopreneur-productivity-ramp-curve-calculator', file: 'src/engines/hiring-team/productivity-ramp-curve-calculator.ts', alias: 'productivity_ramp_curve', baseline: '361e6cc' },
  { slug: 'solopreneur-time-to-productivity-calculator', file: 'src/engines/hiring-team/time-to-productivity-calculator.ts', alias: 'time_to_productivity', baseline: '361e6cc' },
  { slug: 'solopreneur-comp-banding-calculator', file: 'src/engines/hiring-team/comp-banding-calculator.ts', alias: 'comp_banding', baseline: '361e6cc' },
];

export const TOKENIZED = [...B3_7_PILOTS, ...B3_8_BATCH, ...B3_9_BATCH, ...B3_9_AI_COST, ...B3_13_BATCH, ...B3_14_BATCH, ...B3_15_BATCH];

/**
 * ⭐⭐ P168 B3-11：基线**重钉**表 —— 8 个引擎的英文页因 defaultInputs 修复而**合法地**变了。
 *
 *   背景：B3-11 修了 12 个引擎的 codegen defaultInputs（此前键名与引擎 `inputs[].name`
 *   对不上 ⇒ staticExamples[0] 是「拿错输入算出来的」）⇒ 其中 8 个**已令牌化**引擎的
 *   英文页内容随之改变（burn-rate 的「Gross Burn $0/mo」变成「$12,000/mo」…）。
 *
 *   ⇒ 它们原先的基线（令牌化**之前**的提交）已经**不再代表合法的英文页状态**
 *   ⇒ 必须重钉到 B3-11 提交（该提交的 staticExamples[0] 已是新的合法状态）。
 *
 *   ⭐ 承重性不变：基线侧是 **git 里冻结的**内容，现在侧是**活的源码**
 *   ⇒ 之后任何人改了引擎的英文输出 ⇒ 两边不等 ⇒ G9 变红。
 *   （若基线也取自活的源码 ⇒ 两边恒等 ⇒ 真空绿 ⇒ 那就没有守卫了。）
 *
 *   ⚠️ 另有 2 个引擎（openai-token / ai-api-cost-comparison）本批**键对齐但输出不变**
 *   ⇒ 它们的基线不用动。
 *
 * ⭐ 2026-12-21：gemini 的基线**再次重钉**到 `9ebe8e8`（定价 bot 周更的合并提交）——
 *   定价数据集 2026-11-09 → 2026-12-21（新增 Gemini 型号）⇒ 该引擎英文页**合法地**变了
 *   ⇒ 原基线 `f2a9ff4` 不再代表合法的英文页状态 ⇒ 100 个试点里**只有它**越线
 *   ⇒ 其余 99 个逐字不变（基线不动）。机制与 B3-11 相同：基线钉在「含该变化的提交」上。
 */
export const B3_11_REANCHORED = {
  'solopreneur-claude-api-cost-calculator': 'f2a9ff4',
  'solopreneur-gemini-api-cost-calculator': '9ebe8e8',
  'solopreneur-deepseek-api-cost-calculator': 'f2a9ff4',
  'solopreneur-cac-calculator': 'f2a9ff4',
  'solopreneur-burn-rate-calculator': 'f2a9ff4',
  'solopreneur-market-size-estimator': 'f2a9ff4',
  'solopreneur-mrr-calculator': 'f2a9ff4',
  'solopreneur-revenue-projector': 'f2a9ff4'
};


/** 按 slug 取基线 SHA（未知 slug **抛错**，不能静默回落）
 *
 * ⚠️ 静默回落会让**拼错的 slug** 拿到别人的基线而不报错
 *   ⇒ G9 与 engine-check 拿到的「基线」其实不是引擎自己的那个
 *   ⇒ 比对结果不可信却看不出原因。 */
export function baselineFor(slug) {
  const hit = TOKENIZED.find((e) => e.slug === slug);
  if (!hit) throw new Error('未知 slug，没有基线：' + slug);
  // ⭐ P168 B3-11：重钉表优先（那 8 个引擎的英文页已合法改变）
  if (B3_11_REANCHORED[slug]) return B3_11_REANCHORED[slug];
  return hit.baseline;
}
