// P13-1 KB Coverage Rate
// 6-section v3 Business template (Health · Snapshot · What-If · Break-Even · Milestone · Tip)
//
// Mid-market B2B SaaS DevRel/Tech Writer persona ($10M-$50M ARR).
// Community-wisdom thresholds (TSIA 2024 Knowledge Management + Zendesk CX Trends 2024 + Gartner Customer Service 2024).
// Single coverage math: coverage_rate = matched / total.
import type { ToolEngine } from '../../core/engines/types';
import { registerEngine } from '../../core/engines/registry';
import { clampNonNegative } from '../../core/engines/helpers';
// P168 B3-15：结果输出 token 化 —— 服务端 makeToken / 客户端 customFn 前置**同一份**实现
//   （CALC_OUTPUT_MAKE_TOKEN_JS）⇒ 两端逐字节相同，不可能漂。
//   ⚠️ 兜底与 params **同源**（同一个局部变量）⇒ 英文页逐字不变（G9）、模板不冻结数值（G8）。
import { makeToken, CALC_OUTPUT_MAKE_TOKEN_JS } from '../../lib/calc-output-i18n';

export const HEALTH_BANDS = {
  excellent: { threshold: 0.85, label: 'Excellent', message: 'Comprehensive KB coverage.' },
  good:      { threshold: 0.60, label: 'Good',      message: 'Healthy match rate.' },
  warning:   { threshold: 0.40, label: 'Warning',   message: 'Significant KB gaps.' },
  critical:  { threshold: -Infinity, label: 'Critical', message: 'KB largely non-existent.' },
};

export function coverageRate(matched: number, total: number): number {
  return total > 0 ? matched / total : 0;
}

export function gapTickets(matched: number, total: number): number {
  return Math.max(0, total - matched);
}

export function gapRate(coverage: number): number {
  return Math.max(0, 1 - coverage);
}

export function calcHealthBand(coverage: number): keyof typeof HEALTH_BANDS {
  if (coverage >= HEALTH_BANDS.excellent.threshold) return 'excellent';
  if (coverage >= HEALTH_BANDS.good.threshold) return 'good';
  if (coverage >= HEALTH_BANDS.warning.threshold) return 'warning';
  return 'critical';
}

function fmtPct(x: number): string { return (x * 100).toFixed(1) + '%'; }
function fmtInt(x: number): string { return Math.round(x).toLocaleString(); }

const engine: ToolEngine = {
  slug: 'solopreneur-kb-coverage-rate-calculator',
  title: 'KB Coverage Rate',
  description:
    'Measure what % of inbound support tickets have a matching KB article. HIGHER health bands — more coverage = better self-service: 🟢 ≥85% · 🟡 60-85% · 🟠 40-60% · 🔴 <40%. For mid-market B2B SaaS ($10M-$50M ARR) DevRel Leads, Documentation Managers, and Technical Writers.',
  inputs: [
    { name: 'monthly_tickets',         label: 'Monthly inbound tickets',                placeholder: 'e.g. 5000', type: 'number' },
    { name: 'tickets_with_kb_match',   label: 'Tickets with KB match',                 placeholder: 'e.g. 3500', type: 'number' },
    { name: 'total_articles',          label: 'Total KB articles',                     placeholder: 'e.g. 500',  type: 'number' },
    { name: 'industry_benchmark',      label: 'Industry',                              placeholder: 'SaaS',      type: 'select', options: ['SaaS', 'FinTech', 'HealthTech', 'eCommerce'] },
  ],
  clientConfig: {
    type: 'custom',
    wordPools: {},
    customFn: CALC_OUTPUT_MAKE_TOKEN_JS + `/* FFK-SERVER-DERIVED:start (generated from the server code by scripts/customfn-port.ts -- do not edit by hand) */
try{let s=function(t){return Number.isNaN(t)?0:Math.max(0,t)},u=function(t,e){return e>0?t/e:0},f=function(t,e){return Math.max(0,e-t)},b=function(t){return Math.max(0,1-t)},m=function(t){return t>=a.excellent.threshold?"excellent":t>=a.good.threshold?"good":t>=a.warning.threshold?"warning":"critical"},o=function(t){return(t*100).toFixed(1)+"%"},n=function(t){return Math.round(t).toLocaleString()},v=function(t,e,i){var r=j(t);return Array.isArray(r)?r.join(\`
\`):String(r)};var R=s,W=u,G=f,z=b,B=m,L=o,Q=n,U=v,l=tk,J='function tk(c,f,p){var q={};Object.keys(p||{}).forEach(function(k){q[k]=String(p[k])});var s=Object.keys(q).length?JSON.stringify(q):"";var j=s?"{"+s.slice(1,s.length-1).replace(/[{]/g,"\\\\\\\\u007b").replace(/[}]/g,"\\\\\\\\u007d")+"}":"";return "$"+c+j+"|"+String(f).replace(/\\\\|/g,"｜")+"|"}',l=new Function("return "+J)(),a={excellent:{threshold:.85,label:"Excellent",message:"Comprehensive KB coverage."},good:{threshold:.6,label:"Good",message:"Healthy match rate."},warning:{threshold:.4,label:"Warning",message:"Significant KB gaps."},critical:{threshold:null,label:"Critical",message:"KB largely non-existent."}},j=function(t){const e=s(Number(t.monthly_tickets)||0),i=Math.min(s(Number(t.tickets_with_kb_match)||0),e),r=s(Number(t.total_articles)||0),c=u(i,e),p=f(i,e),_=b(c),q=m(c),N=a[q],d=a.excellent.threshold,P=d*e,k=Math.max(0,P-i),S=k*24,$=r>0?Math.ceil(Math.max(0,e*d-i)/Math.max(1,e/r)):0,h={coverage:(c*100).toFixed(1),gapPct:(_*100).toFixed(1),gapTickets:p.toFixed(0),total:e.toFixed(0),articles:r.toFixed(0)},I=c>=a.excellent.threshold?JSON.stringify({code:"kbcover_excellent",params:h}):c>=a.good.threshold?JSON.stringify({code:"kbcover_good",params:h}):c>=a.warning.threshold?JSON.stringify({code:"kbcover_warning",params:h}):JSON.stringify({code:"kbcover_critical",params:h}),x=n(i),y=n(e),w=o(c),F=n(r),M=o(d),C=o(a.excellent.threshold),g=n(k),K=n(S),O=String($);return["🩺 KB Coverage Health: "+N.label+" ("+o(c)+" coverage · "+o(_)+" gap · "+n(p)+" tickets/mo without KB)",l("calc_out.kb_coverage_rate.row.snapshot","📊 Snapshot: "+x+" of "+y+" tickets matched ("+w+") · "+F+" articles in KB",{matched:x,total:y,coverage:w,articles:F}),l("calc_out.kb_coverage_rate.row.whatif_body","🔄 What-If: if coverage climbs to "+M+" (Excellent), ~"+g+" more tickets/mo find KB (at ~$24/ticket = ~$"+K+"/mo saved)",{pct:M,tickets:g,saved:K}),l("calc_out.kb_coverage_rate.row.break_even_body","⚖️ Break-Even: to hit "+C+" (Excellent), need ~"+g+" more matched tickets OR ~"+O+" net new articles",{pct:C,tickets:g,articles:O}),l("calc_out.kb_coverage_rate.row.milestone_body","🎯 Milestone: re-audit gap quarterly — product launches add 50-100 new ticket topics"),"💡 Tip: "+I]};return[v(inputs,pick,fill)]}finally{}
/* FFK-SERVER-DERIVED:end */`,
  },
  // P140f-p3-T7: minimal Playbook 6 字段 template (Goal=该不该决策)
  // Goal 含"决策"+"该不该"双关键词 → 通过 T1 zod refine 校验
  playbook: {
    goal: '用户该不该继续扩写知识库，还是先把高工单量的那些主题补上',
    input: 'engine 定义的 inputs 字段',
    output: 'engine 定义的 generate() 返回数组',
    constraint: 'apply 引擎 inputs 时受实际场景约束',
    tool: '页面的「🧭 算完之后」决策区块（决策支持已由区块独占）',
    memory: 'v2.0 11 business domain benchmark + P140f Phase 4 主题簇',
  },
  generate(inputs) {
    const total = clampNonNegative(Number(inputs.monthly_tickets) || 0);
    const matched = Math.min(clampNonNegative(Number(inputs.tickets_with_kb_match) || 0), total);
    const articles = clampNonNegative(Number(inputs.total_articles) || 0);
    const coverage = coverageRate(matched, total);
    const gap = gapTickets(matched, total);
    const gapR = gapRate(coverage);
    const band = calcHealthBand(coverage);
    const bandInfo = HEALTH_BANDS[band];
    const altCoverage = HEALTH_BANDS.excellent.threshold;
    const altMatched = altCoverage * total;
    const lift = Math.max(0, altMatched - matched);
    const atCost24 = lift * 24;
    const needArticles = articles > 0 ? Math.ceil(Math.max(0, total * altCoverage - matched) / Math.max(1, total / articles)) : 0;
    // P168 B3-4：💡 Tip 改成**语义码**（分支条件 = 下面 Health 那套 band 边界，
    //   不引入第二套阈值）⇒ 模板在 locale 的 decision_tip.<code> 里，动态层随输入变。
    const tipParams = {
      coverage: (coverage * 100).toFixed(1),
      gapPct: (gapR * 100).toFixed(1),
      gapTickets: gap.toFixed(0),
      total: total.toFixed(0),
      articles: articles.toFixed(0),
    };
    const tipJson =
      coverage >= HEALTH_BANDS.excellent.threshold
        ? JSON.stringify({ code: 'kbcover_excellent', params: tipParams })
        : coverage >= HEALTH_BANDS.good.threshold
        ? JSON.stringify({ code: 'kbcover_good', params: tipParams })
        : coverage >= HEALTH_BANDS.warning.threshold
        ? JSON.stringify({ code: 'kbcover_warning', params: tipParams })
        : JSON.stringify({ code: 'kbcover_critical', params: tipParams });
    // P168 B3-15：Snapshot 行令牌化 —— 兜底与 params 取**同一个局部变量**
    //   ⇒ 英文页逐字不变；locale 模板把该变量换成 {param} ⇒ 模板不冻结运行时数值。
    //   ⚠️ 命名空间必须精确等于 toolAlias(slug) = 'kb_coverage_rate'（见 B3_15_BATCH）。
    //   ℹ️ Tip 行**不**令牌化：沿用 B3-4 语义码（kbcover_* JSON）⇒ 本引擎只新增 1 个 code。
    const matchedLabel = fmtInt(matched);
    const totalLabel = fmtInt(total);
    const coverageLabel = fmtPct(coverage);
    const articlesLabel = fmtInt(articles);
    // P168 B3-18：What-If / Break-Even / Milestone 三行整行令牌化 —— zh 页上这三段是英文整句。
    //   ⚠️ 兜底 = 改写前原文**逐字** ⇒ 英文页逐字不变（G9）；params 与兜底同源 ⇒ 模板不冻结运行时数值。
    //   ⚠️ 命名空间必须精确等于 toolAlias(slug) = 'kb_coverage_rate'。
    const altCoveragePct = fmtPct(altCoverage);
    const excellentCoveragePct = fmtPct(HEALTH_BANDS.excellent.threshold);
    const liftLabel = fmtInt(lift);
    const atCost24Label = fmtInt(atCost24);
    const needArticlesLabel = String(needArticles);
    return [
      '🩺 KB Coverage Health: ' + bandInfo.label + ' (' + fmtPct(coverage) + ' coverage · ' + fmtPct(gapR) + ' gap · ' + fmtInt(gap) + ' tickets/mo without KB)',
      makeToken(
        'calc_out.kb_coverage_rate.row.snapshot',
        '📊 Snapshot: ' + matchedLabel + ' of ' + totalLabel + ' tickets matched (' + coverageLabel + ') · ' + articlesLabel + ' articles in KB',
        { matched: matchedLabel, total: totalLabel, coverage: coverageLabel, articles: articlesLabel },
      ),
      makeToken(
        'calc_out.kb_coverage_rate.row.whatif_body',
        '🔄 What-If: if coverage climbs to ' + altCoveragePct + ' (Excellent), ~' + liftLabel + ' more tickets/mo find KB (at ~$24/ticket = ~$' + atCost24Label + '/mo saved)',
        { pct: altCoveragePct, tickets: liftLabel, saved: atCost24Label },
      ),
      makeToken(
        'calc_out.kb_coverage_rate.row.break_even_body',
        '⚖️ Break-Even: to hit ' + excellentCoveragePct + ' (Excellent), need ~' + liftLabel + ' more matched tickets OR ~' + needArticlesLabel + ' net new articles',
        { pct: excellentCoveragePct, tickets: liftLabel, articles: needArticlesLabel },
      ),
      makeToken(
        'calc_out.kb_coverage_rate.row.milestone_body',
        '🎯 Milestone: re-audit gap quarterly — product launches add 50-100 new ticket topics',
      ),
      '💡 Tip: ' + tipJson,
    ];
  },
  staticExamples: [
    '🩺 KB Coverage Health: Good (70.0% coverage · 30.0% gap · 1,500 tickets/mo without KB)\n$calc_out.kb_coverage_rate.row.snapshot{"matched":"3,500","total":"5,000","coverage":"70.0%","articles":"500"}|📊 Snapshot: 3,500 of 5,000 tickets matched (70.0%) · 500 articles in KB|\n$calc_out.kb_coverage_rate.row.whatif_body{"pct":"85.0%","tickets":"750","saved":"18,000"}|🔄 What-If: if coverage climbs to 85.0% (Excellent), ~750 more tickets/mo find KB (at ~$24/ticket = ~$18,000/mo saved)|\n$calc_out.kb_coverage_rate.row.break_even_body{"pct":"85.0%","tickets":"750","articles":"75"}|⚖️ Break-Even: to hit 85.0% (Excellent), need ~750 more matched tickets OR ~75 net new articles|\n$calc_out.kb_coverage_rate.row.milestone_body|🎯 Milestone: re-audit gap quarterly — product launches add 50-100 new ticket topics|\n💡 Tip: {"code":"kbcover_good","params":{"coverage":"70.0","gapPct":"30.0","gapTickets":"1500","total":"5000","articles":"500"}}',
  ],
  faq: [
    { q: 'What is KB coverage rate?', a: 'Coverage rate = (tickets with a matching KB article) / (total inbound tickets). It measures the breadth of your KB content vs. the real questions customers ask. TSIA 2024 reports mid-market B2B SaaS at 50-75% coverage; >85% indicates a mature KB.' },
    { q: 'How do I measure "ticket has a KB match"?', a: 'Most helpdesks (Zendesk, Intercom, Freshdesk) tag deflected tickets or log KB-article clicks before ticket creation. If untracked, you can manually sample 100 tickets monthly and check whether a matching article exists.' },
    { q: 'Does article quality matter?', a: 'No — coverage only counts article existence, not quality. Quality is measured separately by K-6 Article Helpfulness. A low-coverage KB can still have high-quality articles, but the volume of deflected tickets will be capped by the article count.' },
    { q: 'How does this pair with P12-5 Deflection?', a: 'P12-5 measures % of tickets deflected via KB/chatbot (downstream outcome). K-1 Coverage measures the upstream input (how many tickets HAVE a matching article). Low coverage caps deflection potential — fix K-1 to enable P12-5 to scale.' },
    { q: 'What is the industry_benchmark select for?', a: 'It is informational only (tooltip reference). Different verticals have different coverage expectations — FinTech and HealthTech typically run 60-70% (regulated/complex products) while SaaS runs 65-80%. The band thresholds are stable across all verticals.' },
    { q: 'Why does K-1 use 4 inputs when other calcs use 5?', a: 'K-1 is the simplest KB upstream metric — coverage is a single ratio. industry_benchmark is informational only (does not change math), total_articles supports Break-Even calc. K-2 through K-6 add complexity (freshness, search, quality).' },

    { q: "How do I measure KB coverage?", a: "Method 1: Sample 100 tickets, count how many have KB article. Divide by 100. Method 2: Categorize tickets, count distinct topics, count articles per topic. Method 3: User surveys (\"Did you find an answer?\"). Best: combination. Sample 50-100 tickets monthly. Track coverage by topic. Aim for 70%+ in 12 months." },
    { q: "What is the right KB coverage for SaaS?", a: "Best-in-class: 70-80% coverage (70-80% of support tickets have a corresponding KB article). Average: 40-50%. New KB: 20-30%. Aim for 10-20% improvement per year. Track by: feature area, ticket type, customer tier. Top 20 articles = 80% of impact. Focus on top 100 topics first." },
    { q: "How do I find KB gaps?", a: "Process: 1) Export last 90 days of tickets, 2) Categorize by topic, 3) Match to existing KB articles, 4) Identify topics without articles. Top gaps: features shipped recently, error messages, edge cases. Prioritize: high-volume gaps first. Author 1-2 articles/week. Coverage: 10-20% improvement in 6 months." },
    { q: "How do I prioritize what to document?", a: "Prioritize: 1) High-volume topics (top 20 = 80% of tickets), 2) Recently changed features, 3) High-value customer impact, 4) Tier-1 issues (deflection high). Score: ticket volume × customer impact × deflection potential. Aim: 1-2 articles per week. Track coverage growth monthly. Celebrate quick wins." },
    { q: "What is the difference between coverage and helpfulness?", a: "Coverage: % of topics with an article. Helpfulness: % of users who find the article helpful. Both matter. Coverage without helpfulness = useless articles. Helpfulness without coverage = missing topics. Aim for 70% coverage + 80% helpfulness. Best option: high coverage, high helpfulness. Track both separately. Improve the lower one first." },
    { q: "How do I scale KB writing with a small team?", a: "Tactics include 1) Crowdsource (let support/SMEs write drafts), 2) Edit a centralized author, 3) Templates + standards, 4) AI-assisted drafting, 5) Scheduled release of new articles. Most teams 1 author + 2-3 contributors produce 5-10 articles/week. Tooling: docs-as-code, GitHub, automated previews. Iterate fast." },
    { q: "How often should I update coverage target?", a: "Targets: 1) Year 1: 50% coverage (focus on top 50 topics), 2) Year 2: 70% coverage (top 200 topics), 3) Year 3+: 80-90% coverage (long tail topics). Coverage is asymptotic — last 20% takes 50% of effort. Track monthly. Celebrate milestones. Tie to: support cost reduction, customer satisfaction, contentvelocity." },
  ],
  howToUse: [
    'Enter monthly inbound tickets — pull from your helpdesk platform (Zendesk, Intercom, Freshdesk).',
    'Enter tickets with a matching KB article (deflected + ticket-with-suggestion) — most platforms tag this automatically.',
    'Enter total KB articles — admin count from your KB platform.',
    'Read the coverage rate band — 🟢 Excellent ≥85% · 🟡 Good 60-85% · 🟠 Warning 40-60% · 🔴 Critical <40%.',
    'Use the Snapshot line to identify gap_tickets (= articles needed) and feed to writers as a monthly backlog.',
  ],
  sources: [
    'https://www.tsia.com/blog/knowledge-management-benchmark',
    'https://www.zendesk.com/customer-experience-trends/',
    'https://www.gartner.com/en/customer-service-support',
    'https://www.nngroup.com/articles/help-and-documentation/',
  ],
  engineKey: true,
};
registerEngine(engine);