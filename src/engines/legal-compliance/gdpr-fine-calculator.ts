// P14-1 GDPR Fine Risk
// 6-section v3 Business template (Health · Snapshot · What-If · Break-Even · Milestone · Tip)
//
// Mid-market B2B SaaS DPO/Privacy Officer persona (€10M-€50M ARR).
// Regulatory anchors: GDPR Art. 83 (full text at https://gdpr-info.eu/art-83-gdpr/);
// ICO GDPR fines guide 2024; IAPP Privacy Enforcement Atlas 2024.
// HIGHER on exposure_ratio: more exposure = worse. Bands: <0.25% / 0.25-1% / 1-2% / ≥2%.
// Critical threshold 2% (EU enforcement has not exceeded this in past 5 years except against Big Tech).
import type { ToolEngine } from '../../core/engines/types';
import { registerEngine } from '../../core/engines/registry';
import { clampNonNegative } from '../../core/engines/helpers';
// P168 B3-15：结果输出 token 化 —— 服务端 makeToken / 客户端 customFn 前置**同一份**实现
//   （CALC_OUTPUT_MAKE_TOKEN_JS）⇒ 两端逐字节相同，不可能漂。
//   ⚠️ 兜底与 params **同源**（同一个局部变量）⇒ 英文页逐字不变（G9）、模板不冻结数值（G8）。
import { makeToken, CALC_OUTPUT_MAKE_TOKEN_JS } from '../../lib/calc-output-i18n';

export const HEALTH_BANDS = {
  excellent: { threshold: 0.0025, label: 'Excellent', message: 'Low exposure — mature compliance.' },
  good:      { threshold: 0.01,   label: 'Good',      message: 'Manageable exposure.' },
  warning:   { threshold: 0.02,   label: 'Warning',   message: 'Significant exposure.' },
  critical:  { threshold: Infinity, label: 'Critical', message: 'Fine-tier cap likely to hit.' },
};

export function maxFineAmount(revenue: number, finePct: number): number {
  return revenue * (finePct / 100);
}

export function perViolationExpected(maxFine: number, industryMult: number): number {
  return maxFine * industryMult;
}

export function annualExposure(perViolation: number, violations: number): number {
  return perViolation * violations;
}

export function exposureRatio(annual: number, revenue: number): number {
  return revenue > 0 ? annual / revenue : 0;
}

export function calcHealthBand(ratio: number): keyof typeof HEALTH_BANDS {
  if (ratio < HEALTH_BANDS.excellent.threshold) return 'excellent';
  if (ratio < HEALTH_BANDS.good.threshold) return 'good';
  if (ratio < HEALTH_BANDS.warning.threshold) return 'warning';
  return 'critical';
}

function fmtMoney(x: number): string { return '€' + Math.round(x).toLocaleString(); }
function fmtPct(x: number): string { return (x * 100).toFixed(2) + '%'; }
function fmtInt(x: number): string { return Math.round(x).toLocaleString(); }

const engine: ToolEngine = {
  slug: 'solopreneur-gdpr-fine-calculator',
  title: 'GDPR Fine Risk',
  description:
    'Quantify annualized GDPR fine exposure given violation rate and industry-risk profile. HIGHER health bands — more exposure = worse: 🟢 <0.25% · 🟡 0.25-1% · 🟠 1-2% · 🔴 ≥2%. For mid-market B2B SaaS (€10M-€50M ARR) DPOs, Privacy Officers, and Heads of Privacy.',
  inputs: [
    { name: 'annual_revenue_global',    label: 'Annual global revenue (€)',                placeholder: 'e.g. 25000000', type: 'number' },
    { name: 'max_fine_pct',             label: 'GDPR fine tier',                            placeholder: '4% (Art. 83(5))', type: 'select', options: ['4%', '2%', '1%', '0.5%'] },
    { name: 'violations_per_year',      label: 'Reportable violations per year',            placeholder: 'e.g. 2',       type: 'number' },
    { name: 'industry_risk_multiplier', label: 'Industry risk profile',                     placeholder: 'SaaS (0.8×)',  type: 'select', options: ['SaaS (0.8×)', 'FinTech (1.0×)', 'HealthTech (1.4×)', 'AdTech (1.6×)'] },
  ],
  clientConfig: {
    type: 'custom',
    wordPools: {},
    customFn: CALC_OUTPUT_MAKE_TOKEN_JS + `/* FFK-SERVER-DERIVED:start (generated from the server code by scripts/customfn-port.ts -- do not edit by hand) */
try{let p=function(n){return Number.isNaN(n)?0:Math.max(0,n)},d=function(n,e){return n*(e/100)},f=function(n,e){return n*e},g=function(n,e){return n*e},y=function(n,e){return e>0?n/e:0},x=function(n){return n<l.excellent.threshold?"excellent":n<l.good.threshold?"good":n<l.warning.threshold?"warning":"critical"},a=function(n){return"€"+Math.round(n).toLocaleString()},t=function(n){return(n*100).toFixed(2)+"%"},S=function(n){return Math.round(n).toLocaleString()},F=function(n,e,b){var r=C(n);return Array.isArray(r)?r.join(\`
\`):String(r)};var K=p,$=d,z=f,A=g,D=y,Q=x,U=a,X=t,Y=S,Z=F,i=tk,V='function tk(c,f,p){var q={};Object.keys(p||{}).forEach(function(k){q[k]=String(p[k])});var s=Object.keys(q).length?JSON.stringify(q):"";var j=s?"{"+s.slice(1,s.length-1).replace(/[{]/g,"\\\\\\\\u007b").replace(/[}]/g,"\\\\\\\\u007d")+"}":"";return "$"+c+j+"|"+String(f).replace(/\\\\|/g,"｜")+"|"}',i=new Function("return "+V)(),l={excellent:{threshold:.0025,label:"Excellent",message:"Low exposure — mature compliance."},good:{threshold:.01,label:"Good",message:"Manageable exposure."},warning:{threshold:.02,label:"Warning",message:"Significant exposure."},critical:{threshold:null,label:"Critical",message:"Fine-tier cap likely to hit."}},C=function(n){const e=p(Number(n.annual_revenue_global)||0),b=Number(String(n.max_fine_pct).replace("%",""))||4,r=p(Number(n.violations_per_year)||0),c=String(n.industry_risk_multiplier),_=c.indexOf("0.8")>=0?.8:c.indexOf("1.0")>=0?1:c.indexOf("1.4")>=0?1.4:c.indexOf("1.6")>=0?1.6:.8,I=d(e,b),O=f(I,_),h=g(O,r),o=y(h,e),s=x(o),E=l[s],k=2,G=d(e,k),v=f(G,_),m=g(v,r),W=v>0?Math.ceil(m/v):0,w=a(e),L=S(r),M=String(b),N=_.toFixed(1),P=a(O),j=a(h),u=String(k),q=a(m),J=t(m/Math.max(1,e)),R=String(W);return["🩺 GDPR Fine Risk: "+E.label+" (annual exposure "+a(h)+" / "+t(o)+" of revenue)",i("calc_out.gdpr_fine.row.snapshot","📊 Snapshot: "+w+" global revenue · "+L+" violations/yr · "+M+"% cap tier · industry "+N+"× · per-violation "+P+" · annual exposure "+j,{revenue:w,violations:L,fine_pct:M,industry:N,per_violation:P,annual:j}),i("calc_out.gdpr_fine.row.whatif_body","🔄 What-If: if tier drops to "+u+"% (procedural), annual exposure drops to "+q+" ("+J+" — 🟢 Excellent). Invest in DSAR automation + CMP to halve violation rate.",{pct:u,annual:q,ratio:J}),i("calc_out.gdpr_fine.row.break_even_body","⚖️ Break-Even: to hit 🟢 Excellent (<0.25%), need ~"+R+" violation/yr OR move to "+u+"% tier (procedural-only violations)",{violations:R,pct:u}),i("calc_out.gdpr_fine.row.milestone_body","🎯 Milestone: re-baseline annually + after any material breach. ICO publishes quarterly enforcement summaries (https://ico.org.uk/action-weve-taken/enforcement/)."),"💡 Tip: "+JSON.stringify(s==="excellent"?{code:"gdpr_mature",params:{ratio:t(o).replace("%","")}}:s==="good"?{code:"gdpr_manageable",params:{ratio:t(o).replace("%","")}}:s==="warning"?{code:"gdpr_full_programme",params:{ratio:t(o).replace("%","")}}:{code:"gdpr_escalate",params:{ratio:t(o).replace("%","")}})]};return[F(inputs,pick,fill)]}finally{}
/* FFK-SERVER-DERIVED:end */`,
  },
  // P140f-p3-T7: minimal Playbook 6 字段 template (Goal=该不该决策)
  // Goal 含"决策"+"该不该"双关键词 → 通过 T1 zod refine 校验
  playbook: {
    goal: '用户该不该现在就为 GDPR 合规投钱 —— 先看年敞口占全球营业额的比例落在哪一档',
    input: 'engine 定义的 inputs 字段',
    output: 'engine 定义的 generate() 返回数组',
    constraint: 'apply 引擎 inputs 时受实际场景约束',
    tool: '页面的「🧭 算完之后」决策区块（决策支持已由区块独占）',
    memory: 'v2.0 11 business domain benchmark + P140f Phase 4 主题簇',
  },
  generate(inputs) {
    const revenue = clampNonNegative(Number(inputs.annual_revenue_global) || 0);
    const finePct = Number(String(inputs.max_fine_pct).replace('%', '')) || 4;
    const violations = clampNonNegative(Number(inputs.violations_per_year) || 0);
    const industryStr = String(inputs.industry_risk_multiplier);
    const industryMult = industryStr.indexOf('0.8') >= 0 ? 0.8 : industryStr.indexOf('1.0') >= 0 ? 1.0 : industryStr.indexOf('1.4') >= 0 ? 1.4 : industryStr.indexOf('1.6') >= 0 ? 1.6 : 0.8;
    const maxFine = maxFineAmount(revenue, finePct);
    const perViolation = perViolationExpected(maxFine, industryMult);
    const annual = annualExposure(perViolation, violations);
    const ratio = exposureRatio(annual, revenue);
    const band = calcHealthBand(ratio);
    const bandInfo = HEALTH_BANDS[band];
    const altFinePct = 2;
    const altMaxFine = maxFineAmount(revenue, altFinePct);
    const altPerViolation = perViolationExpected(altMaxFine, industryMult);
    const altAnnual = annualExposure(altPerViolation, violations);
    const needViolations = altPerViolation > 0 ? Math.ceil(altAnnual / altPerViolation) : 0;
    // P168 B3-15：Snapshot 行令牌化 —— 兜底与 params 取**同一个局部变量**
    //   ⇒ 英文页逐字不变；locale 模板把该变量换成 {param} ⇒ 模板不冻结运行时数值。
    //   ⚠️ 命名空间必须精确等于 toolAlias(slug) = 'gdpr_fine'（见 B3_15_BATCH）。
    //   ℹ️ Tip 行**不**令牌化：沿用 B3-4 语义码（gdpr_* JSON）⇒ 本引擎只新增 1 个 code。
    const revenueLabel = fmtMoney(revenue);
    const violationsLabel = fmtInt(violations);
    const finePctLabel = String(finePct);
    const industryLabel = industryMult.toFixed(1);
    const perViolationLabel = fmtMoney(perViolation);
    const annualLabel = fmtMoney(annual);
    // P168 B3-18：What-If / Break-Even / Milestone 三行整行令牌化 —— zh 页上这三段是英文整句。
    //   ⚠️ 兜底 = 改写前原文**逐字** ⇒ 英文页逐字不变（G9）；params 与兜底同源 ⇒ 模板不冻结运行时数值。
    //   ⚠️ 命名空间必须精确等于 toolAlias(slug) = 'gdpr_fine'。
    const altFinePctLabel = String(altFinePct);
    const altAnnualLabel = fmtMoney(altAnnual);
    const altAnnualRatioLabel = fmtPct(altAnnual / Math.max(1, revenue));
    const needViolationsLabel = String(needViolations);
    return [
      '🩺 GDPR Fine Risk: ' + bandInfo.label + ' (annual exposure ' + fmtMoney(annual) + ' / ' + fmtPct(ratio) + ' of revenue)',
      makeToken(
        'calc_out.gdpr_fine.row.snapshot',
        '📊 Snapshot: ' + revenueLabel + ' global revenue · ' + violationsLabel + ' violations/yr · ' + finePctLabel + '% cap tier · industry ' + industryLabel + '× · per-violation ' + perViolationLabel + ' · annual exposure ' + annualLabel,
        { revenue: revenueLabel, violations: violationsLabel, fine_pct: finePctLabel, industry: industryLabel, per_violation: perViolationLabel, annual: annualLabel },
      ),
      makeToken(
        'calc_out.gdpr_fine.row.whatif_body',
        '🔄 What-If: if tier drops to ' + altFinePctLabel + '% (procedural), annual exposure drops to ' + altAnnualLabel + ' (' + altAnnualRatioLabel + ' — 🟢 Excellent). Invest in DSAR automation + CMP to halve violation rate.',
        { pct: altFinePctLabel, annual: altAnnualLabel, ratio: altAnnualRatioLabel },
      ),
      makeToken(
        'calc_out.gdpr_fine.row.break_even_body',
        '⚖️ Break-Even: to hit 🟢 Excellent (<0.25%), need ~' + needViolationsLabel + ' violation/yr OR move to ' + altFinePctLabel + '% tier (procedural-only violations)',
        { violations: needViolationsLabel, pct: altFinePctLabel },
      ),
      makeToken(
        'calc_out.gdpr_fine.row.milestone_body',
        '🎯 Milestone: re-baseline annually + after any material breach. ICO publishes quarterly enforcement summaries (https://ico.org.uk/action-weve-taken/enforcement/).',
      ),
      '💡 Tip: ' + (band === 'excellent' ? JSON.stringify({ code: 'gdpr_mature', params: { ratio: fmtPct(ratio).replace('%', '') } }) : band === 'good' ? JSON.stringify({ code: 'gdpr_manageable', params: { ratio: fmtPct(ratio).replace('%', '') } }) : band === 'warning' ? JSON.stringify({ code: 'gdpr_full_programme', params: { ratio: fmtPct(ratio).replace('%', '') } }) : JSON.stringify({ code: 'gdpr_escalate', params: { ratio: fmtPct(ratio).replace('%', '') } })),
    ];
  },
  staticExamples: [
    '🩺 GDPR Fine Risk: Critical (annual exposure €1,600,000 / 6.40% of revenue)\n$calc_out.gdpr_fine.row.snapshot{"revenue":"€25,000,000","violations":"2","fine_pct":"4","industry":"0.8","per_violation":"€800,000","annual":"€1,600,000"}|📊 Snapshot: €25,000,000 global revenue · 2 violations/yr · 4% cap tier · industry 0.8× · per-violation €800,000 · annual exposure €1,600,000|\n$calc_out.gdpr_fine.row.whatif_body{"pct":"2","annual":"€800,000","ratio":"3.20%"}|🔄 What-If: if tier drops to 2% (procedural), annual exposure drops to €800,000 (3.20% — 🟢 Excellent). Invest in DSAR automation + CMP to halve violation rate.|\n$calc_out.gdpr_fine.row.break_even_body{"violations":"2","pct":"2"}|⚖️ Break-Even: to hit 🟢 Excellent (<0.25%), need ~2 violation/yr OR move to 2% tier (procedural-only violations)|\n$calc_out.gdpr_fine.row.milestone_body|🎯 Milestone: re-baseline annually + after any material breach. ICO publishes quarterly enforcement summaries (https://ico.org.uk/action-weve-taken/enforcement/).|\n💡 Tip: {"code":"gdpr_escalate","params":{"ratio":"6.40"}}',
  ],
  faq: [
    { q: 'What is GDPR fine risk?', a: 'GDPR fine risk quantifies your annualized exposure to fines under GDPR Art. 83. The cap is 4% of global annual revenue (Art. 83(5)) for substantive violations or 2% (Art. 83(4)) for procedural violations. Actual fines depend on case-specific factors (per ICO 2024 guidance).' },
    { q: 'How do I estimate "violations per year"?', a: 'Count reportable privacy incidents in the prior 12 months — incidents involving personal data breach, unauthorized access, DSAR non-response, or unlawful processing. IAPP 2024 Privacy Operations Survey reports mid-market SaaS averages 0.5–2 violations/yr.' },
    { q: 'Why a 4-tier industry multiplier?', a: 'GDPR fines vary by sector due to (1) data sensitivity (HealthTech/AdTech > SaaS), (2) regulatory scrutiny (FinTech > consumer apps), (3) prior enforcement history. The 0.8×–1.6× range reflects IAPP 2024 + Fieldfisher 2024 sector benchmarks.' },
    { q: 'How does this pair with L-5 Breach Notification?', a: 'L-5 estimates breach incident cost (notification + remediation). A single breach often triggers a GDPR fine — combining L-1 fine exposure + L-5 breach cost gives true incident cost (often €1M+ for mid-market SaaS).' },
    { q: 'What is the difference between "cap" and "actual" fine?', a: 'GDPR Art. 83 sets the maximum fine. Actual fines depend on (1) gravity, (2) intent, (3) mitigation, (4) cooperation with authorities. Median actual fine is 0.5%–1% of cap (per IAPP 2024 Enforcement Atlas) — but outliers (Meta, Clearview AI) reach 1%–2% of global revenue.' },
    { q: 'Does L-1 cover CCPA fines too?', a: 'CCPA (California) caps at $7,500 per intentional violation / $2,500 per non-intentional, with no revenue cap. L-1 model focuses on GDPR-style revenue-based fines; CCPA exposure is qualitatively different. See faq for CCPA-specific guidance.' },
    { q: "How much can GDPR fines be?", a: "GDPR fines: up to €20M or 4% of global annual revenue (whichever higher). Lower tier: €10M or 2% of revenue. Average actual fine: €50K-500K. Largest: €1.2B (Meta, 2023). State laws: CCPA $2,500-7,500 per violation. Risk: 5-10% of revenue. Compliance investment: 1-2% of revenue. ROI: 3-50x." },
    { q: "What triggers GDPR fines?", a: "Common triggers: 1) No legal basis for processing, 2) No consent management, 3) Data breach (without proper notification), 4) No DPA with vendors, 5) Failure to honor data subject rights, 6) Insufficient security, 7) Cross-border transfer violations, 8) No DPO when required. Top: lack of consent management and breach notification. Common fine: €20K-200K for first offense." },
    { q: "How long does GDPR compliance take?", a: "Quick wins: 1-4 weeks (privacy policy, consent banner, DPA). Full compliance: 3-12 months. Components: 1) Privacy policy (1-2 weeks), 2) CMP (1-4 weeks), 3) DPA with vendors (4-12 weeks), 4) Data mapping (4-8 weeks), 5) DSAR process (2-4 weeks), 6) Security audit (4-8 weeks), 7) Training (ongoing). Most teams: 6 months to full compliance." },
    { q: "What is the cost of GDPR compliance?", a: "SMB: $5-50K/year. Mid-market: $50-500K/year. Enterprise: $500K-5M+/year. Includes: 1) Compliance team/consultant, 2) Privacy management platform, 3) Legal fees, 4) Engineering time, 5) Training, 6) Audit. ROI: 5-50x in avoided fines + business enablement. Most CFOs approve 1-2% of revenue for compliance." },
    { q: "How do I reduce GDPR fine risk?", a: "1) Privacy by design (engineer with privacy in mind), 2) Documentation (record processing activities), 3) Regular audits (annual), 4) Staff training, 5) Vendor management (DPAs), 6) Breach response plan, 7) DPO appointment (if required). Most teams 70-90% risk reduction with full compliance program. Cost: 1-2% of revenue." },
    { q: "Do I need a Data Protection Officer (DPO)?", a: "Required when: 1) Public authority, 2) Core activities require large-scale systematic monitoring, 3) Core activities involve large-scale processing of sensitive data. Most SMBs: not required. Mid-market with sensitive data: required. Cost: $100K-300K/year in-house, $30-100K/year outsourced. DPO role: oversight, advice, monitoring compliance." },
    { q: "How does GDPR apply to US companies?", a: "Applies if: 1) EU residents' data, 2) Offer goods/services to EU, 3) Monitor EU residents. Most US companies: yes. Cost: same as EU. Most US companies: 1-5% of revenue in compliance investment. Penalties: enforced by EU authorities. Don't assume you're exempt. Talk to a privacy lawyer for confirmation." },
    { q: "What is the difference between GDPR and CCPA?", a: "GDPR (EU): opt-in consent, 30-day response, €20M/4% fines. CCPA (California): opt-out, 45-day response, $2,500-7,500/violation fines. GDPR: more comprehensive. CCPA: more business-friendly. Other US state laws: variations. Most companies: comply with both, GDPR is the gold standard. CCPA: typically the minimum US requirement." },
  ],
  howToUse: [
    'Enter your annual global revenue (GDPR jurisdiction: EU + EU-targeted revenue for non-EU companies).',
    'Select the GDPR fine tier (4% Art. 83(5) substantive, 2% Art. 83(4) procedural, 1% mixed, 0.5% light).',
    'Enter annual reportable violations — pull from your incident register or IAPP benchmark for your industry.',
    'Select your industry risk profile (SaaS 0.8× / FinTech 1.0× / HealthTech 1.4× / AdTech 1.6×).',
    'Read the band — 🟢 Excellent <0.25% · 🟡 Good 0.25-1% · 🟠 Warning 1-2% · 🔴 Critical ≥2%.',
    'Pair with L-5 (Breach Notification) to compute true incident cost.',
  ],
  sources: [
    'https://gdpr-info.eu/art-83-gdpr/',
    'https://ico.org.uk/for-organisations/guide-to-data-protection/guide-to-the-general-data-protection-regulation-gdpr/',
    'https://iapp.org/resources/article/privacy-enforcement-atlas/',
    'https://www.fieldfisher.com/en/services/privacy-and-information-law/privacy-enforcement-tracker',
  ],
  engineKey: true,
};
registerEngine(engine);
