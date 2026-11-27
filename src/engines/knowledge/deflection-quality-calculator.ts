// P13-4 Deflection Quality
// 6-section v3 Business template (Health · Snapshot · What-If · Break-Even · Milestone · Tip)
//
// Mid-market B2B SaaS DevRel/Tech Writer persona ($10M-$50M ARR).
// Community-wisdom thresholds (NN/g + TSIA Knowledge-Centered Service 2024 + Intercom Help Center Best Practices).
// INVERSE on reopen rate: lower reopen = better deflection quality (critical uses Infinity).
import type { ToolEngine } from '../../core/engines/types';
import { registerEngine } from '../../core/engines/registry';
import { clampNonNegative } from '../../core/engines/helpers';
// P168 B3-15：结果输出 token 化 —— 服务端 makeToken / 客户端 customFn 前置**同一份**实现
//   （CALC_OUTPUT_MAKE_TOKEN_JS）⇒ 两端逐字节相同，不可能漂。
//   ⚠️ 兜底与 params **同源**（同一个局部变量）⇒ 英文页逐字不变（G9）、模板不冻结数值（G8）。
import { makeToken, CALC_OUTPUT_MAKE_TOKEN_JS } from '../../lib/calc-output-i18n';

export const HEALTH_BANDS = {
  excellent: { threshold: 0.08, label: 'Excellent', message: 'KB content solving customer problems.' },
  good:      { threshold: 0.15, label: 'Good',      message: 'Most deflected tickets stay solved.' },
  warning:   { threshold: 0.25, label: 'Warning',   message: 'Notable reopen rate - audit top articles.' },
  critical:  { threshold: Infinity, label: 'Critical', message: 'Deflection masking product gaps.' },
};

export function reopenRate(reopened: number, deflected: number): number {
  return deflected > 0 ? reopened / deflected : 0;
}

export function qualityPct(reopen: number): number {
  return Math.max(0, 100 - reopen * 100);
}

export function gapToTarget(quality: number, target: number): number {
  return target - quality;
}

export function calcHealthBand(reopen: number): keyof typeof HEALTH_BANDS {
  if (reopen <= HEALTH_BANDS.excellent.threshold) return 'excellent';
  if (reopen <= HEALTH_BANDS.good.threshold) return 'good';
  if (reopen <= HEALTH_BANDS.warning.threshold) return 'warning';
  return 'critical';
}

function fmtPct(x: number): string { return (x * 100).toFixed(1) + '%'; }
function fmtPctRaw(x: number): string { return x.toFixed(1) + '%'; }
function fmtInt(x: number): string { return Math.round(x).toLocaleString(); }

const engine: ToolEngine = {
  slug: 'solopreneur-deflection-quality-calculator',
  title: 'Deflection Quality',
  description:
    'Measure % of self-service-deflected tickets that get reopened (proxy for content quality). INVERSE health bands - lower reopen = better deflection: 🟢 ≤8% reopen · 🟡 8-15% · 🟠 15-25% · 🔴 >25%. For mid-market B2B SaaS ($10M-$50M ARR) DevRel Leads, Documentation Managers, and CS Ops leads.',
  inputs: [
    { name: 'tickets_deflected_30d', label: 'Tickets deflected (30d)',       placeholder: 'e.g. 1750', type: 'number' },
    { name: 'tickets_reopened_30d',  label: 'Tickets reopened (30d)',         placeholder: 'e.g. 210',  type: 'number' },
    { name: 'target_quality_pct',    label: 'Target quality % (no reopen)',   placeholder: 'e.g. 90',   type: 'number' },
    { name: 'deflection_source',     label: 'Deflection source',              placeholder: 'Both',      type: 'select', options: ['KB', 'Chatbot', 'Both'] },
  ],
  clientConfig: {
    type: 'custom',
    wordPools: {},
    customFn: CALC_OUTPUT_MAKE_TOKEN_JS + `/* FFK-SERVER-DERIVED:start (generated from the server code by scripts/customfn-port.ts -- do not edit by hand) */
try{let h=function(e){return Number.isNaN(e)?0:Math.max(0,e)},v=function(e,t){return t>0?e/t:0},w=function(e){return Math.max(0,100-e*100)},m=function(e,t){return t-e},x=function(e){return e<=o.excellent.threshold?"excellent":e<=o.good.threshold?"good":e<=o.warning.threshold?"warning":"critical"},d=function(e){return(e*100).toFixed(1)+"%"},g=function(e){return e.toFixed(1)+"%"},r=function(e){return Math.round(e).toLocaleString()},k=function(e,t,f){var a=O(e);return Array.isArray(a)?a.join(\`
\`):String(a)};var G=h,I=v,Q=w,B=m,E=x,J=d,$=g,z=r,U=k,n=tk,N='function tk(c,f,p){var q={};Object.keys(p||{}).forEach(function(k){q[k]=String(p[k])});var s=Object.keys(q).length?JSON.stringify(q):"";var j=s?"{"+s.slice(1,s.length-1).replace(/[{]/g,"\\\\\\\\u007b").replace(/[}]/g,"\\\\\\\\u007d")+"}":"";return "$"+c+j+"|"+String(f).replace(/\\\\|/g,"｜")+"|"}',n=new Function("return "+N)(),o={excellent:{threshold:.08,label:"Excellent",message:"KB content solving customer problems."},good:{threshold:.15,label:"Good",message:"Most deflected tickets stay solved."},warning:{threshold:.25,label:"Warning",message:"Notable reopen rate - audit top articles."},critical:{threshold:null,label:"Critical",message:"Deflection masking product gaps."}},O=function(e){const t=h(Number(e.tickets_deflected_30d)||0),f=Math.min(h(Number(e.tickets_reopened_30d)||0),t),a=h(Number(e.target_quality_pct)||0),P=String(e.deflection_source||"Both"),y=v(f,t),_=w(y),F=m(_,a),C=x(y),W=o[C],q=o.excellent.threshold,M=Math.max(0,f-q*t),l=r(f),c=r(t),i=d(y),R=P,s=g(_),u=String(a),p=(F>=0?"+":"")+F.toFixed(1),S=d(q),j=g(100-q*100),K=d(o.excellent.threshold),b=r(M),L=String(Math.ceil(M/10));return["🩺 Deflection Quality Health: "+W.label+" ("+d(y)+" reopen · "+g(_)+" quality · "+r(f)+" of "+r(t)+" reopened)",R==="KB"?n("calc_out.deflection_quality.row.snapshot_kb","📊 Snapshot: "+l+" of "+c+" tickets reopened ("+i+") via KB · quality "+s+" · target "+u+"% ("+p+"pp gap)",{reopened:l,deflected:c,reopen:i,quality:s,target:u,gap:p}):R==="Chatbot"?n("calc_out.deflection_quality.row.snapshot_chatbot","📊 Snapshot: "+l+" of "+c+" tickets reopened ("+i+") via Chatbot · quality "+s+" · target "+u+"% ("+p+"pp gap)",{reopened:l,deflected:c,reopen:i,quality:s,target:u,gap:p}):n("calc_out.deflection_quality.row.snapshot","📊 Snapshot: "+l+" of "+c+" tickets reopened ("+i+") via Both · quality "+s+" · target "+u+"% ("+p+"pp gap)",{reopened:l,deflected:c,reopen:i,quality:s,target:u,gap:p}),n("calc_out.deflection_quality.row.whatif_body","🔄 What-If: if reopen rate drops to "+S+" (Excellent), "+b+" fewer reopen tickets/mo - saved quality climbs to "+j,{pct:S,n:b,quality:j}),n("calc_out.deflection_quality.row.break_even_body","⚖️ Break-Even: to hit "+K+" reopen (Excellent), need "+b+" fewer reopens/mo OR refresh ~"+L+" top-reopen articles",{pct:K,n:b,articles:L}),n("calc_out.deflection_quality.row.milestone_body","🎯 Milestone: track reopen weekly - products that change >2x/year see reopen spikes 30 days post-release"),n("calc_out.deflection_quality.row.tip","💡 Tip: reopens >20% mean content is technically present but answers the WRONG question. Audit top-reopen articles monthly. Pair with [Article Freshness] (K-2) - stale articles drive reopen spikes.")]};return[k(inputs,pick,fill)]}finally{}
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
    const deflected = clampNonNegative(Number(inputs.tickets_deflected_30d) || 0);
    const reopened = Math.min(clampNonNegative(Number(inputs.tickets_reopened_30d) || 0), deflected);
    const targetPct = clampNonNegative(Number(inputs.target_quality_pct) || 0);
    const source = String(inputs.deflection_source || 'Both');
    const reopen = reopenRate(reopened, deflected);
    const quality = qualityPct(reopen);
    const gap = gapToTarget(quality, targetPct);
    const band = calcHealthBand(reopen);
    const bandInfo = HEALTH_BANDS[band];
    const altReopen = HEALTH_BANDS.excellent.threshold;
    const liftReopen = Math.max(0, reopened - altReopen * deflected);
    // P168 B3-15：Snapshot / Tip 两行令牌化 —— 兜底与 params 取**同一个局部变量**
    //   ⇒ 英文页逐字不变；locale 模板把该变量换成 {param} ⇒ 模板不冻结运行时数值。
    //   ⚠️ 命名空间必须精确等于 toolAlias(slug) = 'deflection_quality'（见 B3_15_BATCH）。
    const reopenedLabel = fmtInt(reopened);
    const deflectedLabel = fmtInt(deflected);
    const reopenLabel = fmtPct(reopen);
    const sourceLabel = source;
    const qualityLabel = fmtPctRaw(quality);
    const targetLabel = String(targetPct);
    const gapLabel = (gap >= 0 ? '+' : '') + gap.toFixed(1);
    // P168 B3-18：What-If / Break-Even / Milestone 三行整行令牌化 —— zh 页上这三段是英文整句。
    //   ⚠️ 兜底 = 改写前原文**逐字** ⇒ 英文页逐字不变（G9）；params 与兜底同源 ⇒ 模板不冻结运行时数值。
    //   ⚠️ 命名空间必须精确等于 toolAlias(slug) = 'deflection_quality'。
    const altReopenPct = fmtPct(altReopen);
    const savedQualityPct = fmtPctRaw(100 - altReopen * 100);
    const excellentReopenPct = fmtPct(HEALTH_BANDS.excellent.threshold);
    const liftReopenLabel = fmtInt(liftReopen);
    const refreshArticlesLabel = String(Math.ceil(liftReopen / 10));
    return [
      '🩺 Deflection Quality Health: ' + bandInfo.label + ' (' + fmtPct(reopen) + ' reopen · ' + fmtPctRaw(quality) + ' quality · ' + fmtInt(reopened) + ' of ' + fmtInt(deflected) + ' reopened)',
      // ⭐⭐ P168 B3-18：英文枚举值（KB / Chatbot / Both）**不能塞在 params 里**
      //   ⇒ zh 模板只能把 params 原样插出来 ⇒ 英文枚举改不掉（zh 页中英混排）。
      //   ⇒ 按分支拆 code：枚举词变成**模板字面量** ⇒ 兜底逐字不变（英文页一个字都不改）⇒ zh 模板可译。
      //   ⚠️ 本 Task 只碰这一行（形态① 的 whatif / break_even / milestone 三行是 Task 2 的产物 ⇒ 不动）。
      (sourceLabel === 'KB'
        ? makeToken(
            'calc_out.deflection_quality.row.snapshot_kb',
            '📊 Snapshot: ' + reopenedLabel + ' of ' + deflectedLabel + ' tickets reopened (' + reopenLabel + ') via KB · quality ' + qualityLabel + ' · target ' + targetLabel + '% (' + gapLabel + 'pp gap)',
            { reopened: reopenedLabel, deflected: deflectedLabel, reopen: reopenLabel, quality: qualityLabel, target: targetLabel, gap: gapLabel },
          )
        : sourceLabel === 'Chatbot'
        ? makeToken(
            'calc_out.deflection_quality.row.snapshot_chatbot',
            '📊 Snapshot: ' + reopenedLabel + ' of ' + deflectedLabel + ' tickets reopened (' + reopenLabel + ') via Chatbot · quality ' + qualityLabel + ' · target ' + targetLabel + '% (' + gapLabel + 'pp gap)',
            { reopened: reopenedLabel, deflected: deflectedLabel, reopen: reopenLabel, quality: qualityLabel, target: targetLabel, gap: gapLabel },
          )
        : makeToken(
            'calc_out.deflection_quality.row.snapshot',
            '📊 Snapshot: ' + reopenedLabel + ' of ' + deflectedLabel + ' tickets reopened (' + reopenLabel + ') via Both · quality ' + qualityLabel + ' · target ' + targetLabel + '% (' + gapLabel + 'pp gap)',
            { reopened: reopenedLabel, deflected: deflectedLabel, reopen: reopenLabel, quality: qualityLabel, target: targetLabel, gap: gapLabel },
          )),
      makeToken(
        'calc_out.deflection_quality.row.whatif_body',
        '🔄 What-If: if reopen rate drops to ' + altReopenPct + ' (Excellent), ' + liftReopenLabel + ' fewer reopen tickets/mo - saved quality climbs to ' + savedQualityPct,
        { pct: altReopenPct, n: liftReopenLabel, quality: savedQualityPct },
      ),
      makeToken(
        'calc_out.deflection_quality.row.break_even_body',
        '⚖️ Break-Even: to hit ' + excellentReopenPct + ' reopen (Excellent), need ' + liftReopenLabel + ' fewer reopens/mo OR refresh ~' + refreshArticlesLabel + ' top-reopen articles',
        { pct: excellentReopenPct, n: liftReopenLabel, articles: refreshArticlesLabel },
      ),
      makeToken(
        'calc_out.deflection_quality.row.milestone_body',
        '🎯 Milestone: track reopen weekly - products that change >2x/year see reopen spikes 30 days post-release',
      ),
      makeToken(
        'calc_out.deflection_quality.row.tip',
        '💡 Tip: reopens >20% mean content is technically present but answers the WRONG question. Audit top-reopen articles monthly. Pair with [Article Freshness] (K-2) - stale articles drive reopen spikes.',
      ),
    ];
  },
  staticExamples: [
    '🩺 Deflection Quality Health: Good (12.0% reopen · 88.0% quality · 210 of 1,750 reopened)\n$calc_out.deflection_quality.row.snapshot{"reopened":"210","deflected":"1,750","reopen":"12.0%","quality":"88.0%","target":"90","gap":"+2.0"}|📊 Snapshot: 210 of 1,750 tickets reopened (12.0%) via Both · quality 88.0% · target 90% (+2.0pp gap)|\n$calc_out.deflection_quality.row.whatif_body{"pct":"8.0%","n":"70","quality":"92.0%"}|🔄 What-If: if reopen rate drops to 8.0% (Excellent), 70 fewer reopen tickets/mo - saved quality climbs to 92.0%|\n$calc_out.deflection_quality.row.break_even_body{"pct":"8.0%","n":"70","articles":"7"}|⚖️ Break-Even: to hit 8.0% reopen (Excellent), need 70 fewer reopens/mo OR refresh ~7 top-reopen articles|\n$calc_out.deflection_quality.row.milestone_body|🎯 Milestone: track reopen weekly - products that change >2x/year see reopen spikes 30 days post-release|\n$calc_out.deflection_quality.row.tip|💡 Tip: reopens >20% mean content is technically present but answers the WRONG question. Audit top-reopen articles monthly. Pair with [Article Freshness] (K-2) - stale articles drive reopen spikes.|',
  ],
  faq: [
    { q: 'What is deflection quality?', a: 'Deflection quality measures the % of self-service-deflected tickets (via KB or chatbot) that customers reopen within 30 days. Reopen is the strongest proxy for content quality - if a customer had to come back, the article did not solve their problem. TSIA 2024 reports mature KBs run 8-15% reopen; >25% means content is technically present but wrong.' },
    { q: 'Why track reopen vs deflection volume?', a: 'P12-5 deflection rate counts HOW MANY tickets are deflected (volume metric). K-4 quality measures HOW GOOD those deflections are (reopen proxy). High volume + high reopen = false economy - looks good in dashboards but customers are frustrated. Mid-market target: 25-40% deflection AND ≤15% reopen.' },
    { q: 'How do I measure reopen?', a: 'Most helpdesks (Zendesk, Intercom, Freshdesk) tag tickets as "reopens" when a customer replies within X days of a closed-by-self-service ticket. Default window: 30 days. Export via helpdesk API or analytics warehouse. If untagged, sample 100 deflected tickets monthly and check reply history.' },
    { q: 'What if reopen is high (>25%)?', a: 'Audit the top 10 reopened articles monthly. Common causes: (1) screenshots show old UI, (2) steps reference deprecated features, (3) answer addresses a tangential question. Refreshing 1-2 articles per week compounds - 8% reopen is achievable in 6 months for a 500-article KB.' },
    { q: 'How does this pair with K-2 Article Freshness?', a: 'K-2 measures WHAT % of articles are updated recently (upstream metric). K-4 measures whether articles actually solve problems (downstream outcome). Low K-2 + high K-4 reopen = stale content. Audit stale FIRST when reopens climb.' },
    { q: 'Why does K-4 use 4 inputs (vs 3 for K-2)?', a: 'K-4 adds deflection_source (KB/Chatbot/Both) because chatbot reopens typically run 2-3x higher than KB reopens (chatbots answer narrowly). Knowing the source lets you triage - chatbot reopens = intent-matching gaps; KB reopens = content gaps.' },

    { q: "How is deflection quality different from deflection rate?", a: "Deflection rate: % of tickets avoided (potentially good or bad). Deflection quality: % of deflected tickets that were actually resolved. Bad deflection: user searches, finds nothing, gets frustrated, gives up, calls support anyway (higher cost). High deflection + high quality = true success. Track both. Quality matters more than quantity." },
    { q: "What causes low deflection quality?", a: "Causes: 1) Search returning irrelevant results, 2) Outdated content, 3) Content doesn't match user query, 4) Too-jargon-y for users, 5) Critical info missing. Symptoms: users go to search → find article → create ticket anyway. Fix: better search (AI/LLM-powered), content audit, user journey mapping. Most teams: 50%+ improvement in 6 months." },
    { q: "How do I improve deflection quality?", a: "Tactics include 1) Better search (Algolia, AI search), 2) AI chatbot for natural language queries, 3) Content audit (top 100 articles quarterly), 4) User research (where do users get stuck?), 5) Improve article helpfulness (track feedback). Most teams 20-40% improvement in quality in 6 months. Aim for deflection rate >40% AND quality >70%." },
    { q: "What is the right deflection target?", a: "B2B SaaS: 40-60% deflection is good. 70%+ is excellent. B2C: 30-50%. By topic: 60-80% for tier-1 (password, billing), 20-40% for tier-2 (technical issues). Tie deflection to ticket topic. Set per-topic targets. Realistic: 10-20 point improvement per year. Aim for steady growth, not perfection." },
    { q: "How do I measure deflection quality?", a: "Formula: 1 - (tickets created after view / total deflection). Track: KB views that led to ticket creation. Per article: ticket creation rate (post-view). Top 20 articles: 5-15% ticket creation = good. >30% = poor quality. Use: Google Analytics event tracking on KB articles, integrate with ticket system. Most platforms have reports." },
    { q: "How do AI chatbots improve deflection quality?", a: "Modern AI chatbots (GPT-4 class) handle natural language queries, return relevant answers, escalate when unsure. Improvement: 30-50% better deflection than keyword search. Limits: not all queries. Best option: hybrid (AI for quick lookup, human for complex). Most teams 60%+ deflection with AI + good KB. ROI: 5-10x in 12 months." },
    { q: "What is the cost of poor deflection quality?", a: "Poor deflection: users give up, escalate to higher-cost channels. Cost: 3-5x higher (chat > email > KB). Bad experience: increased churn. Industry data: 80% of customers have tried self-service before contacting support. If self-service fails, 60% report being frustrated. Avoid at all costs. Quality matters more than quantity." },
  ],
  howToUse: [
    'Pull tickets_deflected_30d from your helpdesk platform - count of tickets closed by self-service (KB click or chatbot resolve) in the last 30 days.',
    'Pull tickets_reopened_30d - tickets where the customer replied within 30 days of self-service closure.',
    'Enter your target_quality_pct - typically 85-95% (default 90%).',
    'Select deflection_source (KB / Chatbot / Both) - chatbot reopens typically run higher than KB.',
    'Read the reopen rate band - 🟢 Excellent ≤8% · 🟡 Good 8-15% · 🟠 Warning 15-25% · 🔴 Critical >25%.',
    'Use Snapshot to identify the reopen tickets count = candidate articles to audit (10-20 articles per refresh cycle).',
  ],
  sources: [
    'https://www.tsia.com/blog/knowledge-centered-service',
    'https://www.nngroup.com/articles/help-and-documentation/',
    'https://www.intercom.com/help/articles/what-is-help-center-best-practices',
    'https://www.zendesk.com/customer-experience-trends/',
  ],
  engineKey: true,
};
registerEngine(engine);
