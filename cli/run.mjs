#!/usr/bin/env node
// Headless CLI for the US/UK tool suite (client-report standard: every report
// figure comes from a CLI run).
//
// Usage:
//   node cli/run.mjs isa  '{"balance":250000,"divYieldPct":2,"realisedGainPct":3,"ukBand":"higher","usRate":0.15}'
//   node cli/run.mjs fig-window '{"residenceStartYear":2025,"tenYearNonResident":true,"currentYear":2026}'
//   node cli/run.mjs fig-claim  '{"ukIncome":90000,"foreignDividends":12000,"foreignInterest":4000,"foreignGains":30000}'
//   node cli/run.mjs pfic '{"holdings":[{"name":"UK OEIC","value":180000,"cost":90000,"yearsHeld":12}],"filingJointly":true}'

import { isaDecision } from '../lib/isa.mjs';
import { figWindow, figClaimValue } from '../lib/fig.mjs';
import { screenPortfolio } from '../lib/pfic.mjs';

const [cmd, json] = process.argv.slice(2);
const USAGE = "Usage: node cli/run.mjs <isa|fig-window|fig-claim|pfic> '<json>'";

let arg = {};
if (json) {
  try {
    arg = JSON.parse(json);
  } catch (e) {
    console.error(`Malformed JSON argument: ${e.message}`);
    console.error(USAGE);
    process.exit(1);
  }
}

const out = {
  'isa': () => isaDecision(arg),
  'fig-window': () => figWindow(arg),
  'fig-claim': () => figClaimValue(arg),
  'pfic': () => screenPortfolio(Array.isArray(arg.holdings) ? arg.holdings : [], arg),
}[cmd];

if (!out) {
  console.error(`Unknown command: ${cmd ? `"${cmd}"` : '(none given)'}. Use: isa | fig-window | fig-claim | pfic`);
  console.error(USAGE);
  process.exit(1);
}
console.log(JSON.stringify(out(), null, 2));
