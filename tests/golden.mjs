// Golden tests - hand-computed expectations for the three models.
import assert from 'node:assert/strict';
import { isaDecision } from '../lib/isa.mjs';
import { figWindow, figClaimValue } from '../lib/fig.mjs';
import { screenHolding, screenPortfolio } from '../lib/pfic.mjs';

// --- ISA ---------------------------------------------------------------
// £100k, 2% yield => £2,000 divs; 3% realised => £3,000 gains, higher band, US 15%.
// UK 2026/27: div tax = (2000-500)*0.3575 = 536.25; CGT = (3000-3000)*0.24 = 0 => UK 536.25
// US: (2000+3000)*0.15 = 750. UK < US => full FTC absorbs UK, GIA total = 750 = ISA total.
// Benefit = 0 -> ISA not recommended at this size.
{
  const r = isaDecision({ balance: 100000, divYieldPct: 2, realisedGainPct: 3, ukBand: 'higher', usRate: 0.15 });
  assert.ok(Math.abs(r.ukTax - 536.25) < 0.01, `ukTax ${r.ukTax}`);
  assert.ok(Math.abs(r.usTax - 750) < 0.01);
  assert.ok(Math.abs(r.annualBenefit - 0) < 0.01);
  assert.equal(r.recommendISA, false);
  assert.ok(r.breakEvenBalance > 100000, 'break-even should exceed current balance');
}
// £500k same profile: divs 10k, gains 15k.
// UK 2026/27: (10000-500)*.3575=3396.25 + (15000-3000)*.24=2880 => 6276.25
// US: 25000*.15=3750. Benefit = 6276.25-3750 = 2526.25.
{
  const r = isaDecision({ balance: 500000, divYieldPct: 2, realisedGainPct: 3, ukBand: 'higher', usRate: 0.15 });
  assert.ok(Math.abs(r.annualBenefit - 2526.25) < 0.01, `benefit ${r.annualBenefit}`);
  assert.equal(r.recommendISA, true);
}
// US rate 0 (low income): benefit = full UK tax.
{
  const r = isaDecision({ balance: 500000, divYieldPct: 2, realisedGainPct: 3, ukBand: 'basic', usRate: 0 });
  assert.ok(Math.abs(r.annualBenefit - r.ukTax) < 0.01);
}

// --- FIG window --------------------------------------------------------
// HMRC's own example shape: residence from 2022-23 => only 2025-26 remains.
{
  const w = figWindow({ residenceStartYear: 2022, tenYearNonResident: true, currentYear: 2025 });
  assert.equal(w.years.length, 1);
  assert.equal(w.years[0].label, '2025–26');
}
// Arrival 2025-26 => full 4 years.
{
  const w = figWindow({ residenceStartYear: 2025, tenYearNonResident: true, currentYear: 2026 });
  assert.equal(w.years.length, 4);
  assert.equal(w.windowEnds, '2028–29');
}
// No 10-year non-residence => ineligible.
{
  const w = figWindow({ residenceStartYear: 2025, tenYearNonResident: false });
  assert.equal(w.eligible, false);
}

// --- FIG claim value ---------------------------------------------------
// UK income 90k (higher band), foreign divs 12k, interest 4k, gains 30k.
// Saved (2026/27): 12000*.3575=4290 + 4000*.40=1600 + (30000-3000)*.24=6480 => 12370
// ANI = 106000 > 100k => PA taper: 12570 - 3000 = 9570; PA cost = 9570*.40=3828.
// Net = 12370 - 3828 = 8542.
{
  const r = figClaimValue({ ukIncome: 90000, foreignDividends: 12000, foreignInterest: 4000, foreignGains: 30000 });
  assert.ok(Math.abs(r.ukTaxSavedByClaim - 12370) < 0.01, `saved ${r.ukTaxSavedByClaim}`);
  assert.ok(Math.abs(r.personalAllowanceLost - 9570) < 0.01, `pa ${r.personalAllowanceLost}`);
  assert.ok(Math.abs(r.netBenefit - 8542) < 0.01, `net ${r.netBenefit}`);
  assert.equal(r.recommendClaim, true);
}
// Small foreign income, modest UK income: claim not worth losing the PA.
// ukIncome 40k (basic), divs 1000: saved = 1000*.1075=107.5; PA cost=12570*.20=2514 => net<0
{
  const r = figClaimValue({ ukIncome: 40000, foreignDividends: 1000 });
  assert.equal(r.recommendClaim, false);
}

// --- PFIC --------------------------------------------------------------
// Gain 100k over 4 years, rates 37%, interest 8%.
// perYear=25000; current slice tax 9250 (no interest);
// k=1: 9250, interest 9250*.08=740; k=2: 9250, interest 9250*(1.08^2-1)=1539.40; k=3: 9250*(1.08^3-1)=2402.75...
// tax total = 37000; interest = 740+1539.40+2402.75 = 4682.15 (1.08^2=1.1664, 1.08^3=1.259712)
{
  const r = screenHolding({ name: 't', value: 200000, cost: 100000, yearsHeld: 4 });
  assert.ok(Math.abs(r.estTax - 37000) < 0.01);
  const expInterest = 9250 * 0.08 + 9250 * (1.08 ** 2 - 1) + 9250 * (1.08 ** 3 - 1);
  assert.ok(Math.abs(r.estInterest - expInterest) < 0.01, `interest ${r.estInterest} vs ${expInterest}`);
  assert.ok(Math.abs(r.ifUsFundLTCG - 20000) < 0.01);
}
// De minimis: single filer, £15k portfolio at 1.27 => $19,050 <= $25k.
{
  const p = screenPortfolio([{ name: 'x', value: 15000, cost: 14000, yearsHeld: 2 }], { filingJointly: false });
  assert.equal(p.deMinimis.withinDeMinimis, true);
}
// Joint threshold: £45k => $57,150 > $50k.
{
  const p = screenPortfolio([{ name: 'x', value: 45000, cost: 30000, yearsHeld: 5 }], { filingJointly: true });
  assert.equal(p.deMinimis.withinDeMinimis, false);
}

console.log('All golden tests passed.');
