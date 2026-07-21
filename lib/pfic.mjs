// PFIC exposure screener - indicative section 1291 cost estimator.
//
// Sources: IRS Form 8621 instructions (definition tests, de minimis thresholds,
// excess-distribution rules). The estimate implements the widely-documented
// default computation shape: the ENTIRE disposition gain is an excess
// distribution, allocated ratably over the holding period; the current-year
// slice is ordinary income; prior-PFIC-year slices are taxed at the highest
// ordinary rate for those years plus an interest charge on the deferred tax.
//
// This is a TRIAGE tool: it sizes the problem so remediation can be planned.
// The filing computation (actual Form 8621) is always specialist work; real
// results differ with distribution history, rate tables per year, and the
// interest-rate series.

export const DEFAULTS = {
  topOrdinaryRate: 0.37,     // highest US ordinary rate applied to throwback years
  currentOrdinaryRate: 0.37, // rate on the current-year slice (user's marginal)
  interestRate: 0.08,        // IRS underpayment rate approximation, compounded annually
  ltcgRate: 0.20,            // comparison: rate if the fund were US-domiciled & long-term
  deMinimisSingle: 25000,    // USD, aggregate year-end value (Form 8621 Part I relief)
  deMinimisJoint: 50000,
};

export function screenHolding(h, opts = {}) {
  const cfg = { ...DEFAULTS, ...opts };
  const { name = '', value = 0, cost = 0, yearsHeld = 1 } = h;
  const gain = Math.max(0, value - cost);
  const n = Math.max(1, Math.round(yearsHeld));
  const perYear = gain / n;

  // Current-year slice: ordinary income, no interest.
  let tax = perYear * cfg.currentOrdinaryRate;
  let interest = 0;

  // Prior-year slices: top rate + compound interest from that year to now.
  for (let k = 1; k < n; k++) {          // k years ago
    const t = perYear * cfg.topOrdinaryRate;
    tax += t;
    interest += t * (Math.pow(1 + cfg.interestRate, k) - 1);
  }

  const totalCost = tax + interest;
  const ifCompliant = gain * cfg.ltcgRate;
  return {
    name, value, cost, gain, yearsHeld: n,
    estTax: tax, estInterest: interest, estTotal: totalCost,
    effectiveRate: gain > 0 ? totalCost / gain : 0,
    ifUsFundLTCG: ifCompliant,
    pficPenalty: totalCost - ifCompliant,
  };
}

export function screenPortfolio(holdings, { filingJointly = false, usdPerGbp = 1.27, ...opts } = {}) {
  const rows = holdings.map(h => screenHolding(h, opts));
  const totalValueGBP = rows.reduce((s, r) => s + r.value, 0);
  const totalValueUSD = totalValueGBP * usdPerGbp;
  const threshold = filingJointly ? DEFAULTS.deMinimisJoint : DEFAULTS.deMinimisSingle;
  return {
    rows,
    totals: {
      value: totalValueGBP,
      gain: rows.reduce((s, r) => s + r.gain, 0),
      estTotal: rows.reduce((s, r) => s + r.estTotal, 0),
      ifUsFundLTCG: rows.reduce((s, r) => s + r.ifUsFundLTCG, 0),
      pficPenalty: rows.reduce((s, r) => s + r.pficPenalty, 0),
    },
    deMinimis: {
      thresholdUSD: threshold,
      aggregateUSD: totalValueUSD,
      withinDeMinimis: totalValueUSD <= threshold,
      note: 'De minimis relieves Form 8621 Part I in a year with no distributions or gains - it is filing relief, not tax relief.',
    },
    notes: [
      'Indicative estimate only: flat top rate and interest rate applied; real Form 8621 computations use per-year rate tables, actual distribution history and the IRS interest-rate series.',
      'Assumes disposal today with the entire gain treated as an excess distribution (default section 1291 treatment, no QEF/MTM election).',
      'Screening assumption: every non-US pooled fund (OEIC, unit trust, UCITS ETF, investment trust) is a PFIC unless a specialist confirms otherwise.',
      'Filing computations and elections are tax-adviser work; this tool sizes and sequences the remediation only.',
    ],
  };
}
