// P12-6 Support Team Capacity Planning
// 6-section v3 Business template (Health · Snapshot · What-If · Break-Even · Milestone · Tip)
//
// Mid-market B2B SaaS CS Ops persona ($10M-$50M ARR).
// Community-wisdom thresholds (TSIA 2024 Workforce Optimization + ICMI 2023 + Zendesk 2024).
// Capacity planning: productive_min = hours × 60 × (1-shrink) × (occ/100).
import type { ToolEngine } from '../../core/engines/types';
import { registerEngine } from '../../core/engines/registry';
import { clampNonNegative } from '../../core/engines/helpers';
// P168 B3-15：结果输出 token 化 —— 服务端 makeToken / 客户端 customFn 前置**同一份**实现
//   （CALC_OUTPUT_MAKE_TOKEN_JS）⇒ 两端逐字节相同，不可能漂。
//   ⚠️ 兜底与 params **同源**（同一个局部变量）⇒ 英文页逐字不变（G9）、模板不冻结数值（G8）。
//   ⚠️ 命名空间必须精确等于 toolAlias(slug)（见 tests/scripts/p168-tokenized-engines.mjs）。
import { makeToken, CALC_OUTPUT_MAKE_TOKEN_JS } from '../../lib/calc-output-i18n';

export const HEALTH_BANDS = {
  excellent: { threshold: 85, label: '🟢 Excellent', message: 'Healthy buffer — agents have ≥15% capacity for spikes + training.' },
  good:      { threshold: 100, label: '🟡 Good',      message: 'Healthy utilization — buffer for after-call work, but no room for big spikes.' },
  warning:   { threshold: 120, label: '🟠 Warning',   message: 'No buffer — burnout risk; expect attrition within 1-2 quarters.' },
  critical:  { threshold: Infinity, label: '🔴 Critical', message: 'Overworked — agents cannot complete work; attrition imminent.' },
};

export type HealthBandKey = keyof typeof HEALTH_BANDS;

export function totalHandleMin(monthlyTickets: number, avgHandleMin: number): number {
  return monthlyTickets * avgHandleMin;
}

export function productiveMinPerAgent(workHoursPerMonth: number, shrinkagePct: number, targetOccupancyPct: number): number {
  return workHoursPerMonth * 60 * (1 - shrinkagePct / 100) * (targetOccupancyPct / 100);
}

export function requiredAgentsRaw(totalMin: number, productiveMin: number): number {
  if (productiveMin <= 0) return 0;
  return totalMin / productiveMin;
}

export function requiredAgents(totalMin: number, productiveMin: number): number {
  return Math.ceil(requiredAgentsRaw(totalMin, productiveMin));
}

export function utilizationActual(totalMin: number, productiveMin: number, agents: number): number {
  if (agents <= 0) return Infinity;
  return (totalMin / (agents * productiveMin)) * 100;
}

export function calcHealthBand(utilPct: number): HealthBandKey {
  if (utilPct <= HEALTH_BANDS.excellent.threshold) return 'excellent';
  if (utilPct <= HEALTH_BANDS.good.threshold) return 'good';
  if (utilPct <= HEALTH_BANDS.warning.threshold) return 'warning';
  return 'critical';
}

function fmtPct(x: number): string { return x.toFixed(1) + '%'; }
function fmtMin(x: number): string { return Math.round(x).toLocaleString() + ' min'; }
function fmtMoney(x: number): string { return '$' + Math.round(x).toLocaleString(); }

const engine: ToolEngine = {
  slug: 'solopreneur-support-capacity-planning-calculator',
  title: 'Support Team Capacity Planning Calculator',
  description:
    'Plan headcount capacity using handle time, shrinkage, and target occupancy. INVERSE health bands — lower utilization = more buffer: 🟢 ≤85% (15%+ buffer) · 🟡 85-100% · 🟠 100-120% · 🔴 >120%. For mid-market B2B SaaS ($10M-$50M ARR) CS Ops managers and Head-of-CS.',
  inputs: [
    { name: 'monthly_tickets',        label: 'Expected monthly tickets',         placeholder: 'e.g. 5000', type: 'number' },
    { name: 'avg_handle_time_min',    label: 'Average handle time (minutes)',    placeholder: 'e.g. 18',   type: 'number' },
    { name: 'target_occupancy_pct',   label: 'Target occupancy (%)',            placeholder: 'e.g. 70',   type: 'number' },
    { name: 'work_hours_per_month',   label: 'Work hours per agent per month',   placeholder: 'e.g. 160',  type: 'number' },
    { name: 'shrinkage_pct',          label: 'Shrinkage (%) — non-productive time', placeholder: 'e.g. 30', type: 'number' },
    { name: 'target_response_time_min', label: 'Target response time (minutes)', placeholder: 'e.g. 60', type: 'number' },
  ],
  clientConfig: {
    type: 'custom',
    wordPools: {},
    customFn: CALC_OUTPUT_MAKE_TOKEN_JS + `/* FFK-SERVER-DERIVED:start (generated from the server code by scripts/customfn-port.ts -- do not edit by hand) */
try{let r=function(t){return Number.isNaN(t)?0:Math.max(0,t)},f=function(t,n){return t*n},d=function(t,n,e){return t*60*(1-n/100)*(e/100)},m=function(t,n){return n<=0?0:t/n},p=function(t,n){return Math.ceil(m(t,n))},h=function(t,n,e){return e<=0?1/0:t/(e*n)*100},y=function(t){return t<=s.excellent.threshold?"excellent":t<=s.good.threshold?"good":t<=s.warning.threshold?"warning":"critical"},a=function(t){return t.toFixed(1)+"%"},_=function(t){return Math.round(t).toLocaleString()+" min"},k=function(t,n,e){var i=O(t);return Array.isArray(i)?i.join(\`
\`):String(i)};var K=r,U=f,V=d,$=m,P=p,Q=h,R=y,X=a,Y=_,Z=k,o=tk,M='function tk(c,f,p){var q={};Object.keys(p||{}).forEach(function(k){q[k]=String(p[k])});var s=Object.keys(q).length?JSON.stringify(q):"";var j=s?"{"+s.slice(1,s.length-1).replace(/[{]/g,"\\\\\\\\u007b").replace(/[}]/g,"\\\\\\\\u007d")+"}":"";return "$"+c+j+"|"+String(f).replace(/\\\\|/g,"｜")+"|"}',o=new Function("return "+M)(),s={excellent:{threshold:85,label:"🟢 Excellent",message:"Healthy buffer — agents have ≥15% capacity for spikes + training."},good:{threshold:100,label:"🟡 Good",message:"Healthy utilization — buffer for after-call work, but no room for big spikes."},warning:{threshold:120,label:"🟠 Warning",message:"No buffer — burnout risk; expect attrition within 1-2 quarters."},critical:{threshold:null,label:"🔴 Critical",message:"Overworked — agents cannot complete work; attrition imminent."}},O=function(t){const n=r(Number(t.monthly_tickets)||0),e=r(Number(t.avg_handle_time_min)||0),i=r(Number(t.target_occupancy_pct)||0),I=r(Number(t.work_hours_per_month)||0),v=r(Number(t.shrinkage_pct)||0),z=r(Number(t.target_response_time_min)||0),u=f(n,e),c=d(I,v,i),l=p(u,c),g=h(u,c,l),E=y(g),W=s[E],b=Math.round(n*1.2),G=f(b,e),w=p(G,c),J=w-l,x=h(u,c,l+1),N=String(w),S=String(J),q=String(l+1),F=_(u),L=_(c),C=a(v),j=String(z);return["🩺 Capacity Health: "+W.label+" ("+l+" agents required · "+a(g)+" utilization)",o("calc_out.support_capacity_planning.row.snapshot","📊 Snapshot: "+F+"/mo handle time · "+L+"/agent productive · "+C+" shrinkage · target response "+j+"min",{total:F,productive:L,shrinkage:C,resp:j}),o("calc_out.support_capacity_planning.row.whatif_body","🔄 What-If: if volume grows 20% to "+b.toLocaleString()+" tickets/mo, required = "+N+" agents (+"+S+" hires) at same "+a(g)+" util",{vol:b.toLocaleString(),agents:N,delta:S,util:a(g)}),o("calc_out.support_capacity_planning.row.break_even_body","⚖️ Break-Even: to hit 🟢 Excellent (≤85% util), hire 1 more agent ("+q+" total) for "+x.toFixed(1)+"% util",{total:q,util:x.toFixed(1)}),o("calc_out.support_capacity_planning.row.milestone_body","🎯 Milestone: Capacity plan must refresh monthly; volume spikes >20% require temporary contractors"),o("calc_out.support_capacity_planning.row.tip","💡 Tip: 70% occupancy target accounts for after-call work; 85%+ means agents are drowning. Pair with [Cost-per-Ticket Calculator] (P12-1) to model full cost.")]};return[k(inputs,pick,fill)]}finally{}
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
    const vol = clampNonNegative(Number(inputs.monthly_tickets) || 0);
    const aht = clampNonNegative(Number(inputs.avg_handle_time_min) || 0);
    const occ = clampNonNegative(Number(inputs.target_occupancy_pct) || 0);
    const hr = clampNonNegative(Number(inputs.work_hours_per_month) || 0);
    const sh = clampNonNegative(Number(inputs.shrinkage_pct) || 0);
    const resp = clampNonNegative(Number(inputs.target_response_time_min) || 0);
    const total = totalHandleMin(vol, aht);
    const prod = productiveMinPerAgent(hr, sh, occ);
    const agents = requiredAgents(total, prod);
    const util = utilizationActual(total, prod, agents);
    const band = calcHealthBand(util);
    const bandInfo = HEALTH_BANDS[band];
    const ifVol = Math.round(vol * 1.2);
    const ifTotal = totalHandleMin(ifVol, aht);
    const ifAgents = requiredAgents(ifTotal, prod);
    const delta = ifAgents - agents;
    const bufferUtil = utilizationActual(total, prod, agents + 1);
    const ifAgentsLabel = String(ifAgents);
    const deltaLabel = String(delta);
    const totalAgentsLabel = String(agents + 1);
    const totalLabel = fmtMin(total);
    const prodLabel = fmtMin(prod);
    const shrinkageLabel = fmtPct(sh);
    const respLabel = String(resp);
    return [
      '🩺 Capacity Health: ' + bandInfo.label + ' (' + agents + ' agents required · ' + fmtPct(util) + ' utilization)',
      makeToken(
        'calc_out.support_capacity_planning.row.snapshot',
        '📊 Snapshot: ' + totalLabel + '/mo handle time · ' + prodLabel + '/agent productive · ' + shrinkageLabel + ' shrinkage · target response ' + respLabel + 'min',
        { total: totalLabel, productive: prodLabel, shrinkage: shrinkageLabel, resp: respLabel },
      ),
      makeToken(
        'calc_out.support_capacity_planning.row.whatif_body',
        '🔄 What-If: if volume grows 20% to ' + ifVol.toLocaleString() + ' tickets/mo, required = ' + ifAgentsLabel + ' agents (+' + deltaLabel + ' hires) at same ' + fmtPct(util) + ' util',
        { vol: ifVol.toLocaleString(), agents: ifAgentsLabel, delta: deltaLabel, util: fmtPct(util) },
      ),
      makeToken(
        'calc_out.support_capacity_planning.row.break_even_body',
        '⚖️ Break-Even: to hit 🟢 Excellent (≤85% util), hire 1 more agent (' + totalAgentsLabel + ' total) for ' + bufferUtil.toFixed(1) + '% util',
        { total: totalAgentsLabel, util: bufferUtil.toFixed(1) },
      ),
      makeToken(
        'calc_out.support_capacity_planning.row.milestone_body',
        '🎯 Milestone: Capacity plan must refresh monthly; volume spikes >20% require temporary contractors',
      ),
      makeToken(
        'calc_out.support_capacity_planning.row.tip',
        '💡 Tip: 70% occupancy target accounts for after-call work; 85%+ means agents are drowning. Pair with [Cost-per-Ticket Calculator] (P12-1) to model full cost.',
      ),
    ];
  },
  staticExamples: [
    '🩺 Capacity Health: 🟡 Good (20 agents required · 95.7% utilization)\n$calc_out.support_capacity_planning.row.snapshot{"total":"90,000 min","productive":"4,704 min","shrinkage":"30.0%","resp":"60"}|📊 Snapshot: 90,000 min/mo handle time · 4,704 min/agent productive · 30.0% shrinkage · target response 60min|\n$calc_out.support_capacity_planning.row.whatif_body{"vol":"6,000","agents":"23","delta":"3","util":"95.7%"}|🔄 What-If: if volume grows 20% to 6,000 tickets/mo, required = 23 agents (+3 hires) at same 95.7% util|\n$calc_out.support_capacity_planning.row.break_even_body{"total":"21","util":"91.1"}|⚖️ Break-Even: to hit 🟢 Excellent (≤85% util), hire 1 more agent (21 total) for 91.1% util|\n$calc_out.support_capacity_planning.row.milestone_body|🎯 Milestone: Capacity plan must refresh monthly; volume spikes >20% require temporary contractors|\n$calc_out.support_capacity_planning.row.tip|💡 Tip: 70% occupancy target accounts for after-call work; 85%+ means agents are drowning. Pair with [Cost-per-Ticket Calculator] (P12-1) to model full cost.|',
  ],
  faq: [
    { q: 'What is capacity planning?', a: 'It answers "how many agents do we need to handle X tickets per month at Y service level?" by combining handle time, shrinkage, and target occupancy into a single headcount number.' },
    { q: 'What is shrinkage?', a: 'Shrinkage is non-productive time — meetings, training, sick days, PTO, system issues. Typical support teams budget 25-35% shrinkage. Higher shrinkage means you need more agents to do the same work.' },
    { q: 'What is target occupancy?', a: 'Occupancy is the % of an agent\'s productive time spent on tickets (vs idle/waiting). 70-85% is the industry sweet spot — too low means overstaffing, too high means agents are drowning. ICMI standard is ~75%.' },
    { q: 'How does this pair with cost-per-ticket?', a: 'Capacity (P12-6) × Cost-per-ticket (P12-1) = monthly support cost. Use both together to model the financial impact of hiring decisions.' },
    { q: 'When should we refresh the capacity plan?', a: 'Monthly minimum — volume changes seasonally and with product launches. Spikes >20% should trigger temporary contractor hiring rather than permanent FTEs (hiring lag is 6-8 weeks).' },
    { q: 'What if utilization is above 120%?', a: 'That means you have less than half the buffer needed. Agents cannot complete work, burnout is high, attrition is imminent (typically 50%+ annual turnover). Hire 3-5 agents immediately and/or invest in deflection (P12-5).' },
    { q: "How many support agents do I need?", a: "Rule of thumb: 1 support agent per 800-1500 tickets/month (email), 1 per 2000+ (chat), 1 per 5000+ (self-service). For 10K MAU with 5% monthly ticket rate: 25-50 tickets/day = 1-2 agents. Add: 20% buffer for sick days, PTO, training. Plan ahead 3-6 months for hiring." },
    { q: "How do I scale support with growth?", a: "Support scales roughly with user base (linear). Plan headcount 6 months ahead. Stages: 1) Single agent (0-200 customers), 2) Team of 2-3 (200-1000), 3) Tiered support (1000-10000), 4) Specialized teams (10000+). Deflection (AI, KB) reduces scale pressure by 30-50%." },
    { q: "Should I hire agents or invest in AI deflection?", a: "Cost per agent: $50K-80K/year. Cost per AI deflected ticket: $0.50-2. Break-even: 100K-1M tickets/year. Below 100K tickets: hire agents. Above 1M: AI investment pays back. Hybrid: AI for tier 1, agents for tier 2+. Most teams are hybrid by 5K MAU." },
    { q: "What is the cost of understaffing support?", a: "Understaffing costs 5-10x more than fixing it: lost customers, bad reviews, lower CSAT, agent burnout. A 20% understaffing causes: 30-50% CSAT drop, 2-3x churn increase, 5x agent turnover. Hire proactively when SLA breaches happen, not after customers complain." },
    { q: "How do I handle seasonal support spikes?", a: "Common spikes: product launches, Black Friday, year-end. Tactics: 1) Temporary contractor hires, 2) Cross-train other teams (CSMs, sales engineers), 3) Deflection investment (better KB, chatbots), 4) Pre-spike communication (FAQ, status page). Plan 4-6 weeks ahead. Test runbook before launch." },
    { q: "What is the right support team structure?", a: "Tier 1: front-line, 60-70% of tickets. Tier 2: technical specialist, 20-30%. Tier 3: engineering, 5-10%. For <1000 customers: generalists. For 1000+: specialists. Add: team lead, quality analyst, knowledge manager. Ratio: 1 lead per 5-8 agents." },
    { q: "How do I measure support productivity?", a: "Track: tickets resolved per agent per day, FRT, resolution time, CSAT, deflection rate. Healthy benchmarks: 25-40 tickets/agent/day (email), 50-80 (chat). For leaders: 1:1s, quality reviews, training time. Quality matters more than quantity. Avoid: pure ticket count metrics that incentivize rushing." },
    { q: "Should I have a 24/7 team or follow-the-sun?", a: "Follow-the-sun is cheaper than 24/7 in one location. With 3 regions (US, EU, APAC), you get 24-hour coverage with 8-hour shifts. Cost: 30-50% more than single-region. Best for: 1000+ customers, global users. For <500 customers: business hours + AI chatbot covers most cases." },
  ],
  howToUse: [
    'Enter expected monthly tickets — forecast from last quarter + growth assumption.',
    'Enter average handle time (minutes) — pull from your helpdesk AHT reporting.',
    'Enter target occupancy — typical 70-85%; higher = more efficient but more burnout risk.',
    'Enter work hours per agent — 160 = 40hr/wk × 4wk (US standard).',
    'Enter shrinkage % — typical 25-35% (meetings + training + PTO + sick).',
    'Read the required agents + utilization band; check What-If for +20% volume scenario.',
  ],
  sources: [
    'https://www.tsia.com/blog/workforce-optimization',
    'https://www.icmi.com/research/contact-center-performance',
    'https://www.zendesk.com/customer-experience-trends/',
    'https://www.sqmgroup.com/resources/research/contact-center-benchmarks',
  ],
  engineKey: true,
};
registerEngine(engine);