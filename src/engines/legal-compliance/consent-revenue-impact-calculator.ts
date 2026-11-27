// P14-3 Cookie Consent Revenue Impact
// 6-section v3 Business template (Health · Snapshot · What-If · Break-Even · Milestone · Tip)
//
// Mid-market B2B SaaS DPO/Privacy Officer persona (€10M-€50M ARR).
// Regulatory anchors: GDPR ePrivacy Art. 5(3) + Recital 32 (cookie consent);
// IAB TCF v2.2 framework; OneTrust CMP impact benchmarks 2024.
// INVERSE on consent_gap_pp: larger gap = worse revenue exposure. Bands: <5pp / 5-15pp / 15-30pp / ≥30pp.
// Critical threshold 30pp (industry rule of thumb: >30pp gap = severe UX failure, most CMP vendors ship
// pre-built consent UX that closes 10-25pp within 4-6 weeks).
//
// SPEC GAP NOTE: Spec §3.3 lists 4 inputs (monthly_visitors, current_consent_rate_pct,
// target_consent_rate_pct, conversion_rate_pct) but revenue math requires an AOV/ARPU anchor.
// Per plan decision: AOV=€80 hardcoded in BOTH generate() and customFn (mid-market B2B SaaS
// ARPU benchmark). FAQ explains; user can rescale in mind. NOT adding a 5th input.
import type { ToolEngine } from '../../core/engines/types';
import { registerEngine } from '../../core/engines/registry';
import { clampNonNegative } from '../../core/engines/helpers';
// P168 B3-15：结果输出 token 化 —— 服务端 makeToken / 客户端 customFn 前置**同一份**实现
//   （CALC_OUTPUT_MAKE_TOKEN_JS）⇒ 两端逐字节相同，不可能漂。
//   ⚠️ 兜底与 params **同源**（同一个局部变量）⇒ 英文页逐字不变（G9）、模板不冻结数值（G8）。
import { makeToken, CALC_OUTPUT_MAKE_TOKEN_JS } from '../../lib/calc-output-i18n';

const AOV_EUR = 80; // hardcoded per spec — mid-market B2B SaaS ARPU anchor (€80/customer)

export const HEALTH_BANDS = {
  excellent: { threshold: 5,        label: 'Excellent', message: 'Consent near target — minimal revenue leakage.' },
  good:      { threshold: 15,       label: 'Good',      message: 'Manageable consent gap.' },
  warning:   { threshold: 30,       label: 'Warning',   message: 'Significant revenue exposure.' },
  critical:  { threshold: Infinity, label: 'Critical',  message: 'Severe UX failure — most visitors bounce at consent wall.' },
};

export function consentGap(current: number, target: number): number {
  // clamp current/target defensively to [0, 100]
  const c = Math.min(100, Math.max(0, current));
  const t = Math.min(100, Math.max(0, target));
  return Math.max(0, t - c);
}

export function monthlyRecoverableVisitors(visitors: number, gap: number): number {
  return visitors * (gap / 100);
}

export function monthlyRecoveredRevenue(recoverableVisitors: number, conv: number, aov: number): number {
  return recoverableVisitors * (conv / 100) * aov;
}

export function annualRecoveredRevenue(monthly: number): number {
  return monthly * 12;
}

export function calcHealthBand(gap: number): keyof typeof HEALTH_BANDS {
  // INVERSE on gap_pp — smaller gap = better. Larger gap = worse.
  if (gap < HEALTH_BANDS.excellent.threshold) return 'excellent';
  if (gap < HEALTH_BANDS.good.threshold) return 'good';
  if (gap < HEALTH_BANDS.warning.threshold) return 'warning';
  return 'critical';
}

function fmtMoney(x: number): string { return '€' + Math.round(x).toLocaleString(); }
function fmtNum(x: number, decimals: number): string { return x.toFixed(decimals); }
function fmtPp(x: number): string { return x.toFixed(1) + 'pp'; }

const engine: ToolEngine = {
  slug: 'solopreneur-consent-revenue-impact-calculator',
  title: 'Cookie Consent Revenue Impact',
  description:
    'Quantify monthly + annual revenue recoverable by closing the cookie consent gap. Assumes €80 AOV (mid-market B2B SaaS ARPU benchmark) — adjust mentally for your segment. INVERSE health bands — smaller gap = better: 🟢 <5pp · 🟡 5-15pp · 🟠 15-30pp · 🔴 ≥30pp. For mid-market B2B SaaS (€10M-€50M ARR) DPOs, Privacy Officers, and Growth leads.',
  inputs: [
    { name: 'monthly_visitors',          label: 'Monthly visitors',             placeholder: 'e.g. 200000', type: 'number' },
    { name: 'current_consent_rate_pct',  label: 'Current consent rate (%)',     placeholder: 'e.g. 55',     type: 'number' },
    { name: 'target_consent_rate_pct',   label: 'Target consent rate (%)',      placeholder: 'e.g. 75',     type: 'number' },
    { name: 'conversion_rate_pct',       label: 'Conversion rate (%)',          placeholder: 'e.g. 2',      type: 'number' },
  ],
  clientConfig: {
    type: 'custom',
    wordPools: {},
    customFn: CALC_OUTPUT_MAKE_TOKEN_JS + `/* FFK-SERVER-DERIVED:start (generated from the server code by scripts/customfn-port.ts -- do not edit by hand) */
try{let i=function(t){return Number.isNaN(t)?0:Math.max(0,t)},b=function(t,n){const r=Math.min(100,Math.max(0,t)),e=Math.min(100,Math.max(0,n));return Math.max(0,e-r)},g=function(t,n){return t*(n/100)},h=function(t,n,r){return t*(n/100)*r},d=function(t){return t*12},m=function(t){return t<s.excellent.threshold?"excellent":t<s.good.threshold?"good":t<s.warning.threshold?"warning":"critical"},c=function(t){return"€"+Math.round(t).toLocaleString()},_=function(t,n){return t.toFixed(n)},a=function(t){return t.toFixed(1)+"pp"},y=function(t,n,r){var e=$(t);return Array.isArray(e)?e.join(\`
\`):String(e)};var tt=i,nt=b,et=g,at=h,rt=d,ot=m,ct=c,lt=_,st=a,it=y,o=tk,U='function tk(c,f,p){var q={};Object.keys(p||{}).forEach(function(k){q[k]=String(p[k])});var s=Object.keys(q).length?JSON.stringify(q):"";var j=s?"{"+s.slice(1,s.length-1).replace(/[{]/g,"\\\\\\\\u007b").replace(/[}]/g,"\\\\\\\\u007d")+"}":"";return "$"+c+j+"|"+String(f).replace(/\\\\|/g,"｜")+"|"}',o=new Function("return "+U)(),p=80,s={excellent:{threshold:5,label:"Excellent",message:"Consent near target — minimal revenue leakage."},good:{threshold:15,label:"Good",message:"Manageable consent gap."},warning:{threshold:30,label:"Warning",message:"Significant revenue exposure."},critical:{threshold:null,label:"Critical",message:"Severe UX failure — most visitors bounce at consent wall."}},$=function(t){const n=i(Number(t.monthly_visitors)||0),r=i(Number(t.current_consent_rate_pct)||0),e=i(Number(t.target_consent_rate_pct)||0),f=i(Number(t.conversion_rate_pct)||0),u=b(r,e),z=g(n,u),v=h(z,f,p),M=d(v),B=m(u),Q=s[B],L=70,l=b(L,e),Y=g(n,l),Z=h(Y,f,p),T=d(Z),V=m(l),A=l<5?"🟢":l<15?"🟡":l<30?"🟠":"🔴",w=Math.max(0,Math.min(100,e-4.9)),D=Math.max(0,w-r),C=Math.max(0,Math.min(100,r+4.9)),H=Math.max(0,e-C),x=n.toLocaleString(),P=a(r),F=a(e),j=a(u),k=_(f,2),S=String(p),q=c(v),N=c(M),I=String(L),O=a(l),R=A,G=s[V].label,E=c(T),W=a(w),X=a(D),J=a(C),K=a(H);return["🩺 Consent Revenue: "+Q.label+" (gap "+a(u)+" · recoverable "+c(v)+"/mo · "+c(M)+"/yr)",o("calc_out.consent_revenue_impact.row.snapshot","📊 Snapshot: "+x+" visitors/mo · consent "+P+" → target "+F+" (gap "+j+") · conv "+k+"% × €"+S+" AOV · monthly recoverable "+q+" · annual "+N,{visitors:x,current:P,target:F,gap:j,conversion:k,aov:S,monthly:q,annual:N}),o("calc_out.consent_revenue_impact.row.whatif_body","🔄 What-If: if consent climbs to "+I+"% (gap="+O+", "+R+" "+G+"), recoverable drops to "+E+"/yr. Premium CMP vendors typically lift consent 10-15pp within 4-6 weeks.",{pct:I,gap:O,emoji:R,band:G,annual:E}),o("calc_out.consent_revenue_impact.row.break_even_body","⚖️ Break-Even: to hit 🟢 Excellent (<5pp), need consent ≥"+W+" (lift +"+X+") OR reduce target to ≤"+J+" (drop "+K+")",{need:W,lift:X,target:J,drop:K}),o("calc_out.consent_revenue_impact.row.milestone_body","🎯 Milestone: re-baseline quarterly + after any CMP rollout / consent UX change. IAB TCF v2.2 audits can drop consent rate by 5-10pp if vendor compliance slips."),o("calc_out.consent_revenue_impact.row.tip","💡 Tip: pair with [CMP ROI] (L-6) — premium CMP lifts consent 10-15pp. Also pair with our [Funnel Step Calculator] (P-1) — consent wall is the top step-leak for EU traffic.")]};return[y(inputs,pick,fill)]}finally{}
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
    const visitors = clampNonNegative(Number(inputs.monthly_visitors) || 0);
    const current = clampNonNegative(Number(inputs.current_consent_rate_pct) || 0);
    const target = clampNonNegative(Number(inputs.target_consent_rate_pct) || 0);
    const conv = clampNonNegative(Number(inputs.conversion_rate_pct) || 0);
    const gap = consentGap(current, target);
    const recoverable = monthlyRecoverableVisitors(visitors, gap);
    const monthly = monthlyRecoveredRevenue(recoverable, conv, AOV_EUR);
    const annual = annualRecoveredRevenue(monthly);
    const band = calcHealthBand(gap);
    const bandInfo = HEALTH_BANDS[band];
    const altConsent = 70;
    const altGap = consentGap(altConsent, target);
    const altRecoverable = monthlyRecoverableVisitors(visitors, altGap);
    const altMonthly = monthlyRecoveredRevenue(altRecoverable, conv, AOV_EUR);
    const altAnnual = annualRecoveredRevenue(altMonthly);
    const altBand = calcHealthBand(altGap);
    const altEmoji = altGap < 5 ? '🟢' : altGap < 15 ? '🟡' : altGap < 30 ? '🟠' : '🔴';
    // Break-Even targets for 🟢 Excellent (gap <5pp, strict less-than):
    //   Path A: lift current consent to (target - 4.9)%
    //   Path B: reduce target consent to (current + 4.9)%  (capped 0-100)
    // The -4.9 epsilon keeps the displayed value aligned with user intuition (70 vs 60)
    // while mathematically yielding gap=4.9, which IS 'excellent' under strict-<.
    const needCurrentPct = Math.max(0, Math.min(100, target - 4.9));
    const needCurrentLift = Math.max(0, needCurrentPct - current);
    const needTargetPct = Math.max(0, Math.min(100, current + 4.9));
    const needTargetReduction = Math.max(0, target - needTargetPct);
    // P168 B3-15：Snapshot / Tip 两行令牌化 —— 兜底与 params 取**同一个局部变量**
    //   ⇒ 英文页逐字不变；locale 模板把该变量换成 {param} ⇒ 模板不冻结运行时数值。
    //   ⚠️ 命名空间必须精确等于 toolAlias(slug) = 'consent_revenue_impact'（见 B3_15_BATCH）。
    const visitorsLabel = visitors.toLocaleString();
    const currentLabel = fmtPp(current);
    const targetLabel = fmtPp(target);
    const gapLabel = fmtPp(gap);
    const convLabel = fmtNum(conv, 2);
    const aovLabel = String(AOV_EUR);
    const monthlyLabel = fmtMoney(monthly);
    const annualLabel = fmtMoney(annual);
    // P168 B3-18：What-If / Break-Even / Milestone 三行整行令牌化 —— zh 页上这三段是英文整句。
    //   ⚠️ 兜底 = 改写前原文**逐字** ⇒ 英文页逐字不变（G9）；params 与兜底同源 ⇒ 模板不冻结运行时数值。
    //   ⚠️ 命名空间必须精确等于 toolAlias(slug) = 'consent_revenue_impact'。
    const altConsentLabel = String(altConsent);
    const altGapLabel = fmtPp(altGap);
    const altEmojiLabel = altEmoji;
    const altBandLabel = HEALTH_BANDS[altBand].label;
    const altAnnualLabel = fmtMoney(altAnnual);
    const needCurrentPctLabel = fmtPp(needCurrentPct);
    const needCurrentLiftLabel = fmtPp(needCurrentLift);
    const needTargetPctLabel = fmtPp(needTargetPct);
    const needTargetReductionLabel = fmtPp(needTargetReduction);
    return [
      '🩺 Consent Revenue: ' + bandInfo.label + ' (gap ' + fmtPp(gap) + ' · recoverable ' + fmtMoney(monthly) + '/mo · ' + fmtMoney(annual) + '/yr)',
      makeToken(
        'calc_out.consent_revenue_impact.row.snapshot',
        '📊 Snapshot: ' + visitorsLabel + ' visitors/mo · consent ' + currentLabel + ' → target ' + targetLabel + ' (gap ' + gapLabel + ') · conv ' + convLabel + '% × €' + aovLabel + ' AOV · monthly recoverable ' + monthlyLabel + ' · annual ' + annualLabel,
        { visitors: visitorsLabel, current: currentLabel, target: targetLabel, gap: gapLabel, conversion: convLabel, aov: aovLabel, monthly: monthlyLabel, annual: annualLabel },
      ),
      makeToken(
        'calc_out.consent_revenue_impact.row.whatif_body',
        '🔄 What-If: if consent climbs to ' + altConsentLabel + '% (gap=' + altGapLabel + ', ' + altEmojiLabel + ' ' + altBandLabel + '), recoverable drops to ' + altAnnualLabel + '/yr. Premium CMP vendors typically lift consent 10-15pp within 4-6 weeks.',
        { pct: altConsentLabel, gap: altGapLabel, emoji: altEmojiLabel, band: altBandLabel, annual: altAnnualLabel },
      ),
      makeToken(
        'calc_out.consent_revenue_impact.row.break_even_body',
        '⚖️ Break-Even: to hit 🟢 Excellent (<5pp), need consent ≥' + needCurrentPctLabel + ' (lift +' + needCurrentLiftLabel + ') OR reduce target to ≤' + needTargetPctLabel + ' (drop ' + needTargetReductionLabel + ')',
        { need: needCurrentPctLabel, lift: needCurrentLiftLabel, target: needTargetPctLabel, drop: needTargetReductionLabel },
      ),
      makeToken(
        'calc_out.consent_revenue_impact.row.milestone_body',
        '🎯 Milestone: re-baseline quarterly + after any CMP rollout / consent UX change. IAB TCF v2.2 audits can drop consent rate by 5-10pp if vendor compliance slips.',
      ),
      makeToken(
        'calc_out.consent_revenue_impact.row.tip',
        '💡 Tip: pair with [CMP ROI] (L-6) — premium CMP lifts consent 10-15pp. Also pair with our [Funnel Step Calculator] (P-1) — consent wall is the top step-leak for EU traffic.',
      ),
    ];
  },
  staticExamples: [
    '🩺 Consent Revenue: Warning (gap 20.0pp · recoverable €64,000/mo · €768,000/yr)\n$calc_out.consent_revenue_impact.row.snapshot{"visitors":"200,000","current":"55.0pp","target":"75.0pp","gap":"20.0pp","conversion":"2.00","aov":"80","monthly":"€64,000","annual":"€768,000"}|📊 Snapshot: 200,000 visitors/mo · consent 55.0pp → target 75.0pp (gap 20.0pp) · conv 2.00% × €80 AOV · monthly recoverable €64,000 · annual €768,000|\n$calc_out.consent_revenue_impact.row.whatif_body{"pct":"70","gap":"5.0pp","emoji":"🟡","band":"Good","annual":"€192,000"}|🔄 What-If: if consent climbs to 70% (gap=5.0pp, 🟡 Good), recoverable drops to €192,000/yr. Premium CMP vendors typically lift consent 10-15pp within 4-6 weeks.|\n$calc_out.consent_revenue_impact.row.break_even_body{"need":"70.1pp","lift":"15.1pp","target":"59.9pp","drop":"15.1pp"}|⚖️ Break-Even: to hit 🟢 Excellent (<5pp), need consent ≥70.1pp (lift +15.1pp) OR reduce target to ≤59.9pp (drop 15.1pp)|\n$calc_out.consent_revenue_impact.row.milestone_body|🎯 Milestone: re-baseline quarterly + after any CMP rollout / consent UX change. IAB TCF v2.2 audits can drop consent rate by 5-10pp if vendor compliance slips.|\n$calc_out.consent_revenue_impact.row.tip|💡 Tip: pair with [CMP ROI] (L-6) — premium CMP lifts consent 10-15pp. Also pair with our [Funnel Step Calculator] (P-1) — consent wall is the top step-leak for EU traffic.|',
  ],
  faq: [
    { q: 'What is cookie consent revenue impact?', a: 'Cookie consent revenue impact measures the monthly/annual revenue you lose because visitors reject analytics + marketing cookies. EU/EEA traffic under GDPR ePrivacy Recital 32 must give explicit consent before non-essential cookies fire — visitors who decline convert at ~40-60% lower rates (per OneTrust 2024 benchmark).' },
    { q: 'Why is AOV (€80) hardcoded instead of being an input?', a: 'Spec §3.3 lists only 4 inputs (visitors + 3 rates) but the math requires an AOV anchor to compute recovered revenue. Per plan decision, we hardcode €80 (mid-market B2B SaaS ARPU benchmark) and document the assumption here. Recovered revenue scales linearly with AOV — if your ARPU is €200, multiply the result by 2.5×. Adjust mentally or rescale your input visitors (200K visitors × €200 ÷ €80 = 500K effective visitors).' },
    { q: 'How do I estimate "current consent rate"?', a: 'Pull from your CMP analytics dashboard (OneTrust, Cookiebot, Usercentrics, Iubenda) — typically 40-70% for EU traffic. Measure as % of visitors who click "Accept All" on the consent banner (NOT banner views — only meaningful interactions count under IAB TCF v2.2).' },
    { q: 'What is a realistic target consent rate?', a: 'GDPR-compliant UX benchmarks: 55-70% "Accept All" rates are typical for premium CMPs (OneTrust 2024). Below 50% = severe UX failure (consent wall too aggressive). Above 75% = dark-pattern territory (CNIL + ICO have issued fines for "consent by design" patterns). Target 70% as the upper bound.' },
    { q: 'How does this pair with L-6 CMP ROI?', a: 'L-6 CMP ROI measures the payback period of investing in a premium Consent Management Platform. CMPs typically lift consent rate by 10-15pp (per OneTrust 2024). L-3 quantifies the recoverable revenue that uplift unlocks — multiply L-3\'s monthly recovered revenue by your CMP cost to compute payback.' },
    { q: 'What is the difference between L-1 GDPR Fine and L-3 Consent Revenue?', a: 'L-1 measures regulatory fine exposure (worst-case: data breach + Art. 83 fine). L-3 measures revenue leakage from cookie consent friction (everyday operational loss). L-1 is a tail-risk metric; L-3 is a run-rate metric. Both matter for the mid-market DPO budget.' },
    { q: "How much revenue do I lose with consent management?", a: "EU opt-in reduces tracking by 30-50%. Ad revenue impact: 5-15% of total. Personalization impact: 20-40% lower. Analytics impact: 30-50% of data. Mitigations: 1) First-party data strategy, 2) Contextual advertising, 3) Server-side tracking, 4) Better opt-in UX. Most companies: 5-10% revenue impact in regulated markets, 0% in others." },
    { q: "How do I maintain ad revenue with consent management?", a: "Tactics include 1) Better opt-in UX (clear value prop, \"I accept all\"), 2) First-party data (email, accounts), 3) Server-side conversion tracking, 4) Contextual ads (no user data needed), 5) CMP optimization (timing, design, copy), 6) Privacy-safe ad networks (Google Topics, FLEDGE). Most teams 5-10% revenue loss vs. 30-50% without optimization." },
    { q: "What is first-party data strategy?", a: "First-party data = data collected directly from user (email, behavior, preferences). Examples: newsletter signup, account creation, surveys, support interactions. Benefits: 1) Compliance-friendly, 2) Higher quality, 3) Lower cost than ads, 4) Better attribution. Tactics: gated content, preference centers, loyalty programs. Most companies: 30-50% of marketing data from first-party within 2 years." },
    { q: "How does server-side tracking help with consent?", a: "Server-side: tracking happens on your server, not browser. Benefits: 1) Bypasses browser cookie restrictions (ITP, Safari), 2) Better data accuracy, 3) Faster load times, 4) More control. Implementation: 1-2 weeks for Google Analytics, 1-2 months for full server-side. Cost: 2-5x of client-side. Most teams: 20-40% data recovery vs. client-only." },
    { q: "What is contextual advertising?", a: "Contextual ads: ads based on page content, not user data. Privacy-friendly by design. Examples: Google Display & Video 360 contextual, Taboola, Outbrain. CPMs: 30-50% lower than behavioral. Performance: 50-70% of behavioral for awareness, 30-50% for conversion. Most teams: 10-30% of total ad spend on contextual. Improves with first-party data." },
    { q: "How does consent affect email marketing?", a: "Email: requires explicit opt-in (GDPR, CAN-SPAM). Impact: list growth 30-50% slower without incentives. Mitigations: 1) Lead magnets, 2) Preference center, 3) Clear value prop, 4) Double opt-in (better quality). Email revenue: typically 2-3x ads. Compensate for slow list growth. Most teams: 30-50% list growth with opt-in vs. 100% without." },
    { q: "What is the role of preference centers?", a: "Preference center: lets users choose what they receive. Benefits: 1) Better consent (more granular), 2) Higher engagement (subscribers choose interests), 3) Lower unsubscribe (control = trust), 4) Compliance. Example: choose topics, frequency, channels. Conversion: 20-50% better than binary opt-in. Most teams: 2-4 week project, 30% engagement lift." },
    { q: "How long does it take to recover from consent revenue loss?", a: "Most teams 6-12 months to reach pre-consent revenue. Tactics include 1) First-party data (12-18 months), 2) Server-side tracking (1-2 months), 3) Better opt-in UX (immediate), 4) Contextual ads (1-3 months), 5) Email optimization (3-6 months). Plan: 30-50% loss first 3 months, 10-20% by month 12, 0% by month 18. Communicate with stakeholders." },
  ],
  howToUse: [
    'Enter monthly EU/EEA visitors — pull from Google Analytics segment filtered by EU geo.',
    'Enter current consent rate — pull from your CMP analytics dashboard (% clicking "Accept All").',
    'Enter target consent rate — benchmark against premium CMP deployments (55-70% realistic).',
    'Enter conversion rate — site-wide or EU-segmented, whichever you measure consent against.',
    'Read the band — 🟢 Excellent <5pp · 🟡 Good 5-15pp · 🟠 Warning 15-30pp · 🔴 Critical ≥30pp.',
    'Pair with L-6 (CMP ROI) to project payback from a consent-UX upgrade.',
  ],
  sources: [
    'https://gdpr-info.eu/recitals/no-32/',
    'https://iabeurope.eu/tcf-for-vendors/',
    'https://www.onetrust.com/blog/consent-rate-benchmarks/',
    'https://ico.org.uk/for-organisations/guide-to-data-protection/guide-to-the-general-data-protection-regulation-gdpr/cookies-and-similar-technologies/',
  ],
  engineKey: true,
};
registerEngine(engine);
