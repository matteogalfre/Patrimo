// Plusieurs comptes-titres : IBKR (le premier, `CTO`) et Bourse Direct (`CTO:bd`).
import { accountKind, accountName, accountOrder, accountsForType, isValidAccountForType, sortAccounts } from '../assets';
import { normalizeDividend, normalizeTransaction, parseBackup, buildBackup } from '../importers';
import { computePortfolio } from '../engine';
import { createFxConverter } from '../fx';
import { computeCtoTax, taxYears } from '../tax';
import { envelopeCash, envelopeOf, normalizeCashAccount } from '../cash';
import { ruleForInstitution, tariffsFor } from '../brokerFees';

const BD = 'CTO:bd';
const fx = createFxConverter({ base: 'EUR', latest: {}, history: {} });
const tx = (id, account, side, quantity, unitPrice, date) => normalizeTransaction({
  id, assetType: 'stock', symbol: 'AI.PA', account, side, quantity, unitPrice, currency: 'EUR', date,
});

describe('comptes', () => {
  test('type, validité et ordre', () => {
    expect(accountKind(BD)).toBe('CTO');
    expect(accountKind('PEA')).toBe('PEA');
    expect(isValidAccountForType(BD, 'stock')).toBe(true);
    expect(isValidAccountForType(BD, 'crypto')).toBe(false);
    expect(isValidAccountForType('CTO:', 'stock')).toBe(false);
    expect(isValidAccountForType('PEA:2', 'stock')).toBe(false);
    expect(accountOrder(['CTO', BD])).toEqual(['PEA', 'CTO', BD, 'CRYPTO', 'CASH']);
    expect(sortAccounts(['CRYPTO', BD, 'CTO', 'PEA'])).toEqual(['PEA', 'CTO', BD, 'CRYPTO']);
    expect(accountsForType('stock', ['CTO', BD])).toEqual(['PEA', 'CTO', BD]);
  });

  test('noms : simple avec un seul compte, avec le courtier à partir de deux', () => {
    const brokers = { CTO: 'Interactive Brokers', [BD]: 'Bourse Direct' };
    const brokerOf = (a) => brokers[a] || null;
    const base = 'Compte-titres';
    expect(accountName('CTO', { base, ctoAccounts: ['CTO'], brokerOf })).toBe(base);
    expect(accountName(BD, { base, ctoAccounts: ['CTO', BD], brokerOf })).toBe('Compte-titres Bourse Direct');
    expect(accountName('CTO:x', { base, ctoAccounts: ['CTO', 'CTO:x'], brokerOf })).toBe('Compte-titres 2');
    const same = () => 'Bourse Direct';
    expect(accountName(BD, { base, ctoAccounts: ['CTO', BD], brokerOf: same })).toBe('Compte-titres Bourse Direct 2');
  });
});

describe('la même action chez deux courtiers', () => {
  const transactions = [
    tx('1', 'CTO', 'buy', 10, 100, '2024-01-10'),
    tx('2', BD, 'buy', 10, 200, '2024-06-10'),
    tx('3', BD, 'sell', 5, 250, '2025-03-10'),
  ];
  const quotes = { 'stock:AI.PA': { price: 250, currency: 'EUR', changePct: 0 } };

  test('deux positions, chacune son prix de revient ; un seul actif au total', () => {
    const r = computePortfolio({ transactions, dividends: [], quotes, fx });
    const at = (acc) => r.positions.find((p) => p.account === acc);
    expect(at('CTO').quantity).toBe(10);
    expect(at('CTO').avgCost).toBeCloseTo(100);
    expect(at(BD).quantity).toBe(5);
    expect(at(BD).avgCost).toBeCloseTo(200);
    expect(Object.keys(r.totals.byAccount)).toEqual(['CTO', BD]);
    expect(r.totals.byAccount.CTO.value + r.totals.byAccount[BD].value).toBeCloseTo(r.totals.value);
    expect(r.assets).toHaveLength(1);
  });

  test('impôts : les deux comptes comptent, prix moyen par titre', () => {
    const r = computeCtoTax({ transactions, dividends: [{ account: BD, amount: 12, currency: 'EUR', date: '2025-05-01' }], fx, year: 2025 });
    expect(r.sales).toHaveLength(1);
    expect(r.sales[0].cost).toBeCloseTo(5 * 150);
    expect(r.dividends).toBe(12);
    expect(taxYears({ transactions })).toEqual([2025]);
  });
});

test('une sauvegarde garde le compte de chaque opération, dividende et espèces', () => {
  const cash = normalizeCashAccount({ id: 'c', name: 'Espèces', kind: 'ctoCash', envelope: BD, history: [{ date: '2026-01-01', balance: 300 }] });
  const dividend = normalizeDividend({ id: 'd', symbol: 'AI.PA', account: BD, amount: 5, date: '2025-05-01' });
  const json = JSON.parse(JSON.stringify(buildBackup({ transactions: [tx('2', BD, 'buy', 1, 10, '2024-06-10')], dividends: [dividend], cashAccounts: [cash], appVersion: 'x' })));
  const back = parseBackup(json);
  expect(back.transactions[0].account).toBe(BD);
  expect(back.dividends[0].account).toBe(BD);
  expect(envelopeOf(back.cashAccounts[0])).toBe(BD);
});

test('espèces : chacune dans son compte-titres', () => {
  const list = [{ kind: 'ctoCash', value: 100 }, { kind: 'ctoCash', envelope: BD, value: 300 }, { kind: 'livretA', envelope: BD, value: 5 }];
  expect(envelopeCash(list, 'CTO')).toBe(100);
  expect(envelopeCash(list, BD)).toBe(300);
});

test('frais : la grille du courtier s’applique au compte ajouté', () => {
  expect(ruleForInstitution('boursedirect', BD)).toEqual({ type: 'tariff', id: 'boursedirect' });
  expect(tariffsFor(BD, 'boursedirect')[0].id).toBe('boursedirect');
});
