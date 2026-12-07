// Une seule règle par notion, la même dans tous les écrans.
import { DEFAULT_MONTHLY, householdNumbers } from '../budget';
import { envelopeCash, envelopeOf, splitCash, availableCash } from '../cash';
import { portfolioAssumptions } from '../independence';
import { reserveMonths } from '../profile';

describe('épargne mensuelle commune', () => {
  test('avec un budget : l’investi va aux placements, le reste aux comptes', () => {
    const budget = {
      incomes: [{ id: 'i', label: 'Salaire', amount: 3000 }],
      groups: [
        { id: 'e', kind: 'expense', label: 'Vie', items: [{ id: 'x', label: 'Loyer', amount: 2000 }] },
        { id: 'v', kind: 'invest', label: 'Placer', items: [{ id: 'y', label: 'ETF', amount: 400 }] },
      ],
    };
    const n = householdNumbers({ budget });
    expect(n.monthlyInvest).toBe(400);
    expect(n.monthlyKept).toBe(600);
  });

  test('sans budget : les plans, sinon l’épargne possible ; rien du tout donne null', () => {
    expect(householdNumbers({ plans: [{ active: true, amount: 150 }] }).monthlyInvest).toBe(150);
    expect(householdNumbers({ answers: { income: 2500, expenses: 2000 } }).monthlyInvest).toBe(500);
    expect(householdNumbers({}).monthlyInvest).toBeNull();
    expect(DEFAULT_MONTHLY).toBeGreaterThan(0);
  });
});

describe('liquidités : enveloppes et épargne salariale', () => {
  const accounts = [
    { id: 'a', kind: 'livretA', value: 5000 },
    { id: 'p', kind: 'peaCash', value: 2000 },
    { id: 'c', kind: 'ctoCash', value: 300 },
    { id: 'e', kind: 'pee', value: 10000 },
  ];
  test('espèces rangées dans leur enveloppe', () => {
    expect(envelopeOf(accounts[1])).toBe('PEA');
    expect(envelopeOf(accounts[0])).toBeNull();
    expect(envelopeCash(accounts, 'PEA')).toBe(2000);
    expect(envelopeCash(accounts, 'CTO')).toBe(300);
  });
  test('PEE avec les placements, espèces du CTO disponibles, pas celles du PEA', () => {
    expect(splitCash(accounts)).toEqual({ liquid: 7300, funds: 10000 });
    expect(availableCash(accounts)).toBe(5300);
  });
});

test('Indépendance : les livrets à leur taux réel quand il est donné', () => {
  const zero = portfolioAssumptions({ stock: 0, crypto: 0, cash: 1000 });
  const real = portfolioAssumptions({ stock: 0, crypto: 0, cash: 1000 }, { cashMu: 0.4 });
  expect(zero.mu).toBe(0);
  expect(real.mu).toBeCloseTo(0.4);
});

test('réserve conseillée : 3 mois sans questionnaire, plus pour des revenus irréguliers', () => {
  expect(reserveMonths(null)).toBe(3);
  expect(reserveMonths({ work: 'freelance' })).toBe(6);
});

test('origine des dépenses : le budget seulement s’il en compte', () => {
  const empty = { incomes: [{ id: 'i', label: 'Salaire', amount: 3000 }], groups: [] };
  expect(householdNumbers({ budget: empty, monthlyExpenses: 1500 }).expensesFrom).toBe('manual');
  expect(householdNumbers({ answers: { expenses: 1800 } }).expensesFrom).toBe('answers');
});
