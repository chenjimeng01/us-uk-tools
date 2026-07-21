// FIG (foreign income and gains) regime planner for US-to-UK movers.
//
// Source of rules: HMRC guidance "Check if you can claim the 4-year foreign
// income and gains regime" (gov.uk, fetched July 2026):
// - Qualifying new resident: UK resident under SRT, within first 4 years of UK
//   residence after >= 10 consecutive years of non-UK residence.
// - The 4 years run consecutively from the residence start year; no rollover;
//   temporary non-resident years still burn the clock.
// - A claim forfeits that year's personal allowance and CGT annual exempt
//   amount (and married/marriage/blind allowances - not modelled).
// - Claimable: foreign dividends, interest, overseas property profits,
//   wholly-foreign trade profits, foreign gains. NOT employment earnings (OWR).
// - Nothing accrued before 6 April 2025 is claimable.
//
// The planner answers two questions: (1) how many FIG years remain and which
// tax years they are; (2) for a given year, is claiming worth it after the
// lost allowances - and by how much.

export const UK = {
  personalAllowance: 12570,
  paTaperStart: 100000,     // PA tapers GBP 1 per GBP 2 above this
  cgtAllowance: 3000,
  // Simplified marginal bands for relief valuation (rUK, 2026/27; thresholds frozen):
  basicLimit: 50270,        // PA + basic band
  higherLimit: 125140,
  // Dividend basic/higher +2pp from 6 April 2026 (Autumn Budget 2025).
  divRates: { basic: 0.1075, higher: 0.3575, additional: 0.3935 },
  // Savings rates unchanged for 2026/27; a 2pp rise is legislated from April 2027.
  savingsRates: { basic: 0.20, higher: 0.40, additional: 0.45 },
  cgtRates: { basic: 0.18, higher: 0.24, additional: 0.24 },
  regimeStartYear: 2025,    // 2025-26
};

// Tax-year label helper: 2025 -> "2025-26"
export const yearLabel = y => `${y}–${String(y + 1).slice(2)}`;

export function figWindow({ residenceStartYear, tenYearNonResident, currentYear = 2026 }) {
  // residenceStartYear: first UK tax year of residence (e.g. 2025 for 2025-26)
  if (!tenYearNonResident) {
    return { eligible: false, reason: 'Requires at least 10 consecutive tax years of non-UK residence before arrival.', years: [] };
  }
  const first4 = [0, 1, 2, 3].map(i => residenceStartYear + i);
  const years = first4
    .filter(y => y >= UK.regimeStartYear)              // regime exists from 2025-26
    .map(y => ({ year: y, label: yearLabel(y), status: y < currentYear ? 'past' : (y === currentYear ? 'current' : 'future') }));
  return {
    eligible: years.length > 0,
    reason: years.length === 0 ? 'The first 4 years of residence all fall before 2025–26, so no FIG years remain.' : null,
    windowEnds: years.length > 0 ? yearLabel(first4[3]) : null,
    years,
  };
}

function band(income) {
  if (income <= UK.basicLimit) return 'basic';
  if (income <= UK.higherLimit) return 'higher';
  return 'additional';
}

export function figClaimValue(input) {
  const {
    ukIncome = 0,            // UK-source income (salary etc.) - taxed regardless, sets the marginal band
    foreignDividends = 0,
    foreignInterest = 0,
    foreignGains = 0,
  } = input;

  const totalIncomeNoClaim = ukIncome + foreignDividends + foreignInterest;
  const b = band(totalIncomeNoClaim);

  // UK tax on the foreign items if NOT claimed (top-slice at marginal band; simplified -
  // ignores savings/dividend nil bands to stay conservative-side for relief value).
  const taxIfNotClaimed =
    foreignDividends * UK.divRates[b] +
    foreignInterest * UK.savingsRates[b] +
    Math.max(0, foreignGains - UK.cgtAllowance) * UK.cgtRates[b];

  // Cost of claiming: lose PA (valued at marginal income-tax rate on UK income)
  // and CGT AEA (only costs anything if there are UK gains - assume none here; flagged).
  // PA may already be tapered away by total income including claimed FIG income
  // (claimed income still counts toward adjusted net income).
  const adjustedNetIncome = totalIncomeNoClaim; // claimed income still counts (HMRC guidance)
  const paAfterTaper = Math.max(0, UK.personalAllowance - Math.max(0, (adjustedNetIncome - UK.paTaperStart) / 2));
  const paValueRate = ukIncome > UK.basicLimit ? 0.40 : 0.20;
  const paCost = paAfterTaper * paValueRate;

  const net = taxIfNotClaimed - paCost;
  return {
    inputs: input,
    marginalBand: b,
    ukTaxSavedByClaim: taxIfNotClaimed,
    personalAllowanceLost: paAfterTaper,
    paCost,
    netBenefit: net,
    recommendClaim: net > 0,
    notes: [
      'Foreign employment earnings are NOT claimable under FIG (Overseas Workday Relief is separate).',
      'Nothing accrued before 6 April 2025 is claimable.',
      'US tax continues regardless - a claimed FIG year is a US-rates-only year, not a tax-free year.',
      'Claimed income still counts toward adjusted net income (child benefit / childcare eligibility).',
      'CGT annual exempt amount is also forfeited on a claim - material only if UK-situs gains exist that year.',
      'Simplified marginal-band model (rUK); dividend/savings nil bands ignored. Planning-level only - the SA claim itself is tax-panel work.',
    ],
  };
}
