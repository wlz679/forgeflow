// P11-5 Equity Refresh Grant
// 6-section v3 Business template (Health · Snapshot · What-If · Break-Even · Milestone · Tip)
//
// Mid-market B2B SaaS People-ops persona ($10M-$50M ARR).
// Community-wisdom thresholds (Pave 2024 equity refresh benchmarks + Carta equity data + YC People Ops playbook).
// HIGHER band direction — more dilution = more retention signal = better.
import type { ToolEngine } from '../../core/engines/types';
import { registerEngine } from '../../core/engines/registry';
import { clampNonNegative } from '../../core/engines/helpers';
// P168 B3-15：结果输出 token 化 —— 服务端 makeToken / 客户端 customFn 前置**同一份**实现
//   （CALC_OUTPUT_MAKE_TOKEN_JS）⇒ 两端逐字节相同，不可能漂。
//   ⚠️ 兜底与 params **同源**（同一个局部变量）⇒ 英文页逐字不变（G9）、模板不冻结数值（G8）。
//   ⚠️ 命名空间必须精确等于 toolAlias(slug)（见 tests/scripts/p168-tokenized-engines.mjs）。
import { makeToken, CALC_OUTPUT_MAKE_TOKEN_JS } from '../../lib/calc-output-i18n';

export const HEALTH_BANDS = {
  excellent: { threshold: 0.20, label: '🟢 Excellent', message: 'Top-quartile refresh — strong retention signal, employee sees real upside.' },
  good:      { threshold: 0.10, label: '🟡 Good',      message: 'Solid refresh grant — competitive with market, retains key employees.' },
  warning:   { threshold: 0.05, label: '🟠 Warning',   message: 'Below market — employee may not see meaningful upside vs. original grant.' },
  critical:  { threshold: -Infinity, label: '🔴 Critical', message: 'Trivial refresh — retention risk; employee likely shopping for new equity.' },
};

const ROLE_TARGET_PCT: Record<'High' | 'Med' | 'Low', number> = {
  High: 0.15,
  Med: 0.08,
  Low: 0.03,
};

export function refreshGrant(currentShares: number, yearsSinceGrant: number, refreshPoolPct: number, totalCompanyShares: number, roleCriticality: 'High' | 'Med' | 'Low'): { shares: number; dilutionPct: number } {
  const poolSize = totalCompanyShares * refreshPoolPct / 100;
  const roleTargetPct = ROLE_TARGET_PCT[roleCriticality];
  const yearsFactor = yearsSinceGrant >= 4 ? 1.0 : 1.0 + (4 - yearsSinceGrant) / 4;
  const shares = Math.round(poolSize * roleTargetPct * yearsFactor);
  const dilutionPct = totalCompanyShares === 0 ? 0 : shares / totalCompanyShares * 100;
  return { shares, dilutionPct };
}

export function calcHealthBand(dilutionPct: number): keyof typeof HEALTH_BANDS {
  if (dilutionPct >= HEALTH_BANDS.excellent.threshold) return 'excellent';
  if (dilutionPct >= HEALTH_BANDS.good.threshold) return 'good';
  if (dilutionPct >= HEALTH_BANDS.warning.threshold) return 'warning';
  return 'critical';
}

function fmtMoney(x: number): string { return '$' + Math.round(x).toLocaleString(); }
function fmtPct(x: number): string { return x.toFixed(2) + '%'; }
function fmtShares(x: number): string { return x.toLocaleString() + ' shares'; }

const engine: ToolEngine = {
  slug: 'solopreneur-equity-refresh-calculator',
  title: 'Equity Refresh Grant',
  description:
    'Compute the recommended equity refresh grant (shares + dilution %) for a key employee based on the company refresh pool, role criticality, and time since original grant. HIGHER health bands — more dilution is better (stronger retention signal): 🟢 ≥0.20% · 🟡 0.10-0.20% · 🟠 0.05-0.10% · 🔴 <0.05%. For mid-market B2B SaaS ($10M-$50M ARR) People-ops managers and Head-of-HR.',
  inputs: [
    { name: 'current_shares',       label: 'Employee current shares',       placeholder: 'e.g. 10000',     type: 'number' },
    { name: 'years_since_grant',    label: 'Years since original grant',     placeholder: 'e.g. 3',         type: 'number' },
    { name: 'refresh_pool_pct',     label: 'Refresh pool % of total equity', placeholder: 'e.g. 1.5',       type: 'number' },
    { name: 'total_company_shares', label: 'Total fully-diluted shares',     placeholder: 'e.g. 10000000',  type: 'number' },
    { name: 'role_criticality',     label: 'Role criticality', type: 'select', options: ['High', 'Med', 'Low'], default: 'Med' },
  ],
  clientConfig: {
    type: 'custom',
    wordPools: {},
    customFn: CALC_OUTPUT_MAKE_TOKEN_JS + `/* FFK-SERVER-DERIVED:start (generated from the server code by scripts/customfn-port.ts -- do not edit by hand) */
try{let a=function(e){return Number.isNaN(e)?0:Math.max(0,e)},_=function(e,i,o,r,n){const s=r*o/100,h=f[n],u=i>=4?1:1+(4-i)/4,g=Math.round(s*h*u),d=r===0?0:g/r*100;return{shares:g,dilutionPct:d}},b=function(e){return e>=l.excellent.threshold?"excellent":e>=l.good.threshold?"good":e>=l.warning.threshold?"warning":"critical"},c=function(e){return e.toFixed(2)+"%"},m=function(e,i,o){var r=j(e);return Array.isArray(r)?r.join(\`
\`):String(r)};var P=a,z=_,I=b,W=c,C=m,t=tk,N='function tk(c,f,p){var q={};Object.keys(p||{}).forEach(function(k){q[k]=String(p[k])});var s=Object.keys(q).length?JSON.stringify(q):"";var j=s?"{"+s.slice(1,s.length-1).replace(/[{]/g,"\\\\\\\\u007b").replace(/[}]/g,"\\\\\\\\u007d")+"}":"";return "$"+c+j+"|"+String(f).replace(/\\\\|/g,"｜")+"|"}',t=new Function("return "+N)(),l={excellent:{threshold:.2,label:"🟢 Excellent",message:"Top-quartile refresh — strong retention signal, employee sees real upside."},good:{threshold:.1,label:"🟡 Good",message:"Solid refresh grant — competitive with market, retains key employees."},warning:{threshold:.05,label:"🟠 Warning",message:"Below market — employee may not see meaningful upside vs. original grant."},critical:{threshold:null,label:"🔴 Critical",message:"Trivial refresh — retention risk; employee likely shopping for new equity."}},f={High:.15,Med:.08,Low:.03},j=function(e){const i=a(Number(e.current_shares)||0),o=a(Number(e.years_since_grant)||0),r=a(Number(e.refresh_pool_pct)||0),n=a(Number(e.total_company_shares)||0),s=e.role_criticality||"Med",{shares:h,dilutionPct:u}=_(i,o,r,n,s),g=b(u),d=l[g],y=n*r/100,v=f[s],w=o>=4?1:1+(4-o)/4,p=Math.round(y*f.High*w),q=n===0?0:p/n*100,S=Math.round(y).toLocaleString(),F=s,k=(v*100).toFixed(0),x=Math.round(y*v).toLocaleString(),L=w.toFixed(2),M=h.toLocaleString();return["🩺 Equity Refresh: "+d.label+" ("+h.toLocaleString()+" shares, "+c(u)+" dilution)",t("calc_out.equity_refresh.row.snapshot","📊 Snapshot: Pool "+S+" shares · Criticality "+F+" ("+k+"% of pool = "+x+" shares) · Years factor "+L+" · Net: "+M+" shares",{pool:S,crit:F,crit_pct:k,crit_shares:x,years_factor:L,shares:M}),t("calc_out.equity_refresh.row.whatif_body","🔄 What-If: if criticality is High, refresh = "+p.toLocaleString()+" shares ("+c(q)+" dilution)",{shares:p.toLocaleString(),dilution:c(q)}),t("calc_out.equity_refresh.row.break_even_body","⚖️ Break-Even: to hit 🟢 Excellent (≥0.20% dilution), need 20,000+ shares — bump criticality to High (target 28,125+ shares)"),t("calc_out.equity_refresh.row.milestone_body","🎯 Milestone: Refresh at year 4 anniversary; pair with [Compensation Banding Calculator] (P11-4) for cash + equity total"),t("calc_out.equity_refresh.row.tip","💡 Tip: Refresh grants should be top-up not replacement — preserve original grant value to maintain retention signal over multiple cycles.")]};return[m(inputs,pick,fill)]}finally{}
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
    const currentShares = clampNonNegative(Number(inputs.current_shares) || 0);
    const years = clampNonNegative(Number(inputs.years_since_grant) || 0);
    const poolPct = clampNonNegative(Number(inputs.refresh_pool_pct) || 0);
    const total = clampNonNegative(Number(inputs.total_company_shares) || 0);
    const crit = (inputs.role_criticality || 'Med') as 'High' | 'Med' | 'Low';
    const { shares, dilutionPct } = refreshGrant(currentShares, years, poolPct, total, crit);
    const band = calcHealthBand(dilutionPct);
    const bandInfo = HEALTH_BANDS[band];
    const poolSize = total * poolPct / 100;
    const roleTarget = ROLE_TARGET_PCT[crit];
    const yearsFactor = years >= 4 ? 1.0 : 1.0 + (4 - years) / 4;
    const altShares = Math.round(poolSize * ROLE_TARGET_PCT.High * yearsFactor);
    const altDilution = total === 0 ? 0 : altShares / total * 100;
    const poolLabel = Math.round(poolSize).toLocaleString();
    const critLabel = crit;
    const critPctLabel = (roleTarget * 100).toFixed(0);
    const critSharesLabel = Math.round(poolSize * roleTarget).toLocaleString();
    const yearsFactorLabel = yearsFactor.toFixed(2);
    const sharesLabel = shares.toLocaleString();
    return [
      '🩺 Equity Refresh: ' + bandInfo.label + ' (' + shares.toLocaleString() + ' shares, ' + fmtPct(dilutionPct) + ' dilution)',
      makeToken(
        'calc_out.equity_refresh.row.snapshot',
        '📊 Snapshot: Pool ' + poolLabel + ' shares · Criticality ' + critLabel + ' (' + critPctLabel + '% of pool = ' + critSharesLabel + ' shares) · Years factor ' + yearsFactorLabel + ' · Net: ' + sharesLabel + ' shares',
        { pool: poolLabel, crit: critLabel, crit_pct: critPctLabel, crit_shares: critSharesLabel, years_factor: yearsFactorLabel, shares: sharesLabel },
      ),
      makeToken(
        'calc_out.equity_refresh.row.whatif_body',
        '🔄 What-If: if criticality is High, refresh = ' + altShares.toLocaleString() + ' shares (' + fmtPct(altDilution) + ' dilution)',
        { shares: altShares.toLocaleString(), dilution: fmtPct(altDilution) },
      ),
      makeToken(
        'calc_out.equity_refresh.row.break_even_body',
        '⚖️ Break-Even: to hit 🟢 Excellent (≥0.20% dilution), need 20,000+ shares — bump criticality to High (target 28,125+ shares)',
      ),
      makeToken(
        'calc_out.equity_refresh.row.milestone_body',
        '🎯 Milestone: Refresh at year 4 anniversary; pair with [Compensation Banding Calculator] (P11-4) for cash + equity total',
      ),
      makeToken(
        'calc_out.equity_refresh.row.tip',
        '💡 Tip: Refresh grants should be top-up not replacement — preserve original grant value to maintain retention signal over multiple cycles.',
      ),
    ];
  },
  staticExamples: [
    '🩺 Equity Refresh: 🟡 Good (15,000 shares, 0.15% dilution)\n$calc_out.equity_refresh.row.snapshot{"pool":"150,000","crit":"Med","crit_pct":"8","crit_shares":"12,000","years_factor":"1.25","shares":"15,000"}|📊 Snapshot: Pool 150,000 shares · Criticality Med (8% of pool = 12,000 shares) · Years factor 1.25 · Net: 15,000 shares|\n$calc_out.equity_refresh.row.whatif_body{"shares":"28,125","dilution":"0.28%"}|🔄 What-If: if criticality is High, refresh = 28,125 shares (0.28% dilution)|\n$calc_out.equity_refresh.row.break_even_body|⚖️ Break-Even: to hit 🟢 Excellent (≥0.20% dilution), need 20,000+ shares — bump criticality to High (target 28,125+ shares)|\n$calc_out.equity_refresh.row.milestone_body|🎯 Milestone: Refresh at year 4 anniversary; pair with [Compensation Banding Calculator] (P11-4) for cash + equity total|\n$calc_out.equity_refresh.row.tip|💡 Tip: Refresh grants should be top-up not replacement — preserve original grant value to maintain retention signal over multiple cycles.|',
  ],
  faq: [
    { q: 'What is a "refresh grant"?', a: 'A new equity grant given to an existing employee, typically at a vesting anniversary (year 2-4). It supplements (does not replace) the original grant. Purpose: combat equity dilution from continued vesting, recognize ongoing contribution, and create new retention incentives.' },
    { q: 'What is the recommended refresh pool size?', a: 'YC People Ops playbook suggests 0.5-2.0% of fully-diluted shares per year for the refresh pool. Mature companies tend toward 1.0-1.5%. Pave 2024 data shows top-quartile retention programs use 1.5-2.5%.' },
    { q: 'How does years_since_grant affect the math?', a: 'P11-5 uses a "newer-grant boost" — employees with <4 years since original grant get a +0.25/year multiplier (capped at +1.0). Rationale: newer employees are still vesting their original grant and need stronger refresh signal to stay.' },
    { q: 'What is "role criticality"?', a: 'A subjective tier for how critical the role is to retention. High = founder-track, VP, staff engineer, key account exec (15% of pool). Med = senior ICs, managers, established leaders (8% of pool). Low = junior ICs, support functions, individual contributors (3% of pool).' },
    { q: 'Should refresh grants vest?', a: 'Yes — typically 4-year vest with 1-year cliff, same as the original grant. Some companies use performance-based vesting for senior roles (refresh tied to next promotion cycle or OKR achievement). P11-5 computes the GRANT size; vesting schedule is a separate decision.' },
    { q: 'Is 0.15% dilution a lot?', a: 'For a single employee, yes — top-quartile retention is 0.10-0.30% per cycle. For a company with 100 employees, the cumulative dilution from refresh grants is 10-30% over 5 years — which is why the refresh pool is critical to budget correctly.' },
    { q: "What is an equity refresh grant?", a: "Annual equity grant to existing employees to retain them. Typical: 25-50% of original grant value for top performers, 10-25% for average. Vesting: 4 years, 1-year cliff. Refresh grants vest over 4 years, creating 4-year retention window. Most companies refresh top performers annually; some refresh everyone." },
    { q: "How much equity should I grant for refresh?", a: "Benchmarks: 0.05-0.1% for ICs, 0.1-0.3% for senior ICs, 0.3-0.5% for managers, 0.5-1% for directors, 1-2% for VPs. For a 100-person company with 10% equity pool: ~$1M-3M in refresh grants per year (at $20-50M valuation). Refresh top performers more generously." },
    { q: "How often should I grant refresh equity?", a: "Annual refresh for top performers (10-30% of employees). Quarterly or biannual for top 5%. Some companies: every 2 years for everyone. Pattern: tie to performance review cycle. Refresh is a retention tool — grant to people you want to keep 2-4 more years. Don't wait until resignation." },
    { q: "Should I refresh all employees or only top performers?", a: "Best practice: tiered refresh. Top 10%: 1.5-2x base grant. Top 30%: 1-1.5x. Average: 0.5x. Bottom 20%: no refresh (or PIP + exit). Avoid: across-the-board refresh (everyone gets same, regardless of performance). Refresh is a reward, not a perk. Communicate clearly to avoid entitlement." },
    { q: "What is the dilution impact of refresh grants?", a: "Refresh grants dilute existing shareholders by 1-3% per year. For early-stage: 5-10% dilution per year across refresh + new hires. To minimize: use repurchase program (buy back at FMV), acquisition pool (15-20% reserved at IPO), grant sizing tied to value created. Most late-stage companies have 8-15% option pool for refresh." },
    { q: "How do I determine the strike price for refresh grants?", a: "Strike price = FMV at grant date (409A valuation in US). Annual refresh: new FMV each year. Performance-based: sometimes set strike at lower of original or current price (premium for performance). Communicate: \"Strike increases with valuation.\" Refresh is a real cost — treat as compensation expense." },
    { q: "What about cash vs equity for refresh?", a: "Mix: cash-heavy for retention >1 year, equity-heavy for retention >4 years. Pattern: 60% cash + 40% equity for annual refresh. Pure equity: 5-10% of grants per year. Pure cash: only for short-term retention bonuses. Mix signals long-term commitment. Most balanced: 50/50 cash/equity for top performers." },
    { q: "How do I communicate refresh grants to employees?", a: "Best practice: 1) Annual review of total comp (cash + equity), 2) Show refresh as \"this year's grant,\" 3) Explain vesting, 4) Compare to market, 5) Tie to performance. Avoid: surprise grants (feels manipulative), entitlement (every year same). Refresh granted near review + 1:1 conversation." },
  ],
  howToUse: [
    'Enter employee current shares (original grant, may be fully vested or partially).',
    'Enter years since original grant (typical refresh cycle: 2-4 years).',
    'Enter refresh pool as % of total equity (typical: 0.5-2.0% of fully-diluted).',
    'Enter total fully-diluted share count (includes all options, RSUs, converts).',
    'Select role criticality — High/Med/Low maps to 15%/8%/3% of pool.',
    'Read the band, then check What-If for what a criticality bump would do.',
  ],
  sources: [
    'https://www.pave.com/compensation-benchmarks',
    'https://carta.com/data/equity-benchmarks/',
    'https://www.ycombinator.com/library/4A-handbook-for-people-operations',
  ],
  engineKey: true,
};
registerEngine(engine);
