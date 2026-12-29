import { toolFigures } from '../toolFigures';

const today = new Date('2026-12-15T12:00:00');
const asset = (symbol, value, extra = {}) => ({ assetId: `stock:${symbol}`, assetType: 'stock', symbol, name: symbol, isHeld: true, value, ...extra });
const budget = { incomes: [{ amount: 2000 }], groups: [{ kind: 'expense', items: [{ amount: 1200 }] }, { kind: 'invest', items: [{ amount: 500 }] }] };
const plan = (id, day, handled = []) => ({ id, day, active: true, amount: 100, handled, createdAt: '2026-12-01T12:00:00' });

test('rien de saisi : aucun chiffre', () => {
  expect(toolFigures({ today })).toEqual({
    budgetLeft: null, plansDue: 0, nextPlan: null, incomeYear: null, topCountry: null,
    targetGap: null, feesYear: null, goals: 0, homeEquity: null, profile: null,
  });
});

test('le reste du budget, sauf s’il est entièrement réparti', () => {
  expect(toolFigures({ today, budget }).budgetLeft).toBe(300);
  expect(toolFigures({ today, budget: { ...budget, incomes: [{ amount: 1700 }] } }).budgetLeft).toBeNull();
});

test('achats programmés : à saisir maintenant, sinon le prochain', () => {
  expect(toolFigures({ today, plans: [plan('a', 10), plan('b', 20)] }).plansDue).toBe(1);
  const next = toolFigures({ today, plans: [plan('a', 10, ['2026-12']), plan('b', 20)] });
  expect(next.plansDue).toBe(0);
  expect(next.nextPlan.getDate()).toBe(20);
});

test('revenus passifs avec les loyers, premier pays, valeur nette des biens', () => {
  const f = toolFigures({
    today,
    assets: [asset('AAA.PA', 900), asset('KO', 100)],
    income: { projected: 40 },
    realEstate: { rentNetMonthly: 10, equity: 5000, items: [{}] },
  });
  expect(f.incomeYear).toBe(160);
  expect(f.topCountry).toMatchObject({ key: 'FR' });
  expect(f.homeEquity).toBe(5000);
});

test('écart à la répartition cible, seulement s’il compte', () => {
  const base = { today, assets: [asset('AAA.PA', 700)], cash: { accounts: [] } };
  const totals = (stock, crypto) => ({ byClass: { stock: { value: stock }, crypto: { value: crypto } } });
  expect(toolFigures({ ...base, totals: totals(700, 300), targets: { stock: 90, crypto: 10, cash: 0 } }).targetGap).toBe(20);
  expect(toolFigures({ ...base, totals: totals(700, 300), targets: { stock: 72, crypto: 28, cash: 0 } }).targetGap).toBeNull();
  expect(toolFigures({ ...base, totals: totals(700, 300), targets: null }).targetGap).toBeNull();
});
