// P14-5 Data Breach Notification Cost
// 6-section v3 Business template (Health · Snapshot · What-If · Break-Even · Milestone · Tip)
//
// Mid-market B2B SaaS DPO/Privacy Officer persona (€10M-€50M ARR).
// Regulatory anchors: GDPR Art. 33 (notify supervisory authority within 72h) +
// GDPR Art. 34 (notify data subjects without undue delay if high risk);
// ICO breach reporting guide 2024; ENISA Threat Landscape 2024.
// HIGHER on annual_breach_cost: more cost = worse privacy incident exposure. Bands: <€50K / €50-250K / €250K-1M / >=€1M.
// Critical threshold €1M (EU mid-market breach benchmarks).
//
// Lesson 1: file path uses .ts suffix (codegen-examples.mjs joins via path.join + file)
// Lesson 2: customFn uses return run(inputs, pick, fill); wrapper for runtime safety
// Lesson 3: Break-Even uses targetAnnual = threshold - 1 for strict-< boundary correctness
// Lesson 4: What-If uses altAnnual < annual guard for "drops to" vs "stays at"
// Lesson 5: Health line uses Math.round (integer inputs/band thresholds so no boundary contradiction)
// Lesson 6: Leading € format consistently in both generate() and customFn
import type { ToolEngine } from '../../core/engines/types';
import { registerEngine } from '../../core/engines/registry';
import { clampNonNegative } from '../../core/engines/helpers';
// P168 B3-15：结果输出 token 化 —— 服务端 makeToken / 客户端 customFn 前置**同一份**实现
//   （CALC_OUTPUT_MAKE_TOKEN_JS）⇒ 两端逐字节相同，不可能漂。
//   ⚠️ 兜底与 params **同源**（同一个局部变量）⇒ 英文页逐字不变（G9）、模板不冻结数值（G8）。
import { makeToken, CALC_OUTPUT_MAKE_TOKEN_JS } from '../../lib/calc-output-i18n';

export const HEALTH_BANDS = {
  excellent: { threshold: 50_000,    label: 'Excellent', message: 'No breaches or small-scale.' },
  good:      { threshold: 250_000,   label: 'Good',      message: 'Manageable breach exposure.' },
  warning:   { threshold: 1_000_000, label: 'Warning',   message: 'Significant exposure.' },
  critical:  { threshold: Infinity,  label: 'Critical',  message: 'Severe exposure.' },
};

export function notificationCost(subjects: number, costPerSubject: number): number {
  return subjects * costPerSubject;
}

export function costPerBreach(notifCost: number, remediation: number): number {
  return notifCost + remediation;
}

export function annualBreachCost(breaches: number, costPer: number): number {
  return breaches * costPer;
}

export function calcHealthBand(cost: number): keyof typeof HEALTH_BANDS {
  if (cost < HEALTH_BANDS.excellent.threshold) return 'excellent';
  if (cost < HEALTH_BANDS.good.threshold) return 'good';
  if (cost < HEALTH_BANDS.warning.threshold) return 'warning';
  return 'critical';
}

function fmtMoney(x: number): string { return '€' + Math.round(x).toLocaleString(); }
function fmtNum(x: number, decimals: number): string { return x.toFixed(decimals); }

const engine: ToolEngine = {
  slug: 'solopreneur-breach-notification-cost-calculator',
  title: 'Data Breach Notification Cost',
  description:
    'Quantify annual data breach notification cost from breach frequency, data subjects per breach, notification cost per subject, and remediation cost per breach. HIGHER health bands — more cost = worse privacy incident exposure: 🟢 <€50K/yr · 🟡 €50-250K · 🟠 €250K-1M · 🔴 ≥€1M. For mid-market B2B SaaS (€10M-€50M ARR) DPOs, Privacy Officers, and CISOs.',
  inputs: [
    { name: 'breaches_per_year',             label: 'Breaches per year',                  placeholder: 'e.g. 1',     type: 'number' },
    { name: 'data_subjects_per_breach',      label: 'Data subjects per breach',           placeholder: 'e.g. 50000', type: 'number' },
    { name: 'notification_cost_per_subject', label: 'Notification cost per subject (€/subject)', placeholder: 'e.g. 5', type: 'number' },
    { name: 'remediation_cost_per_breach',   label: 'Remediation cost per breach (€)', placeholder: 'e.g. 80000', type: 'number' },
  ],
  clientConfig: {
    type: 'custom',
    wordPools: {},
    customFn: CALC_OUTPUT_MAKE_TOKEN_JS + `/* FFK-SERVER-DERIVED:start (generated from the server code by scripts/customfn-port.ts -- do not edit by hand) */
try{let b=function(e){return Number.isNaN(e)?0:Math.max(0,e)},w=function(e,t){return e*t},x=function(e,t){return e+t},p=function(e,t){return e*t},g=function(e){return e<c.excellent.threshold?"excellent":e<c.good.threshold?"good":e<c.warning.threshold?"warning":"critical"},n=function(e){return"€"+Math.round(e).toLocaleString()},o=function(e,t){return e.toFixed(t)},L=function(e,t,i){var s=V(e);return Array.isArray(s)?s.join(\`
\`):String(s)};var ee=b,te=w,ae=x,ne=p,re=g,ce=n,oe=o,se=L,a=tk,U='function tk(c,f,p){var q={};Object.keys(p||{}).forEach(function(k){q[k]=String(p[k])});var s=Object.keys(q).length?JSON.stringify(q):"";var j=s?"{"+s.slice(1,s.length-1).replace(/[{]/g,"\\\\\\\\u007b").replace(/[}]/g,"\\\\\\\\u007d")+"}":"";return "$"+c+j+"|"+String(f).replace(/\\\\|/g,"｜")+"|"}',a=new Function("return "+U)(),c={excellent:{threshold:5e4,label:"Excellent",message:"No breaches or small-scale."},good:{threshold:25e4,label:"Good",message:"Manageable breach exposure."},warning:{threshold:1e6,label:"Warning",message:"Significant exposure."},critical:{threshold:null,label:"Critical",message:"Severe exposure."}},V=function(e){const t=b(Number(e.breaches_per_year)||0),i=b(Number(e.data_subjects_per_breach)||0),s=b(Number(e.notification_cost_per_subject)||0),h=b(Number(e.remediation_cost_per_breach)||0),m=w(i,s),l=x(m,h),r=p(t,l),X=g(r),Y=c[X],Z=r<5e4?"🟢":r<25e4?"🟡":r<1e6?"🟠":"🔴",k=.3,u=p(k,l),D=g(u),A=u<5e4?"🟢":u<25e4?"🟡":u<1e6?"🟠":"🔴",j=c.excellent.threshold-1,v=l>0?j/l:t,M=t>0?Math.min(100,Math.max(0,(t-v)/t*100)):0,R=h<j,T=R?(j-h)/Math.max(s,1e-4):0,S=Math.max(0,T),q=i>0?Math.min(100,Math.max(0,(i-S)/i*100)):100,_=o(v,2),f=o(M,1),y=o(1/Math.max(v,1e-4),1),B=h.toLocaleString(),C=o(S,0),E=o(q,1);let d;r<c.excellent.threshold?d=a("calc_out.breach_notification_cost.row.break_even_body_already_below","⚖️ Break-Even: easiest path to 🟢 Excellent (<€50K): already below €50K — no reduction needed"):R?M<=q?d=a("calc_out.breach_notification_cost.row.break_even_body_reduce_frequency","⚖️ Break-Even: easiest path to 🟢 Excellent (<€50K): reduce breach frequency to ≤"+_+"/yr ("+f+"% fewer — ~1 breach every "+y+" years).",{target_breaches:_,pct:f,years:y}):d=a("calc_out.breach_notification_cost.row.break_even_body_reduce_subjects","⚖️ Break-Even: easiest path to 🟢 Excellent (<€50K): reduce subjects at risk to ≤"+C+"/breach ("+E+"% fewer) via data minimization. Remediation floor must drop below €50K to leave headroom.",{subjects:C,pct:E}):d=a("calc_out.breach_notification_cost.row.break_even_body_reduce_frequency_blocked","⚖️ Break-Even: easiest path to 🟢 Excellent (<€50K): reduce breach frequency to ≤"+_+"/yr ("+f+"% fewer — ~1 breach every "+y+" years). Subject reduction alone cannot reach Excellent because remediation (€"+B+") alone exceeds the threshold.",{target_breaches:_,pct:f,years:y,remediation:B});const H=u<r?"drops to":"stays at",F=t.toLocaleString(),K=i.toLocaleString(),P=o(s,2),N=n(m),O=n(h),G=n(l),I=n(r),W=String(k),z=H,J=n(u),$=A,Q=c[D].label;return["🩺 Breach Notification Cost: "+Z+" "+Y.label+" (annual cost "+n(r)+" · "+n(l)+"/breach · "+n(m)+" notification)",a("calc_out.breach_notification_cost.row.snapshot","📊 Snapshot: "+F+" breach/yr × "+K+" subjects × "+P+" €/subject = "+N+" notification · + "+O+" remediation = "+G+"/breach · annual "+I,{breaches:F,subjects:K,cost_per_subject:P,notification_cost:N,remediation:O,per_breach:G,annual:I}),a("calc_out.breach_notification_cost.row.whatif_body","🔄 What-If: if breaches drop to "+W+"/yr (3 in 10 years), annual cost "+z+" "+J+" ("+$+" "+Q+").",{breaches:W,verb:z,annual:J,emoji:$,band:Q}),d,a("calc_out.breach_notification_cost.row.milestone_body","🎯 Milestone: re-baseline annually + after any incident. ICO publishes quarterly enforcement summaries (https://ico.org.uk/action-weve-taken/enforcement/). GDPR Art. 33: notify supervisory authority within 72h; Art. 34: notify data subjects without undue delay if high risk."),a("calc_out.breach_notification_cost.row.tip","💡 Tip: pair with [GDPR Fine Calculator] (L-1) — a single breach fills the violations budget. Also pair with our [NRR Calculator] (R-1) — breach exposure compounds with customer churn.")]};return[L(inputs,pick,fill)]}finally{}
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
    const breaches = clampNonNegative(Number(inputs.breaches_per_year) || 0);
    const subjects = clampNonNegative(Number(inputs.data_subjects_per_breach) || 0);
    const cps = clampNonNegative(Number(inputs.notification_cost_per_subject) || 0);
    const remediation = clampNonNegative(Number(inputs.remediation_cost_per_breach) || 0);
    const notifCost = notificationCost(subjects, cps);
    const perBreach = costPerBreach(notifCost, remediation);
    const annual = annualBreachCost(breaches, perBreach);
    const band = calcHealthBand(annual);
    const bandInfo = HEALTH_BANDS[band];
    const emoji = annual < 50_000 ? '🟢' : annual < 250_000 ? '🟡' : annual < 1_000_000 ? '🟠' : '🔴';
    const altBreaches = 0.3;
    const altAnnual = annualBreachCost(altBreaches, perBreach);
    const altBand = calcHealthBand(altAnnual);
    const altEmoji = altAnnual < 50_000 ? '🟢' : altAnnual < 250_000 ? '🟡' : altAnnual < 1_000_000 ? '🟠' : '🔴';

    // Strict-< band: use 49,999 so the displayed easier path actually lands in Excellent.
    // Path A: reduce breach frequency (target_breaches = 49,999 / cost_per_breach).
    // Path B: reduce subjects (data minimization) — only viable if remediation < 49,999.
    // Easier = whichever % reduction is smaller. For canonical (1 breach/yr, €80K remediation),
    // Path B is INFEASIBLE because remediation alone exceeds the €50K threshold.
    const targetAnnual = HEALTH_BANDS.excellent.threshold - 1;
    const targetBreaches = perBreach > 0 ? targetAnnual / perBreach : breaches;
    const breachReductionPct = breaches > 0
      ? Math.min(100, Math.max(0, ((breaches - targetBreaches) / breaches) * 100))
      : 0;
    const viableSubjectsCut = remediation < targetAnnual;
    const targetSubjectsRaw = viableSubjectsCut
      ? (targetAnnual - remediation) / Math.max(cps, 0.0001)
      : 0;
    const targetSubjects = Math.max(0, targetSubjectsRaw);
    const subjectReductionPct = subjects > 0
      ? Math.min(100, Math.max(0, ((subjects - targetSubjects) / subjects) * 100))
      : 100;

    // P168 B3-18 补充项 C：Break-Even 行按**变体**拆 code。
    //   ⚠ 改写前 easierPath 是**整句运行时英文** ⇒ 作为单个 param 落库后 zh 模板只能写 {path}
    //      ⇒ zh 页出现一整句英文。⇒ 每个变体一个 code（字面量），兜底 = 改写前该分支**逐字**原文。
    //   ⚠ 改写前的 if/else 判定与优先级**逐字保留**（下面 4 个分支一一对应、顺序不变）⇒ 行为不变。
    //   ⚠ params 覆盖该分支句子里**每一个**运行时值（与兜底同源 ⇒ 模板不冻结数值，G8）；
    //      无运行时值的变体**不传**第三个参数。
    //   ⚠ 命名空间 = toolAlias(slug) = 'breach_notification_cost'。
    const targetBreachesLabel = fmtNum(targetBreaches, 2);
    const breachReductionPctLabel = fmtNum(breachReductionPct, 1);
    const yearsPerBreachLabel = fmtNum(1 / Math.max(targetBreaches, 0.0001), 1);
    const remediationBreachLabel = remediation.toLocaleString();
    const targetSubjectsLabel = fmtNum(targetSubjects, 0);
    const subjectReductionPctLabel = fmtNum(subjectReductionPct, 1);
    let breakEvenToken: string;
    if (annual < HEALTH_BANDS.excellent.threshold) {
      breakEvenToken = makeToken(
        'calc_out.breach_notification_cost.row.break_even_body_already_below',
        '⚖️ Break-Even: easiest path to 🟢 Excellent (<€50K): already below €50K — no reduction needed',
      );
    } else if (!viableSubjectsCut) {
      breakEvenToken = makeToken(
        'calc_out.breach_notification_cost.row.break_even_body_reduce_frequency_blocked',
        '⚖️ Break-Even: easiest path to 🟢 Excellent (<€50K): reduce breach frequency to ≤' + targetBreachesLabel + '/yr (' + breachReductionPctLabel + '% fewer — ~1 breach every ' + yearsPerBreachLabel + ' years). Subject reduction alone cannot reach Excellent because remediation (€' + remediationBreachLabel + ') alone exceeds the threshold.',
        { target_breaches: targetBreachesLabel, pct: breachReductionPctLabel, years: yearsPerBreachLabel, remediation: remediationBreachLabel },
      );
    } else if (breachReductionPct <= subjectReductionPct) {
      breakEvenToken = makeToken(
        'calc_out.breach_notification_cost.row.break_even_body_reduce_frequency',
        '⚖️ Break-Even: easiest path to 🟢 Excellent (<€50K): reduce breach frequency to ≤' + targetBreachesLabel + '/yr (' + breachReductionPctLabel + '% fewer — ~1 breach every ' + yearsPerBreachLabel + ' years).',
        { target_breaches: targetBreachesLabel, pct: breachReductionPctLabel, years: yearsPerBreachLabel },
      );
    } else {
      breakEvenToken = makeToken(
        'calc_out.breach_notification_cost.row.break_even_body_reduce_subjects',
        '⚖️ Break-Even: easiest path to 🟢 Excellent (<€50K): reduce subjects at risk to ≤' + targetSubjectsLabel + '/breach (' + subjectReductionPctLabel + '% fewer) via data minimization. Remediation floor must drop below €50K to leave headroom.',
        { subjects: targetSubjectsLabel, pct: subjectReductionPctLabel },
      );
    }

    const altText = altAnnual < annual ? 'drops to' : 'stays at';

    // P168 B3-15：Snapshot / Tip 两行令牌化 —— 兜底与 params 取**同一个局部变量**
    //   ⇒ 英文页逐字不变；locale 模板把该变量换成 {param} ⇒ 模板不冻结运行时数值。
    //   ⚠️ 命名空间必须精确等于 toolAlias(slug) = 'breach_notification_cost'（见 B3_15_BATCH）。
    const breachesLabel = breaches.toLocaleString();
    const subjectsLabel = subjects.toLocaleString();
    const cpsLabel = fmtNum(cps, 2);
    const notifCostLabel = fmtMoney(notifCost);
    const remediationLabel = fmtMoney(remediation);
    const perBreachLabel = fmtMoney(perBreach);
    const annualLabel = fmtMoney(annual);
    // P168 B3-18：What-If / Break-Even / Milestone 三行整行令牌化 —— zh 页上这三段是英文整句。
    //   ⚠️ 兜底 = 改写前原文**逐字** ⇒ 英文页逐字不变（G9）；params 与兜底同源 ⇒ 模板不冻结运行时数值。
    //   ⚠️ 命名空间必须精确等于 toolAlias(slug) = 'breach_notification_cost'。
    const altBreachesLabel = String(altBreaches);
    const altTextLabel = altText;
    const altAnnualLabel = fmtMoney(altAnnual);
    const altEmojiLabel = altEmoji;
    const altBandLabel = HEALTH_BANDS[altBand].label;
    return [
      '🩺 Breach Notification Cost: ' + emoji + ' ' + bandInfo.label + ' (annual cost ' + fmtMoney(annual) + ' · ' + fmtMoney(perBreach) + '/breach · ' + fmtMoney(notifCost) + ' notification)',
      makeToken(
        'calc_out.breach_notification_cost.row.snapshot',
        '📊 Snapshot: ' + breachesLabel + ' breach/yr × ' + subjectsLabel + ' subjects × ' + cpsLabel + ' €/subject = ' + notifCostLabel + ' notification · + ' + remediationLabel + ' remediation = ' + perBreachLabel + '/breach · annual ' + annualLabel,
        { breaches: breachesLabel, subjects: subjectsLabel, cost_per_subject: cpsLabel, notification_cost: notifCostLabel, remediation: remediationLabel, per_breach: perBreachLabel, annual: annualLabel },
      ),
      makeToken(
        'calc_out.breach_notification_cost.row.whatif_body',
        '🔄 What-If: if breaches drop to ' + altBreachesLabel + '/yr (3 in 10 years), annual cost ' + altTextLabel + ' ' + altAnnualLabel + ' (' + altEmojiLabel + ' ' + altBandLabel + ').',
        { breaches: altBreachesLabel, verb: altTextLabel, annual: altAnnualLabel, emoji: altEmojiLabel, band: altBandLabel },
      ),
      breakEvenToken,
      makeToken(
        'calc_out.breach_notification_cost.row.milestone_body',
        '🎯 Milestone: re-baseline annually + after any incident. ICO publishes quarterly enforcement summaries (https://ico.org.uk/action-weve-taken/enforcement/). GDPR Art. 33: notify supervisory authority within 72h; Art. 34: notify data subjects without undue delay if high risk.',
      ),
      makeToken(
        'calc_out.breach_notification_cost.row.tip',
        '💡 Tip: pair with [GDPR Fine Calculator] (L-1) — a single breach fills the violations budget. Also pair with our [NRR Calculator] (R-1) — breach exposure compounds with customer churn.',
      ),
    ];
  },
  staticExamples: ['🩺 Breach Notification Cost: 🟠 Warning (annual cost €330,000 · €330,000/breach · €250,000 notification)\n$calc_out.breach_notification_cost.row.snapshot{"breaches":"1","subjects":"50,000","cost_per_subject":"5.00","notification_cost":"€250,000","remediation":"€80,000","per_breach":"€330,000","annual":"€330,000"}|📊 Snapshot: 1 breach/yr × 50,000 subjects × 5.00 €/subject = €250,000 notification · + €80,000 remediation = €330,000/breach · annual €330,000|\n$calc_out.breach_notification_cost.row.whatif_body{"breaches":"0.3","verb":"drops to","annual":"€99,000","emoji":"🟡","band":"Good"}|🔄 What-If: if breaches drop to 0.3/yr (3 in 10 years), annual cost drops to €99,000 (🟡 Good).|\n$calc_out.breach_notification_cost.row.break_even_body_reduce_frequency_blocked{"target_breaches":"0.15","pct":"84.8","years":"6.6","remediation":"80,000"}|⚖️ Break-Even: easiest path to 🟢 Excellent (<€50K): reduce breach frequency to ≤0.15/yr (84.8% fewer — ~1 breach every 6.6 years). Subject reduction alone cannot reach Excellent because remediation (€80,000) alone exceeds the threshold.|\n$calc_out.breach_notification_cost.row.milestone_body|🎯 Milestone: re-baseline annually + after any incident. ICO publishes quarterly enforcement summaries (https://ico.org.uk/action-weve-taken/enforcement/). GDPR Art. 33: notify supervisory authority within 72h; Art. 34: notify data subjects without undue delay if high risk.|\n$calc_out.breach_notification_cost.row.tip|💡 Tip: pair with [GDPR Fine Calculator] (L-1) — a single breach fills the violations budget. Also pair with our [NRR Calculator] (R-1) — breach exposure compounds with customer churn.|'],
  faq: [
    { q: 'What is data breach notification cost?', a: 'Data breach notification cost is the annualized cost of notifying data subjects and remediating systems after a personal data breach, under GDPR Art. 33 (notify supervisory authority within 72h) and Art. 34 (notify data subjects without undue delay if high risk). The model combines breach frequency × per-breach cost (notification + remediation).' },
    { q: 'How do I estimate breaches per year?', a: 'Use your internal incident register from the prior 12 months, classified by GDPR Art. 4(12) definition: any breach of security leading to accidental or unlawful destruction, loss, alteration, unauthorized disclosure of, or access to personal data. Mid-market B2B SaaS averages 0.5–2 reportable breaches per year per ENISA Threat Landscape 2024.' },
    { q: 'How do I estimate notification cost per subject?', a: 'Per-subject cost covers postal letters/emails, call-center staffing, identity-protection credit monitoring (12–24 months), and legal/operations overhead. ICO 2024 breach-reporting guide cites £2–£8/subject for B2C notification campaigns; B2B is lower (~€1–€3/subject) due to consolidated enterprise contracts.' },
    { q: 'What does remediation cost per breach include?', a: 'Remediation covers forensic investigation, legal counsel, regulator liaison (ICO, CNIL, BfDI), system hardening, and post-incident audits. ENISA 2024 places mid-market SaaS remediation at €50K–€200K per breach; a full-blown ransomware recovery can exceed €500K.' },
    { q: 'How does this pair with L-1 GDPR Fine Risk?', a: 'L-1 measures regulatory tail risk (fine exposure under GDPR Art. 83). L-5 measures the operational incident cost (notification + remediation). A single breach typically triggers both: notification cost + GDPR fine + customer churn. Combine L-1 × L-5 to model true single-incident cost.' },
    { q: 'How does this pair with R-1 NRR (Net Revenue Retention)?', a: 'A breach commonly causes 5–10pp NRR drop in the 12 months after disclosure (per IAPP Privacy Enforcement Atlas 2024). R-1 measures baseline retention; pair with L-5 to model the retention shock from a breach event. CISOs typically reserve 3–6 months of breach-recovery budget to manage the retention bleed.' },
    { q: "How much does a data breach cost?", a: "Average breach cost in 2026: $4.5M globally, $9.5M in US (IBM). Small business: $50K-500K. Per record: $150-300. Includes: investigation, notification, legal, credit monitoring, regulatory fines, lawsuits, lost customers. Hidden: 50% of cost is reputational/lost business. For 10K records: $1.5M-3M total cost." },
    { q: "What are the GDPR breach notification requirements?", a: "GDPR: notify supervisory authority within 72 hours. Notify affected users \"without undue delay\" if high risk. Required info: nature of breach, categories and number of records, likely consequences, measures taken. Penalties: up to 4% of global revenue or €20M, whichever is higher. State laws vary (CCPA, NY SHIELD, etc.)" },
    { q: "What are the typical costs of breach notification?", a: "Per record cost: $150-300 (IBM 2026). Components: 1) Investigation: $50-100K, 2) Legal: $100-500K, 3) Notification (mail, email, calls): $5-15/record, 4) Credit monitoring: $10-30/record/year, 5) Regulatory fines: $0-50M+ depending on jurisdiction, 6) Lawsuits: $0-100M+ class actions. For 10K records: $1.5M-3M total." },
    { q: "How do I prevent a data breach?", a: "Top 5 prevention: 1) MFA on all accounts (cuts breach risk 80%+), 2) Phishing training (reduces click rate 60-80%), 3) Patch management (auto-update critical patches), 4) Data encryption (at rest and in transit), 5) Access controls (least privilege). Most breaches: human error or unpatched systems. Investment: $50-200K pays back 10-100x in avoided breach cost." },
    { q: "What is the role of cyber insurance?", a: "Cyber insurance: covers investigation, notification, legal, regulatory fines, lawsuits, lost income. Premiums: $5-50K/year for SMB, $50-500K for mid-market, $500K+ for enterprise. Deductible: $25K-1M. Coverage limits: $1M-100M+. Most policies require: MFA, encryption, backups, training. Cyber insurance does not prevent breaches — it transfers risk." },
    { q: "How long does breach response take?", a: "Industry average: 277 days to identify + contain a breach (IBM). Customer notification: 30-90 days. Regulatory notification: 72 hours (GDPR). Investigation: 1-3 months. Lawsuits: 1-5 years. Reputation recovery: 1-3 years. Total incident response: 3-12 months active work. Pre-built incident response plan cuts response time by 50%." },
    { q: "Should I pay ransomware?", a: "Generally: no. 1) No guarantee of data return, 2) Funds criminal enterprise, 3) May violate sanctions (OFAC), 4) Future attacks more likely. Exceptions: life-safety, irreplaceable data, business continuity. Best: offline backups, MFA, segmentation. If you must pay: involve legal, FBI, cyber insurance carrier. Document everything." },
    { q: "What is a data breach response plan?", a: "Components: 1) Incident response team (CIO, CISO, legal, PR, CEO), 2) Communication plan (internal, customers, regulators, press), 3) Investigation process (forensics, scope, cause), 4) Containment procedures, 5) Notification templates, 6) Post-incident review. Tabletop exercise quarterly. Pre-built plan: response in hours vs. days/weeks. Saves $500K-5M in breach cost." },
  ],
  howToUse: [
    'Enter the expected or historical number of reportable breaches per year (per GDPR Art. 4(12)).',
    'Enter the average number of data subjects affected per breach.',
    'Enter the all-in notification cost per subject (€/post, email, call-center, credit monitoring).',
    'Enter the average remediation cost per breach (forensics, legal, regulator liaison, system hardening).',
    'Read the band — 🟢 Excellent <€50K/yr · 🟡 Good €50-250K · 🟠 Warning €250K-1M · 🔴 Critical ≥€1M.',
    'Pair with L-1 (GDPR Fine) + R-1 (NRR) to model true single-incident cost including fine + churn.',
  ],
  sources: [
    'https://gdpr-info.eu/art-33-gdpr/',
    'https://gdpr-info.eu/art-34-gdpr/',
    'https://ico.org.uk/for-organisations/guide-to-data-protection/guide-to-the-general-data-protection-regulation-gdpr/personal-data-breaches/',
    'https://www.enisa.europa.eu/publications/enisa-threat-landscape-2024',
  ],
  engineKey: true,
};
registerEngine(engine);
