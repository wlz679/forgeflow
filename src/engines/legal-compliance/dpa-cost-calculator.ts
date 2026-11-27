// P14-4 Data Processing Agreement (DPA) Negotiation Cost
// 6-section v3 Business template (Health · Snapshot · What-If · Break-Even · Milestone · Tip)
//
// Mid-market B2B SaaS DPO/Privacy Officer persona (€10M-€50M ARR).
// Benchmark anchor: Fieldfisher 2024 DPA negotiation survey.
// HIGHER on annual_dpa_cost: more cost = worse legal-ops scaling. Bands: <€100K / €100-300K / €300-600K / ≥€600K.
import type { ToolEngine } from '../../core/engines/types';
import { registerEngine } from '../../core/engines/registry';
import { clampNonNegative } from '../../core/engines/helpers';
// P168 B3-15：结果输出 token 化 —— 服务端 makeToken / 客户端 customFn 前置**同一份**实现
//   （CALC_OUTPUT_MAKE_TOKEN_JS）⇒ 两端逐字节相同，不可能漂。
//   ⚠️ 兜底与 params **同源**（同一个局部变量）⇒ 英文页逐字不变（G9）、模板不冻结数值（G8）。
import { makeToken, CALC_OUTPUT_MAKE_TOKEN_JS } from '../../lib/calc-output-i18n';

export const HEALTH_BANDS = {
  excellent: { threshold: 100_000,  label: 'Excellent', message: 'Lean legal ops.' },
  good:      { threshold: 300_000,  label: 'Good',      message: 'Manageable DPA cost.' },
  warning:   { threshold: 600_000,  label: 'Warning',   message: 'Legal ops DPA-bound.' },
  critical:  { threshold: Infinity, label: 'Critical',  message: 'Disproportionate DPA drag.' },
};

export function dpaBaseHours(rounds: number, hoursPerRound: number): number {
  return rounds * hoursPerRound;
}

export function redlineMultiplier(redlines: number): number {
  // Fieldfisher 2024 benchmark: each redline adds 5% to the base negotiation effort.
  return 1 + redlines * 0.05;
}

export function annualDPACost(dpas: number, baseHours: number, rate: number, redlines: number): number {
  return dpas * 4 * baseHours * rate * redlineMultiplier(redlines);
}

export function costPerDPA(baseHours: number, rate: number, redlines: number): number {
  return baseHours * rate * redlineMultiplier(redlines);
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
  slug: 'solopreneur-dpa-cost-calculator',
  title: 'DPA Negotiation Cost',
  description:
    'Quantify annual Data Processing Agreement negotiation cost from DPA volume, negotiation rounds, legal hours, hourly rate, and redline complexity. HIGHER health bands — more cost = worse legal-ops scaling: 🟢 <€100K/yr · 🟡 €100-300K · 🟠 €300-600K · 🔴 ≥€600K. For mid-market B2B SaaS (€10M-€50M ARR) DPOs, Privacy Officers, Legal Ops, and Sales leaders.',
  inputs: [
    { name: 'dpas_per_quarter',        label: 'DPAs per quarter',             placeholder: 'e.g. 40',  type: 'number' },
    { name: 'avg_negotiation_rounds',  label: 'Average negotiation rounds',  placeholder: 'e.g. 4',   type: 'number' },
    { name: 'hours_per_round',         label: 'Legal hours per round',       placeholder: 'e.g. 1.5', type: 'number' },
    { name: 'legal_hourly_rate',       label: 'Legal hourly rate (€/hr)',    placeholder: 'e.g. 250', type: 'number' },
    { name: 'redlines_per_dpa',        label: 'Redlines per DPA',            placeholder: 'e.g. 8',   type: 'number' },
  ],
  clientConfig: {
    type: 'custom',
    wordPools: {},
    customFn: CALC_OUTPUT_MAKE_TOKEN_JS + `/* FFK-SERVER-DERIVED:start (generated from the server code by scripts/customfn-port.ts -- do not edit by hand) */
try{let p=function(e){return Number.isNaN(e)?0:Math.max(0,e)},g=function(e,t){return e*t},h=function(e){return 1+e*.05},f=function(e,t,n,r){return e*4*t*n*h(r)},P=function(e,t,n){return e*t*h(n)},y=function(e){return e<u.excellent.threshold?"excellent":e<u.good.threshold?"good":e<u.warning.threshold?"warning":"critical"},_=function(e){return"€"+Math.round(e).toLocaleString()},a=function(e,t){return e.toFixed(t)},L=function(e,t,n){var r=X(e);return Array.isArray(r)?r.join(\`
\`):String(r)};var ue=p,de=g,pe=h,be=f,he=P,_e=y,ge=_,fe=a,ye=L,o=tk,U='function tk(c,f,p){var q={};Object.keys(p||{}).forEach(function(k){q[k]=String(p[k])});var s=Object.keys(q).length?JSON.stringify(q):"";var j=s?"{"+s.slice(1,s.length-1).replace(/[{]/g,"\\\\\\\\u007b").replace(/[}]/g,"\\\\\\\\u007d")+"}":"";return "$"+c+j+"|"+String(f).replace(/\\\\|/g,"｜")+"|"}',o=new Function("return "+U)(),u={excellent:{threshold:1e5,label:"Excellent",message:"Lean legal ops."},good:{threshold:3e5,label:"Good",message:"Manageable DPA cost."},warning:{threshold:6e5,label:"Warning",message:"Legal ops DPA-bound."},critical:{threshold:null,label:"Critical",message:"Disproportionate DPA drag."}},X=function(e){const t=p(Number(e.dpas_per_quarter)||0),n=p(Number(e.avg_negotiation_rounds)||0),r=p(Number(e.hours_per_round)||0),s=p(Number(e.legal_hourly_rate)||0),c=p(Number(e.redlines_per_dpa)||0),i=g(n,r),b=h(c),Z=P(i,s,c),l=f(t,i,s,c),H=y(l),T=u[H],ee=l<1e5?"🟢":l<3e5?"🟡":l<6e5?"🟠":"🔴",x=2,te=g(x,r),d=f(t,te,s,c),ae=y(d),ne=d<1e5?"🟢":d<3e5?"🟡":d<6e5?"🟠":"🔴",v=u.excellent.threshold-1,D=4*i*s*b>0?v/(4*i*s*b):t,M=t>0?Math.min(100,Math.max(0,(t-D)/t*100)):0,m=((t*4*i*s>0?v/(t*4*i*s):b)-1)/.05,R=c>0&&m>=0?Math.min(100,Math.max(0,(c-m)/c*100)):1/0,re=t*4*(1.2*r)*s*b,k=n>1.2&&re<v,j=k?Math.min(100,Math.max(0,(n-1.2)/n*100)):1/0,q=a(m,1),E=a(R,1),A=a(D,1),F=a(M,1),K=a(j,1),oe=l<u.excellent.threshold?o("calc_out.dpa_cost.row.break_even_body_already_below","⚖️ Break-Even: easiest path to 🟢 Excellent (<€100K): already below €100K — no reduction needed."):(()=>{const w=[{pct:R,variant:"redlines"},{pct:M,variant:"dpas"}];k&&w.push({pct:j,variant:"rounds"}),w.sort((ce,ie)=>ce.pct-ie.pct);const Q=w[0].variant;return Q==="redlines"?o("calc_out.dpa_cost.row.break_even_body_reduce_redlines","⚖️ Break-Even: easiest path to 🟢 Excellent (<€100K): reduce average redlines to ≤"+q+"/DPA ("+E+"% fewer).",{redlines:q,pct:E}):Q==="dpas"?o("calc_out.dpa_cost.row.break_even_body_reduce_dpas","⚖️ Break-Even: easiest path to 🟢 Excellent (<€100K): reduce DPA volume to ≤"+A+"/quarter ("+F+"% fewer).",{dpas:A,pct:F}):o("calc_out.dpa_cost.row.break_even_body_reduce_rounds","⚖️ Break-Even: easiest path to 🟢 Excellent (<€100K): reduce average rounds to ≤1.2 (template-first, "+K+"% fewer).",{pct:K})})(),se=d<l?"drops to":"is already optimal at",le=d<l?d:l,C=t.toLocaleString(),I=(t*4).toLocaleString(),N=a(n,1),S=a(r,2),V=a(i,2),O=a(c,1),G=a(b,2),W=_(s),B=String(x),J=se,Y=_(le),$=ne,z=u[ae].label;return["🩺 DPA Cost: "+ee+" "+T.label+" (annual cost €"+Math.floor(l).toLocaleString()+" · "+_(Z)+"/DPA · "+a(i,2)+" base hr/DPA)",o("calc_out.dpa_cost.row.snapshot","📊 Snapshot: "+C+" DPAs/q × 4 = "+I+"/yr · "+N+" rounds × "+S+" hr = "+V+" base hr · "+O+" redlines × 5% → "+G+"× · "+W+"/hr",{dpas:C,dpas_per_year:I,rounds:N,hours_per_round:S,base_hours:V,redlines:O,multiplier:G,rate:W}),o("calc_out.dpa_cost.row.whatif_body","🔄 What-If: if average rounds drop to "+B+" (template-first approach), annual cost "+J+" "+Y+" ("+$+" "+z+").",{rounds:B,verb:J,annual:Y,emoji:$,band:z}),oe,o("calc_out.dpa_cost.row.milestone_body","🎯 Milestone: re-baseline quarterly and track DPA turnaround alongside sales-cycle days; template-first playbooks should cut the median negotiation to 2 rounds within two quarters."),o("calc_out.dpa_cost.row.tip","💡 Tip: pair with our [Pipeline Value Calculator] (P8-1) because DPA rounds delay deal close. Also pair with [GDPR Fine Calculator] (L-1) because compliance cost compounds with sales-cycle risk.")]};return[L(inputs,pick,fill)]}finally{}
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
    const dpas = clampNonNegative(Number(inputs.dpas_per_quarter) || 0);
    const rounds = clampNonNegative(Number(inputs.avg_negotiation_rounds) || 0);
    const hoursPerRound = clampNonNegative(Number(inputs.hours_per_round) || 0);
    const rate = clampNonNegative(Number(inputs.legal_hourly_rate) || 0);
    const redlines = clampNonNegative(Number(inputs.redlines_per_dpa) || 0);
    const baseHours = dpaBaseHours(rounds, hoursPerRound);
    const multiplier = redlineMultiplier(redlines);
    const perDPA = costPerDPA(baseHours, rate, redlines);
    const annual = annualDPACost(dpas, baseHours, rate, redlines);
    const band = calcHealthBand(annual);
    const bandInfo = HEALTH_BANDS[band];
    const emoji = annual < 100_000 ? '🟢' : annual < 300_000 ? '🟡' : annual < 600_000 ? '🟠' : '🔴';
    const altRounds = 2;
    const altBaseHours = dpaBaseHours(altRounds, hoursPerRound);
    const altAnnual = annualDPACost(dpas, altBaseHours, rate, redlines);
    const altBand = calcHealthBand(altAnnual);
    const altEmoji = altAnnual < 100_000 ? '🟢' : altAnnual < 300_000 ? '🟡' : altAnnual < 600_000 ? '🟠' : '🔴';

    // Strict-< band: use €99,999 so the displayed easier path actually lands in Excellent.
    // Compare proportional change in quarterly DPA volume vs average redlines; a negative
    // redline target means redline reduction alone cannot reach the threshold.
    const targetAnnual = HEALTH_BANDS.excellent.threshold - 1;
    const targetDpas = (4 * baseHours * rate * multiplier) > 0
      ? targetAnnual / (4 * baseHours * rate * multiplier)
      : dpas;
    const dpaReductionPct = dpas > 0
      ? Math.min(100, Math.max(0, ((dpas - targetDpas) / dpas) * 100))
      : 0;
    const targetMultiplier = (dpas * 4 * baseHours * rate) > 0
      ? targetAnnual / (dpas * 4 * baseHours * rate)
      : multiplier;
    const targetRedlines = (targetMultiplier - 1) / 0.05;
    const redlineReductionPct = redlines > 0 && targetRedlines >= 0
      ? Math.min(100, Math.max(0, ((redlines - targetRedlines) / redlines) * 100))
      : Infinity;
    // Third path: reduce avg rounds to ≤1.2 (template-first). Viable only if newAnnual < targetAnnual.
    const newAnnualAt1_2 = dpas * 4 * (1.2 * hoursPerRound) * rate * multiplier;
    const roundsViable = rounds > 1.2 && newAnnualAt1_2 < targetAnnual;
    const roundsReductionPct = roundsViable
      ? Math.min(100, Math.max(0, ((rounds - 1.2) / rounds) * 100))
      : Infinity;
    // P168 B3-18 补充项 C：Break-Even 行按**变体**拆 code。
    //   ⚠ 改写前 easierPath 是**整句运行时英文** ⇒ 作为单个 param 落库后 zh 模板只能写 {path}
    //      ⇒ zh 页出现一整句英文。⇒ 每个变体一个 code（字面量），兜底 = 改写前该分支**逐字**原文。
    //   ⚠ 选路逻辑与改写前**逐字一致**：同一 paths 列表（redlines → dpas →（roundsViable 时）rounds）、
    //      同一 sort(a.pct - b.pct)、取 paths[0]（V8 sort 稳定 ⇒ 并列时插入顺序不变）⇒ 行为不变。
    //   ⚠ params 覆盖该变体句子里**每一个**运行时值（与兜底同源 ⇒ 模板不冻结数值，G8）；
    //      无运行时值的变体**不传**第三个参数。
    //   ⚠ 命名空间 = toolAlias(slug) = 'dpa_cost'。
    const targetRedlinesLabel = fmtNum(targetRedlines, 1);
    const redlineReductionPctLabel = fmtNum(redlineReductionPct, 1);
    const targetDpasLabel = fmtNum(targetDpas, 1);
    const dpaReductionPctLabel = fmtNum(dpaReductionPct, 1);
    const roundsReductionPctLabel = fmtNum(roundsReductionPct, 1);
    const breakEvenToken: string = annual < HEALTH_BANDS.excellent.threshold
      ? makeToken(
          'calc_out.dpa_cost.row.break_even_body_already_below',
          '⚖️ Break-Even: easiest path to 🟢 Excellent (<€100K): already below €100K — no reduction needed.',
        )
      : (() => {
          type Path = { pct: number; variant: 'redlines' | 'dpas' | 'rounds' };
          const paths: Path[] = [
            { pct: redlineReductionPct, variant: 'redlines' },
            { pct: dpaReductionPct,     variant: 'dpas' },
          ];
          if (roundsViable) {
            paths.push({ pct: roundsReductionPct, variant: 'rounds' });
          }
          paths.sort((a, b) => a.pct - b.pct);
          const first = paths[0].variant;
          return first === 'redlines'
            ? makeToken(
                'calc_out.dpa_cost.row.break_even_body_reduce_redlines',
                '⚖️ Break-Even: easiest path to 🟢 Excellent (<€100K): reduce average redlines to ≤' + targetRedlinesLabel + '/DPA (' + redlineReductionPctLabel + '% fewer).',
                { redlines: targetRedlinesLabel, pct: redlineReductionPctLabel },
              )
            : first === 'dpas'
              ? makeToken(
                  'calc_out.dpa_cost.row.break_even_body_reduce_dpas',
                  '⚖️ Break-Even: easiest path to 🟢 Excellent (<€100K): reduce DPA volume to ≤' + targetDpasLabel + '/quarter (' + dpaReductionPctLabel + '% fewer).',
                  { dpas: targetDpasLabel, pct: dpaReductionPctLabel },
                )
              : makeToken(
                  'calc_out.dpa_cost.row.break_even_body_reduce_rounds',
                  '⚖️ Break-Even: easiest path to 🟢 Excellent (<€100K): reduce average rounds to ≤1.2 (template-first, ' + roundsReductionPctLabel + '% fewer).',
                  { pct: roundsReductionPctLabel },
                );
        })();
    // What-If verb guard: "drops to" is only true when altAnnual < annual.
    const altVerb = altAnnual < annual ? 'drops to' : 'is already optimal at';
    const altDisplayed = altAnnual < annual ? altAnnual : annual;

    // P168 B3-15：Snapshot / Tip 两行令牌化 —— 兜底与 params 取**同一个局部变量**
    //   ⇒ 英文页逐字不变；locale 模板把该变量换成 {param} ⇒ 模板不冻结运行时数值。
    //   ⚠️ 命名空间必须精确等于 toolAlias(slug) = 'dpa_cost'（见 B3_15_BATCH）。
    const dpasLabel = dpas.toLocaleString();
    const dpasYearLabel = (dpas * 4).toLocaleString();
    const roundsLabel = fmtNum(rounds, 1);
    const hoursPerRoundLabel = fmtNum(hoursPerRound, 2);
    const baseHoursLabel = fmtNum(baseHours, 2);
    const redlinesLabel = fmtNum(redlines, 1);
    const multiplierLabel = fmtNum(multiplier, 2);
    const rateLabel = fmtMoney(rate);
    // P168 B3-18：What-If / Break-Even / Milestone 三行整行令牌化 —— zh 页上这三段是英文整句。
    //   ⚠️ 兜底 = 改写前原文**逐字** ⇒ 英文页逐字不变（G9）；params 与兜底同源 ⇒ 模板不冻结运行时数值。
    //   ⚠️ 命名空间必须精确等于 toolAlias(slug) = 'dpa_cost'。
    const altRoundsLabel = String(altRounds);
    const altVerbLabel = altVerb;
    const altDisplayedLabel = fmtMoney(altDisplayed);
    const altEmojiLabel = altEmoji;
    const altBandLabel = HEALTH_BANDS[altBand].label;
    return [
      '🩺 DPA Cost: ' + emoji + ' ' + bandInfo.label + ' (annual cost €' + Math.floor(annual).toLocaleString() + ' · ' + fmtMoney(perDPA) + '/DPA · ' + fmtNum(baseHours, 2) + ' base hr/DPA)',
      makeToken(
        'calc_out.dpa_cost.row.snapshot',
        '📊 Snapshot: ' + dpasLabel + ' DPAs/q × 4 = ' + dpasYearLabel + '/yr · ' + roundsLabel + ' rounds × ' + hoursPerRoundLabel + ' hr = ' + baseHoursLabel + ' base hr · ' + redlinesLabel + ' redlines × 5% → ' + multiplierLabel + '× · ' + rateLabel + '/hr',
        { dpas: dpasLabel, dpas_per_year: dpasYearLabel, rounds: roundsLabel, hours_per_round: hoursPerRoundLabel, base_hours: baseHoursLabel, redlines: redlinesLabel, multiplier: multiplierLabel, rate: rateLabel },
      ),
      makeToken(
        'calc_out.dpa_cost.row.whatif_body',
        '🔄 What-If: if average rounds drop to ' + altRoundsLabel + ' (template-first approach), annual cost ' + altVerbLabel + ' ' + altDisplayedLabel + ' (' + altEmojiLabel + ' ' + altBandLabel + ').',
        { rounds: altRoundsLabel, verb: altVerbLabel, annual: altDisplayedLabel, emoji: altEmojiLabel, band: altBandLabel },
      ),
      breakEvenToken,
      makeToken(
        'calc_out.dpa_cost.row.milestone_body',
        '🎯 Milestone: re-baseline quarterly and track DPA turnaround alongside sales-cycle days; template-first playbooks should cut the median negotiation to 2 rounds within two quarters.',
      ),
      makeToken(
        'calc_out.dpa_cost.row.tip',
        '💡 Tip: pair with our [Pipeline Value Calculator] (P8-1) because DPA rounds delay deal close. Also pair with [GDPR Fine Calculator] (L-1) because compliance cost compounds with sales-cycle risk.',
      ),
    ];
  },
  staticExamples: ['🩺 DPA Cost: 🟠 Warning (annual cost €336,000 · €2,100/DPA · 6.00 base hr/DPA)\n$calc_out.dpa_cost.row.snapshot{"dpas":"40","dpas_per_year":"160","rounds":"4.0","hours_per_round":"1.50","base_hours":"6.00","redlines":"8.0","multiplier":"1.40","rate":"€250"}|📊 Snapshot: 40 DPAs/q × 4 = 160/yr · 4.0 rounds × 1.50 hr = 6.00 base hr · 8.0 redlines × 5% → 1.40× · €250/hr|\n$calc_out.dpa_cost.row.whatif_body{"rounds":"2","verb":"drops to","annual":"€168,000","emoji":"🟡","band":"Good"}|🔄 What-If: if average rounds drop to 2 (template-first approach), annual cost drops to €168,000 (🟡 Good).|\n$calc_out.dpa_cost.row.break_even_body_reduce_dpas{"dpas":"11.9","pct":"70.2"}|⚖️ Break-Even: easiest path to 🟢 Excellent (<€100K): reduce DPA volume to ≤11.9/quarter (70.2% fewer).|\n$calc_out.dpa_cost.row.milestone_body|🎯 Milestone: re-baseline quarterly and track DPA turnaround alongside sales-cycle days; template-first playbooks should cut the median negotiation to 2 rounds within two quarters.|\n$calc_out.dpa_cost.row.tip|💡 Tip: pair with our [Pipeline Value Calculator] (P8-1) because DPA rounds delay deal close. Also pair with [GDPR Fine Calculator] (L-1) because compliance cost compounds with sales-cycle risk.|'],
  faq: [
    { q: 'What is DPA negotiation cost?', a: 'DPA negotiation cost is the annual legal labor spent reviewing and redlining Data Processing Agreements: quarterly DPA volume × 4 × negotiation rounds × hours per round × legal hourly rate × redline complexity multiplier.' },
    { q: 'Why does each redline add 5%?', a: 'The calculator uses a Fieldfisher 2024 DPA negotiation survey benchmark: each substantive redline adds about 5% to base negotiation effort through review, counter-drafting, stakeholder approval, and version control. The multiplier is 1 + (redlines × 0.05), so 8 redlines produce 1.40× effort.' },
    { q: 'How should I count negotiation rounds?', a: 'Count one round each time a DPA draft crosses company boundaries and returns with substantive edits. Internal legal review alone is not a new round. Use a rolling quarterly average across signed deals rather than one unusually difficult enterprise contract.' },
    { q: 'What is a template-first DPA approach?', a: 'Template-first means offering a pre-approved DPA with fallback clauses, jurisdiction-specific annexes, and a redline playbook before bespoke drafting begins. Mature legal-ops teams often reduce four rounds to two, cutting the canonical annual cost from €336K to €168K.' },
    { q: 'How do DPA rounds affect sales?', a: 'DPA review commonly sits between security approval and signature. Extra rounds hold weighted pipeline in the negotiation stage, delay close dates, and increase forecast slippage. Pair this calculator with P8-1 Pipeline Value to quantify the revenue waiting behind legal review.' },
    { q: 'How does this pair with GDPR fine risk?', a: 'L-4 measures recurring legal-operations cost; L-1 GDPR Fine measures regulatory tail risk. Reducing negotiation effort must not remove processor safeguards required by GDPR Art. 28, so review savings and fine exposure should be assessed together.' },
    { q: "What is a Data Processing Agreement (DPA)?", a: "DPA = contract between data controller (you) and data processor (vendor) defining how personal data is handled. Required by GDPR Article 28. Includes: 1) Subject matter and duration, 2) Nature and purpose of processing, 3) Types of personal data, 4) Obligations of processor, 5) Sub-processor list, 6) Security measures, 7) Data subject rights, 8) Audit rights. Most enterprise vendors have standard DPA." },
    { q: "How much does a DPA cost?", a: "Standard DPA from enterprise vendor: free (Salesforce, AWS, Google). Custom DPA: $5-50K in legal fees. Most companies: 10-50 vendor DPAs to negotiate. Total legal cost: $50-500K for full portfolio. Cheaper alternative: GDPR-compliant contract templates ($500-5K). Best option: standardized template + light customization per vendor." },
    { q: "What should a DPA include?", a: "Must-have: 1) Processing scope, 2) Confidentiality, 3) Security measures, 4) Sub-processor list and approval, 5) Data subject rights assistance, 6) Breach notification (within 24-72 hours), 7) Audit rights, 8) Return/deletion at end, 9) Liability allocation. Optional: SCCs (Standard Contractual Clauses) for cross-border. Avoid: vague language, broad liability waivers, no audit rights." },
    { q: "How long does DPA negotiation take?", a: "Standard DPA (already signed): instant. Standard DPA with redlines: 1-4 weeks. Custom DPA: 4-12 weeks. Enterprise (Microsoft, Salesforce): 1-2 weeks typical. Most delay: security questionnaires, sub-processor lists, audit rights. Tips: 1) Use vendor's standard, 2) Limit redlines to high-risk items, 3) Pre-approve common terms. Avoid: 6-month negotiations." },
    { q: "What is the cost of non-compliance with DPA requirements?", a: "GDPR fines: €20M or 4% of revenue. CCPA: $2,500-7,500 per violation. Plus: customer trust loss, contract terminations, lawsuit risk. Average: 5-10% of revenue at risk. Most companies: 1-2% of revenue in compliance investment. ROI: 5-50x. Don't skip DPAs even for \"small\" vendors — all data processors need one." },
    { q: "What are Standard Contractual Clauses (SCCs)?", a: "SCCs = EU-approved data transfer mechanism for personal data leaving EU/EEA. Required for: US vendors storing EU data, post-Schrems II. Includes: 1) Transfer impact assessment, 2) Supplementary measures, 3) Data subject rights. Versions: 2021 SCCs (current). Most vendors: provide SCCs in DPA. Need: signed SCCs + TIA (Transfer Impact Assessment) + supplementary measures." },
    { q: "Should I have separate DPAs for each vendor?", a: "Yes, ideally. Or: 1) Master DPA + addenda per vendor, 2) Standard template with per-vendor security exhibits, 3) MSA + DPA combo. Most efficient: template with limited customization. Critical: list specific processing activities, sub-processors, security measures per vendor. Avoid: master agreement without per-vendor specifics (fails audit)." },
    { q: "How do I manage DPAs across many vendors?", a: "Tooling: 1) GRC platform (Vanta, Drata, OneTrust: $10-50K/year), 2) Vendor management system, 3) Spreadsheet (for SMBs). Process: 1) Inventory all vendors, 2) Categorize by data sensitivity, 3) Tier 1 (PII, payment): full DPA, 4) Tier 2 (operational): standard DPA, 5) Tier 3 (no PII): no DPA needed. Audit annually. Most teams: 50-200 vendor DPAs to manage." },
  ],
  howToUse: [
    'Enter the average number of DPAs reviewed each quarter.',
    'Enter average negotiation rounds per DPA, counted as external draft exchanges.',
    'Enter legal hours spent in each round across counsel and privacy stakeholders.',
    'Enter the fully loaded internal or external legal hourly rate in euros.',
    'Enter average substantive redlines per DPA; each adds 5% to base effort.',
    'Review annual cost, the 2-round template-first scenario, and the easiest path below €100K/year.',
  ],
  sources: [
    'https://www.fieldfisher.com/en/insights/data-processing-agreements',
    'https://gdpr-info.eu/art-28-gdpr/',
    'https://iapp.org/resources/article/data-processing-agreements/',
  ],
  engineKey: true,
};
registerEngine(engine);
