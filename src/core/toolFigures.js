/**
 * Les chiffres clés des outils, pour l'onglet Outils (fonction pure). Chaque
 * chiffre est celui que l'outil met lui-même en avant ; null s'il n'y a rien
 * à montrer.
 */

import { budgetTotals } from './budget';
import { splitCash } from './cash';
import { computeExposure } from './exposure';
import { effectiveTers, scanFees } from './fees';
import { duePlans, upcomingPlans } from './plans';
import { scoreProfile } from './profile';
import { allocationPct, BUCKETS, targetsValid } from './rebalance';

// En dessous, un écart à la répartition cible ne mérite pas d'attention.
const MIN_GAP = 5;
const rounded = (v) => (Math.round(v) > 0 ? v : null);

/** Plus grand écart à la répartition cible, en points, ou null. */
const targetGap = ({ targets, totals, cash }) => {
  if (!targetsValid(targets)) return null;
  const { liquid, funds } = splitCash(cash?.accounts);
  const current = allocationPct({
    stock: (totals?.byClass?.stock?.value || 0) + funds,
    crypto: totals?.byClass?.crypto?.value || 0,
    cash: liquid,
  });
  const gap = Math.round(Math.max(...BUCKETS.map((b) => Math.abs((current[b] || 0) - (targets[b] || 0)))));
  return gap >= MIN_GAP ? gap : null;
};

export const toolFigures = ({
  assets = [], transactions = [], fx, income, cash, totals, realEstate,
  budget, plans = [], goals = [], targets, fees = {}, exposure = {}, profile, today = new Date(),
}) => {
  const held = assets.filter((a) => a.isHeld);
  const country = computeExposure(held, exposure).countries.find((c) => c.key !== 'OTHER');
  return {
    budgetLeft: budget ? rounded(budgetTotals(budget).available) : null,
    plansDue: duePlans(plans, today).length,
    nextPlan: upcomingPlans(plans, today, 31)[0]?.date || null,
    // Dividendes, intérêts et loyers nets, comme dans Revenus passifs.
    incomeYear: rounded((income?.projected || 0) + (realEstate?.rentNetMonthly || 0) * 12),
    topCountry: country && country.pct >= 1 ? { key: country.key, pct: country.pct } : null,
    targetGap: held.length || cash?.accounts?.length ? targetGap({ targets, totals, cash }) : null,
    feesYear: rounded(scanFees({ assets: held, fees: effectiveTers(fees), transactions, fx, today }).yearly),
    goals: goals.length,
    homeEquity: realEstate?.items?.length ? realEstate.equity : null,
    profile: profile?.answers ? scoreProfile(profile.answers).profile || null : null,
  };
};
