import { useMemo } from 'react';

import { usePlanning } from '../context/PlanningContext';
import { usePortfolio } from '../context/PortfolioContext';
import { useSettings } from '../context/SettingsContext';
import { toolFigures } from '../core/toolFigures';
import { formatPercent } from '../utils/formatters';

/**
 * Le chiffre affiché à droite de chaque outil : { [outil]: { text, alert } }.
 * Un outil sans rien d'utile à montrer n'est pas dans la liste.
 */
export const useToolValues = () => {
  const { t, locale, formatAmount } = useSettings();
  const { assets, transactions, fx, income, cash, totals, realEstate } = usePortfolio();
  const { budget, plans, goals, targets, fees, exposure, profile } = usePlanning();

  return useMemo(() => {
    const f = toolFigures({ assets, transactions, fx, income, cash, totals, realEstate, budget, plans, goals, targets, fees, exposure, profile });
    const money = (v) => formatAmount(v, { decimals: 0 });
    const out = {};
    if (f.budgetLeft !== null) out.budget = { text: t('tools.values.left', { amount: money(f.budgetLeft) }) };
    if (f.plansDue > 0) out.plans = { text: t('tools.values.due', { count: f.plansDue }), alert: true };
    else if (f.nextPlan) out.plans = { text: f.nextPlan.toLocaleDateString(locale, { day: 'numeric', month: 'short' }) };
    if (f.incomeYear !== null) out.income = { text: t('tools.values.perYear', { amount: money(f.incomeYear) }) };
    if (f.topCountry) out.diversification = { text: `${t(`countries.${f.topCountry.key}`)} ${formatPercent(f.topCountry.pct, { showSign: false, decimals: 0 })}` };
    if (f.targetGap !== null) out.rebalance = { text: t('tools.values.gap', { count: f.targetGap }) };
    if (f.feesYear !== null) out.fees = { text: t('tools.values.perYear', { amount: money(f.feesYear) }) };
    if (f.goals > 0) out.goals = { text: String(f.goals) };
    if (f.homeEquity !== null) out.wealth = { text: money(f.homeEquity) };
    if (f.profile) out.profile = { text: t(`profile.names.${f.profile}`) };
    return out;
  }, [assets, transactions, fx, income, cash, totals, realEstate, budget, plans, goals, targets, fees, exposure, profile, t, locale, formatAmount]);
};

export default useToolValues;
