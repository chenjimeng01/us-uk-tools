// ISA decision model for US-connected UK residents.
//
// Core insight (documented in the US/UK proposition): the IRS ignores the ISA
// wrapper, so both ISA and GIA income is US-taxable. In a GIA, UK tax paid
// generates foreign tax credit (passive basket) against the US tax on the same
// income; in an ISA there is no UK tax and therefore no credit. With full FTC
// utilisation the annual ISA benefit reduces to:
//
//   benefit = max(0, UK tax on the income - creditable US tax on the income)
//
// NIIT (3.8%) is not creditable either way, so it cancels in the comparison.
// Assumptions surfaced in `notes`: full FTC utilisation, no carryover effects,
// compliant holdings only (individual securities/cash - no PFICs in either
// account), allowances position as stated by the user.

export const UK = {
  divAllowance: 500,
  cgtAllowance: 3000,
  // 2026/27: dividend basic/higher rates rose 2pp from 6 April 2026
  // (Autumn Budget 2025); additional rate unchanged.
  divRates: { basic: 0.1075, higher: 0.3575, additional: 0.3935 },
  cgtRates: { basic: 0.18, higher: 0.24, additional: 0.24 },
};

export const US = {
  qualifiedDivLTCG: { r0: 0, r15: 0.15, r20: 0.20 },
};

function core(input, balance) {
  const { divYieldPct, realisedGainPct, ukBand, usRate, allowancesUsedElsewhere = false } = input;
  const divs = balance * divYieldPct / 100;
  const gains = balance * realisedGainPct / 100;
  const divAllow = allowancesUsedElsewhere ? 0 : UK.divAllowance;
  const cgtAllow = allowancesUsedElsewhere ? 0 : UK.cgtAllowance;
  const ukDivTax = Math.max(0, divs - divAllow) * UK.divRates[ukBand];
  const ukCgt = Math.max(0, gains - cgtAllow) * UK.cgtRates[ukBand];
  const ukTax = ukDivTax + ukCgt;
  // Creditable US tax on the same income (qualified dividends + LTCG), ex-NIIT.
  const usTax = (divs + gains) * usRate;
  // GIA total = UK tax + residual US after FTC; ISA total = full US tax.
  const giaTotal = ukTax + Math.max(0, usTax - ukTax);
  const isaTotal = usTax;
  return { divs, gains, ukDivTax, ukCgt, ukTax, usTax, giaTotal, isaTotal, annualBenefit: giaTotal - isaTotal };
}

export function isaDecision(input) {
  const { balance } = input;
  const r = core(input, balance);

  // Break-even balance: smallest balance where benefit > 0, found by bisection
  // (dividends and gains cross their allowances at different balances).
  const test = b => core(input, b).annualBenefit;
  let breakEven = null;
  let lo = 0, hi = 50_000_000;
  if (test(hi) > 0) {
    for (let i = 0; i < 60; i++) {
      const mid = (lo + hi) / 2;
      if (test(mid) > 0) hi = mid; else lo = mid;
    }
    breakEven = Math.round(hi);
  }

  return {
    inputs: input,
    ...r,
    recommendISA: r.annualBenefit > 0,
    breakEvenBalance: breakEven,
    notes: [
      'Model assumes full US foreign-tax-credit utilisation in the passive basket with no carryover effects.',
      'NIIT (3.8%) is excluded: it is not FTC-creditable and applies equally in both accounts.',
      'Assumes US-compliant holdings only (individual securities/cash) in both accounts - UK pooled funds are PFICs and out of scope.',
      'US ETFs are not currently purchasable in an ISA via mainstream UK brokers; ISA holdings are limited to individual securities and cash.',
      'UK allowances/rates: 2026/27 (dividend allowance GBP 500, CGT AEA GBP 3,000; dividend rates 10.75%/35.75%/39.35% from 6 April 2026).',
    ],
  };
}
