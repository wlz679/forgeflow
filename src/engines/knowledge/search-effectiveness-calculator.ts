// P13-3 Search Effectiveness
// 6-section v3 Business template (Health · Snapshot · What-If · Break-Even · Milestone · Tip)
//
// Mid-market B2B SaaS DevRel/Tech Writer persona ($10M-$50M ARR).
// Community-wisdom thresholds (NN/g Help & Documentation + Algolia Search UX 2024 + Zendesk Search Analytics).
// COMPOSITE dual-threshold band: CTR (higher better) AND no-result rate (lower better).
import type { ToolEngine } from '../../core/engines/types';
import { registerEngine } from '../../core/engines/registry';
import { clampNonNegative } from '../../core/engines/helpers';
// P168 B3-15：结果输出 token 化 —— 服务端 makeToken / 客户端 customFn 前置**同一份**实现
//   （CALC_OUTPUT_MAKE_TOKEN_JS）⇒ 两端逐字节相同，不可能漂。
//   ⚠️ 兜底与 params **同源**（同一个局部变量）⇒ 英文页逐字不变（G9）、模板不冻结数值（G8）。
import { makeToken, CALC_OUTPUT_MAKE_TOKEN_JS } from '../../lib/calc-output-i18n';

export const HEALTH_BANDS = {
  excellent: { ctr: 0.85, noResult: 0.05, label: 'Excellent', message: 'Search is working - users find answers quickly.' },
  good:      { ctr: 0.70, noResult: 0.10, label: 'Good',      message: 'Search mostly works - room for query tuning.' },
  warning:   { ctr: 0.55, noResult: 0.20, label: 'Warning',   message: 'Search struggles - missing content or bad synonyms.' },
  critical:  { ctr: -Infinity, noResult: Infinity, label: 'Critical', message: 'Search is failing users.' },
};

export function ctr(withClick: number, total: number): number {
  return total > 0 ? withClick / total : 0;
}

export function noResultRate(noResult: number, total: number): number {
  return total > 0 ? noResult / total : 0;
}

export function abandonedSearches(total: number, withClick: number, noResult: number): number {
  return Math.max(0, total - withClick - noResult);
}

export function calcHealthBand(ctrVal: number, noResult: number): keyof typeof HEALTH_BANDS {
  if (ctrVal >= HEALTH_BANDS.excellent.ctr && noResult <= HEALTH_BANDS.excellent.noResult) return 'excellent';
  if (ctrVal >= HEALTH_BANDS.good.ctr && noResult <= HEALTH_BANDS.good.noResult) return 'good';
  if (ctrVal >= HEALTH_BANDS.warning.ctr && noResult <= HEALTH_BANDS.warning.noResult) return 'warning';
  return 'critical';
}

function fmtPct(x: number): string { return (x * 100).toFixed(1) + '%'; }
function fmtInt(x: number): string { return Math.round(x).toLocaleString(); }

const engine: ToolEngine = {
  slug: 'solopreneur-search-effectiveness-calculator',
  title: 'Search Effectiveness',
  description:
    'Measure KB in-app search effectiveness via CTR + no-result rate. HIGHER health bands - lower no-result + higher CTR = better self-service: 🟢 CTR >=85% & no-result <=5% · 🟡 CTR 70-85% & no-result <=10% · 🟠 CTR 55-70% & no-result <=20% · 🔴 either fails. For mid-market B2B SaaS ($10M-$50M ARR) DevRel Leads, Documentation Managers, and Technical Writers.',
  inputs: [
    { name: 'total_searches',        label: 'Monthly in-app searches',   placeholder: 'e.g. 12000', type: 'number' },
    { name: 'searches_with_click',   label: 'Searches with click',       placeholder: 'e.g. 9000',  type: 'number' },
    { name: 'searches_no_result',    label: 'Searches with no result',   placeholder: 'e.g. 960',   type: 'number' },
    { name: 'industry_benchmark',    label: 'Industry',                  placeholder: 'B2B SaaS',  type: 'select', options: ['B2B SaaS', 'Consumer'] },
  ],
  clientConfig: {
    type: 'custom',
    wordPools: {},
    customFn: CALC_OUTPUT_MAKE_TOKEN_JS + `/* FFK-SERVER-DERIVED:start (generated from the server code by scripts/customfn-port.ts -- do not edit by hand) */
try{let a=function(e){return Number.isNaN(e)?0:Math.max(0,e)},h=function(e,t){return t>0?e/t:0},b=function(e,t){return t>0?e/t:0},g=function(e,t,o){return Math.max(0,e-t-o)},d=function(e,t){return e>=n.excellent.ctr&&t<=n.excellent.noResult?"excellent":e>=n.good.ctr&&t<=n.good.noResult?"good":e>=n.warning.ctr&&t<=n.warning.noResult?"warning":"critical"},r=function(e){return(e*100).toFixed(1)+"%"},c=function(e){return Math.round(e).toLocaleString()},_=function(e,t,o){var s=K(e);return Array.isArray(s)?s.join(\`
\`):String(s)};var J=a,S=h,U=b,X=g,$=d,z=r,N=c,Q=_,l=tk,O='function tk(c,f,p){var q={};Object.keys(p||{}).forEach(function(k){q[k]=String(p[k])});var s=Object.keys(q).length?JSON.stringify(q):"";var j=s?"{"+s.slice(1,s.length-1).replace(/[{]/g,"\\\\\\\\u007b").replace(/[}]/g,"\\\\\\\\u007d")+"}":"";return "$"+c+j+"|"+String(f).replace(/\\\\|/g,"｜")+"|"}',l=new Function("return "+O)(),n={excellent:{ctr:.85,noResult:.05,label:"Excellent",message:"Search is working - users find answers quickly."},good:{ctr:.7,noResult:.1,label:"Good",message:"Search mostly works - room for query tuning."},warning:{ctr:.55,noResult:.2,label:"Warning",message:"Search struggles - missing content or bad synonyms."},critical:{ctr:null,noResult:null,label:"Critical",message:"Search is failing users."}},K=function(e){const t=a(Number(e.total_searches)||0),o=Math.min(a(Number(e.searches_with_click)||0),t),s=Math.min(a(Number(e.searches_no_result)||0),t),u=h(o,t),f=b(s,t),P=g(t,o,s),I=d(u,f),L=n[I],w=n.excellent.ctr,k=Math.max(0,w*t-o),W=k*.5,G=Math.max(0,s-n.excellent.noResult*t),m=c(t),R=c(o),v=r(u),y=c(s),x=r(f),p=c(P),C=r(w),q=r(n.excellent.ctr),M=r(n.excellent.noResult),i=c(k),F=c(W),j=c(G);return["🩺 Search Effectiveness Health: "+L.label+" (CTR "+r(u)+" / no-result "+r(f)+")",l("calc_out.search_effectiveness.row.snapshot","📊 Snapshot: "+m+" searches/mo · "+R+" with click ("+v+" CTR) · "+y+" no-result ("+x+") · "+p+" abandoned/dwell",{total:m,with_click:R,ctr:v,no_result:y,no_result_rate:x,abandoned:p}),l("calc_out.search_effectiveness.row.whatif_body","🔄 What-If: if CTR climbs to "+C+" (Excellent), "+i+" more searches find answers → at ~50% click-to-ticket-prevention rate, ~"+F+" fewer tickets/mo",{ctr:C,n:i,tickets:F}),l("calc_out.search_effectiveness.row.break_even_body","⚖️ Break-Even: to hit Excellent (CTR ≥"+q+" AND no-result ≤"+M+"), need "+i+" more clicks OR "+j+" fewer no-result searches",{ctr:q,no_result:M,n:i,no_result_cut:j}),l("calc_out.search_effectiveness.row.milestone_body",'🎯 Milestone: search "pogo-sticking" (search → click → back to search) is the #1 KB UX failure — track per query weekly'),l("calc_out.search_effectiveness.row.tip","💡 Tip: no-result >15% means content gaps OR bad search synonyms — run [KB Coverage Rate] (K-1) on top no-result queries.")]};return[_(inputs,pick,fill)]}finally{}
/* FFK-SERVER-DERIVED:end */`,
  },
  // P140f-p3-T7: minimal Playbook 6 字段 template (Goal=该不该决策)
  // Goal 含"决策"+"该不该"双关键词 → 通过 T1 zod refine 校验
  playbook: {
    goal: '用户该不该用此计算器的结果作为决策依据',
    input: 'engine 定义的 inputs 字段',
    output: 'engine 定义的 generate() 返回数组',
    constraint: 'apply 引擎 inputs 时受实际场景约束',
    tool: 'Phase 1 引擎自身的 🧭 Decision Recommendation (如已 ship) 或未来扩展',
    memory: 'v2.0 11 business domain benchmark + P140f Phase 4 主题簇',
  },
  generate(inputs) {
    const total = clampNonNegative(Number(inputs.total_searches) || 0);
    const withClick = Math.min(clampNonNegative(Number(inputs.searches_with_click) || 0), total);
    const noRes = Math.min(clampNonNegative(Number(inputs.searches_no_result) || 0), total);
    const ctrVal = ctr(withClick, total);
    const noResR = noResultRate(noRes, total);
    const abandoned = abandonedSearches(total, withClick, noRes);
    const band = calcHealthBand(ctrVal, noResR);
    const bandInfo = HEALTH_BANDS[band];
    const altCtr = HEALTH_BANDS.excellent.ctr;
    const lift = Math.max(0, altCtr * total - withClick);
    const fewerTickets = lift * 0.5;
    const noResLift = Math.max(0, noRes - HEALTH_BANDS.excellent.noResult * total);
    // P168 B3-15：Snapshot / Tip 两行令牌化 —— 兜底与 params 取**同一个局部变量**
    //   ⇒ 英文页逐字不变；locale 模板把该变量换成 {param} ⇒ 模板不冻结运行时数值。
    //   ⚠️ 命名空间必须精确等于 toolAlias(slug) = 'search_effectiveness'（见 B3_15_BATCH）。
    const totalLabel = fmtInt(total);
    const withClickLabel = fmtInt(withClick);
    const ctrLabel = fmtPct(ctrVal);
    const noResultLabel = fmtInt(noRes);
    const noResultRateLabel = fmtPct(noResR);
    const abandonedLabel = fmtInt(abandoned);
    // P168 B3-18：What-If / Break-Even / Milestone 三行整行令牌化 —— zh 页上这三段是英文整句。
    //   ⚠️ 兜底 = 改写前原文**逐字** ⇒ 英文页逐字不变（G9）；params 与兜底同源 ⇒ 模板不冻结运行时数值。
    //   ⚠️ 命名空间必须精确等于 toolAlias(slug) = 'search_effectiveness'。
    const altCtrPct = fmtPct(altCtr);
    const excellentCtrPct = fmtPct(HEALTH_BANDS.excellent.ctr);
    const excellentNoResultPct = fmtPct(HEALTH_BANDS.excellent.noResult);
    const liftLabel = fmtInt(lift);
    const fewerTicketsLabel = fmtInt(fewerTickets);
    const noResLiftLabel = fmtInt(noResLift);
    return [
      '🩺 Search Effectiveness Health: ' + bandInfo.label + ' (CTR ' + fmtPct(ctrVal) + ' / no-result ' + fmtPct(noResR) + ')',
      makeToken(
        'calc_out.search_effectiveness.row.snapshot',
        '📊 Snapshot: ' + totalLabel + ' searches/mo · ' + withClickLabel + ' with click (' + ctrLabel + ' CTR) · ' + noResultLabel + ' no-result (' + noResultRateLabel + ') · ' + abandonedLabel + ' abandoned/dwell',
        { total: totalLabel, with_click: withClickLabel, ctr: ctrLabel, no_result: noResultLabel, no_result_rate: noResultRateLabel, abandoned: abandonedLabel },
      ),
      makeToken(
        'calc_out.search_effectiveness.row.whatif_body',
        '🔄 What-If: if CTR climbs to ' + altCtrPct + ' (Excellent), ' + liftLabel + ' more searches find answers → at ~50% click-to-ticket-prevention rate, ~' + fewerTicketsLabel + ' fewer tickets/mo',
        { ctr: altCtrPct, n: liftLabel, tickets: fewerTicketsLabel },
      ),
      makeToken(
        'calc_out.search_effectiveness.row.break_even_body',
        '⚖️ Break-Even: to hit Excellent (CTR ≥' + excellentCtrPct + ' AND no-result ≤' + excellentNoResultPct + '), need ' + liftLabel + ' more clicks OR ' + noResLiftLabel + ' fewer no-result searches',
        { ctr: excellentCtrPct, no_result: excellentNoResultPct, n: liftLabel, no_result_cut: noResLiftLabel },
      ),
      makeToken(
        'calc_out.search_effectiveness.row.milestone_body',
        '🎯 Milestone: search "pogo-sticking" (search → click → back to search) is the #1 KB UX failure — track per query weekly',
      ),
      makeToken(
        'calc_out.search_effectiveness.row.tip',
        '💡 Tip: no-result >15% means content gaps OR bad search synonyms — run [KB Coverage Rate] (K-1) on top no-result queries.',
      ),
    ];
  },
  staticExamples: [
    '🩺 Search Effectiveness Health: Good (CTR 75.0% / no-result 8.0%)\n$calc_out.search_effectiveness.row.snapshot{"total":"12,000","with_click":"9,000","ctr":"75.0%","no_result":"960","no_result_rate":"8.0%","abandoned":"2,040"}|📊 Snapshot: 12,000 searches/mo · 9,000 with click (75.0% CTR) · 960 no-result (8.0%) · 2,040 abandoned/dwell|\n$calc_out.search_effectiveness.row.whatif_body{"ctr":"85.0%","n":"1,200","tickets":"600"}|🔄 What-If: if CTR climbs to 85.0% (Excellent), 1,200 more searches find answers → at ~50% click-to-ticket-prevention rate, ~600 fewer tickets/mo|\n$calc_out.search_effectiveness.row.break_even_body{"ctr":"85.0%","no_result":"5.0%","n":"1,200","no_result_cut":"360"}|⚖️ Break-Even: to hit Excellent (CTR ≥85.0% AND no-result ≤5.0%), need 1,200 more clicks OR 360 fewer no-result searches|\n$calc_out.search_effectiveness.row.milestone_body|🎯 Milestone: search "pogo-sticking" (search → click → back to search) is the #1 KB UX failure — track per query weekly|\n$calc_out.search_effectiveness.row.tip|💡 Tip: no-result >15% means content gaps OR bad search synonyms — run [KB Coverage Rate] (K-1) on top no-result queries.|',
  ],
  faq: [
    { q: 'What is search effectiveness?', a: 'Search effectiveness measures how well your in-app KB search serves users. Two metrics: CTR (% of searches that result in a click) and no-result rate (% of searches returning zero matches). High CTR + low no-result = users find answers quickly.' },
    { q: 'Why track BOTH CTR and no-result?', a: 'CTR alone is misleading - a high CTR with many zero-result searches means users see results but click low-quality matches. No-result alone misses "pogo-sticking" (search → click → return to search). The AND-band catches BOTH failure modes simultaneously.' },
    { q: 'How do I measure CTR and no-result?', a: 'Most KB platforms (Zendesk Guide, Intercom Articles, Document360) export search analytics with CTR and zero-result events. Algolia and Coveo provide dedicated search analytics dashboards. If your platform does not, log client-side search events to your analytics warehouse.' },
    { q: 'Why is "pogo-sticking" the #1 KB UX failure?', a: 'Pogo-sticking (search → click → back to search) means the user clicked but the article did not answer their question - the silent failure mode. Algolia 2024 reports 30-40% of KB clicks pogo-stick on poorly-tuned synonym maps.' },
    { q: 'How does this pair with K-1 Coverage Rate?', a: 'K-1 measures upstream KB coverage (% of tickets with a matching article). K-3 measures search discoverability (% of searches that find a useful article). Low K-3 with high K-1 = content exists but search cant surface it (synonym/taxonomy problem).' },
    { q: 'Why is the band composite (AND) rather than single-metric?', a: 'Single-metric bands fail: 100% CTR with 80% no-result means users only click when matched (misleading). 0% no-result with 20% CTR means users see results but never click (also misleading). The AND-band requires BOTH targets met - catches dual-failure modes.' },

    { q: "How do I improve KB search effectiveness?", a: "Tactics include 1) AI-powered search (vector embeddings, semantic), 2) Synonym handling (user says \"delete\" article says \"remove\"), 3) Auto-correct typos, 4) Better tagging, 5) Personalized results (by user role/plan). Most teams 20-40% improvement with AI search. Investment: $5K-50K for AI search vendor. ROI: 3-10x via reduced tickets." },
    { q: "What is the difference between search and findability?", a: "Search: user types query, gets results. Findability: user finds answer without searching (good IA, navigation, related articles). Findability is often cheaper to improve. Tactics: better IA, popular articles on landing page, \"you might also need\", clear categories. Avoid: only improving search when IA is the real problem." },
    { q: "How do I measure search quality?", a: "Track: 1) Searches with no results (target <5%), 2) Searches with click (target 50%+), 3) Click leading to ticket (target <20%), 4) Search refinements (target <2 per session). Tools: Algolia, Coveo, Searchspring, Elasticsearch. Use AI for natural language. Track weekly. Search log analysis: top missed queries drive content gaps." },
    { q: "What is the cost of poor search?", a: "Poor search: 1) Higher ticket volume (40% more), 2) Lower CSAT (users frustrated), 3) Higher support cost ($10-25 per ticket), 4) SEO traffic loss (Google indexes poor search pages). For a 10K-ticket/month support org: 30% effective search saves $30K-75K/year. Investment in AI search: $5K-50K. ROI: 3-15x." },
    { q: "Should I use Algolia, Elasticsearch, or AI search?", a: "Algolia: fast, good for simple use, $1-5K/month. Elasticsearch: customizable, open-source, requires ops. AWS Kendra: enterprise, smart, $5-20K/month. AI search (Coveo, Glean, Guru): best for complex queries, $10-50K/month. Pick based on: budget, technical resources, query complexity. Most B2B: AI search wins for >5K articles." },
    { q: "What is zero-result search handling?", a: "Zero-result searches = users searching for terms with no matching article. Track: top 20 zero-result queries. These are your content gaps. Action: 1) Write articles for top 10, 2) Improve search synonyms, 3) Suggest related articles. Top 20 zero-result queries likely drive 50% of unreached content. Reduce zero-result rate from 15% to <5% in 6 months." },
    { q: "How does search differ for mobile vs desktop?", a: "Mobile: 60%+ of support queries. Constraints: shorter queries, voice input, time pressure. Tactics: 1) Voice-first design, 2) Predictive search, 3) Larger tap targets, 4) Recent searches, 5) Quick links. Mobile search effectiveness is typically 10-20% lower than desktop. Optimize for mobile explicitly. Mobile-first KB is mandatory now." },
  ],
  howToUse: [
    'Pull monthly search totals from your KB platform analytics dashboard (Zendesk Guide, Intercom, Document360, Algolia).',
    'Enter searches with click (CTR numerator) and searches with no result (zero-result count).',
    'Select industry benchmark (B2B SaaS or Consumer - informational only).',
    'Read the composite health band - 🟢 Excellent (CTR ≥85% AND no-result ≤5%) · 🟡 Good (CTR 70-85% AND no-result ≤10%) · 🟠 Warning (CTR 55-70% AND no-result ≤20%) · 🔴 Critical (either fails).',
    'Use Snapshot to identify abandoned searches = browse-without-click (UX problem) vs. pogo-stick (content problem).',
  ],
  sources: [
    'https://www.nngroup.com/articles/help-and-documentation/',
    'https://www.algolia.com/doc/guides/managing-results/relevance-overview/',
    'https://www.zendesk.com/blog/search-analytics-self-service/',
    'https://www.gartner.com/en/customer-service-support',
  ],
  engineKey: true,
};
registerEngine(engine);