import { computeIncome } from '../income';
import { createFxConverter } from '../fx';

const fx = createFxConverter({ base: 'EUR', latest: { USD: 0.9 }, history: { USD: { '2026-01-01': 0.8 } } });
const today = new Date('2026-11-03T12:00:00Z');
const div = (id, assetId, amount, date, currency = 'EUR') => ({ id, assetId, symbol: assetId.split(':')[1], amount, currency, date });

const dividends = [
  div('a', 'stock:XXX.PA', 7.5, '2026-04-20T09:00:00Z'),
  div('b', 'stock:XXX.PA', 5.5, '2025-12-08T09:00:00Z'),
  div('c', 'stock:YYY.PA', 3.2, '2025-07-15T09:00:00Z'),
  div('d', 'stock:AAPL', 10, '2026-02-01T09:00:00Z', 'USD'),
];
const positions = [
  { assetId: 'stock:XXX.PA', assetType: 'stock', isHeld: true, costBasis: 600, value: 500 },
  { assetId: 'stock:AAPL', assetType: 'stock', isHeld: false, costBasis: 0, value: 0 },
];

describe('revenus passifs', () => {
  const r = computeIncome({ dividends, fx, positions, cashYearlyInterest: 300, today });

  test('12 derniers mois, au taux de change du jour du versement', () => {
    expect(r.months).toHaveLength(12);
    expect(r.months[11].key).toBe('2026-11');
    expect(r.ttm).toBeCloseTo(7.5 + 5.5 + 8);
    expect(r.months.find((m) => m.key === '2026-04').total).toBe(7.5);
  });

  test('projection limitée aux actifs encore détenus, plus les intérêts', () => {
    expect(r.projectedDividends).toBeCloseTo(13);
    expect(r.projected).toBeCloseTo(313);
    expect(r.yieldOnCost).toBeCloseTo((13 / 600) * 100);
    expect(r.currentYield).toBeCloseTo((13 / 500) * 100);
  });

  test('totaux par année et par actif', () => {
    expect(r.years.map((y) => y.year)).toEqual([2025, 2026]);
    expect(r.byAsset[0].symbol).toBe('XXX.PA');
    expect(r.byAsset[0].count).toBe(2);
  });
});

describe('dividendes à venir', () => {
  const tx = (assetId, quantity, date, side = 'buy') => ({ assetId, account: 'PEA', side, quantity, date });
  const withAccount = (d) => ({ ...d, account: 'PEA', name: d.symbol });
  const list = [
    withAccount(div('a', 'stock:XXX.PA', 7.5, '2026-04-20T09:00:00Z')), // 5 actions à l'époque
    withAccount(div('b', 'stock:XXX.PA', 5.5, '2025-12-08T09:00:00Z')),
    withAccount(div('d', 'stock:AAPL', 10, '2026-02-01T09:00:00Z', 'USD')), // vendu depuis
    withAccount(div('e', 'stock:YYY.PA', 3.2, '2025-07-15T09:00:00Z')), // il y a plus d'un an
  ];
  const transactions = [
    tx('stock:XXX.PA', 5, '2025-01-10T12:00:00Z'),
    tx('stock:XXX.PA', 5, '2026-06-01T12:00:00Z'), // doublé après le versement d'avril
    tx('stock:AAPL', 2, '2025-01-10T12:00:00Z'),
    tx('stock:AAPL', 2, '2026-03-01T12:00:00Z', 'sell'),
    tx('stock:YYY.PA', 3, '2025-01-10T12:00:00Z'),
  ];

  test('un an après chaque versement, ajusté à la quantité détenue aujourd’hui', () => {
    const { items, months, total } = computeIncome({ dividends: list, transactions, fx, positions, today }).upcoming;
    expect(items.map((i) => [i.symbol, i.date.slice(0, 7)])).toEqual([['XXX.PA', '2026-12'], ['XXX.PA', '2027-04']]);
    expect(items[0].amount).toBeCloseTo(11, 6); // 5,5 pour 5 actions → 11 pour les 10 d'aujourd'hui
    expect(items[1].amount).toBeCloseTo(15, 6); // 7,5 pour 5 actions → 15 pour 10
    expect(total).toBeCloseTo(26, 6);
    expect(months).toHaveLength(12);
    expect(months[0].key).toBe('2026-11');
    expect(months.find((m) => m.key === '2027-04').total).toBeCloseTo(15, 6);
  });
});

describe('dividendes à confirmer', () => {
  const { dueDividends } = require('../income');
  const tx = (assetId, quantity, date) => ({ assetId, account: 'PEA', side: 'buy', quantity, date });
  const d = (id, assetId, amount, date) => ({ id, assetId, symbol: assetId.split(':')[1], name: assetId.split(':')[1], account: 'PEA', amount, currency: 'EUR', date });
  const transactions = [tx('stock:YYY.PA', 2, '2024-03-01T12:00:00Z'), tx('stock:XXX.PA', 1, '2023-09-01T12:00:00Z')];

  test('le versement de juillet 2026 manque : proposé, au même montant pour 2 actions', () => {
    const dividends = [d('a', 'stock:YYY.PA', 3.2, '2025-07-15T12:00:00Z'), d('b', 'stock:XXX.PA', 7.5, '2025-04-18T12:00:00Z'), d('c', 'stock:XXX.PA', 7.5, '2026-04-20T12:00:00Z')];
    const due = dueDividends({ dividends, transactions, fx, today: new Date('2026-08-10T12:00:00Z') });
    expect(due).toHaveLength(1);
    expect(due[0]).toMatchObject({ symbol: 'YYY.PA', amount: 3.2, key: 'stock:YYY.PA:2026-07' });
  });

  test('déjà saisi, écarté par l’utilisateur ou trop ancien : rien', () => {
    const base = [d('a', 'stock:YYY.PA', 3.2, '2025-07-15T12:00:00Z')];
    const today = new Date('2026-08-10T12:00:00Z');
    expect(dueDividends({ dividends: [...base, d('x', 'stock:YYY.PA', 3.2, '2026-07-14T12:00:00Z')], transactions, fx, today })).toEqual([]);
    expect(dueDividends({ dividends: base, transactions, fx, today, dismissed: ['stock:YYY.PA:2026-07'] })).toEqual([]);
    expect(dueDividends({ dividends: base, transactions, fx, today: new Date('2026-12-20T12:00:00Z') })).toEqual([]);
    // Le versement de juillet, toujours proposé début novembre.
    expect(dueDividends({ dividends: base, transactions, fx, today: new Date('2026-11-04T12:00:00Z') })).toHaveLength(1);
  });
});

describe('expectedDividend', () => {
  const { expectedDividend } = require('../income');
  const events = [{ date: '2025-05-26', amount: 4.2 }, { date: '2026-05-26', amount: 4.5 }];
  const sharesAt = (key) => (key >= '2026-01-01' ? 10 : 6);

  it('PEA : parts détenues la veille du détachement, net = brut', () => {
    const r = expectedDividend({ events, date: '2026-06-02', sharesAt, account: 'PEA', symbol: 'ZZZ.PA' });
    expect(r).toEqual({ exDate: '2026-05-26', perShare: 4.5, shares: 10, gross: 45, net: 45 });
  });

  it('compte-titres, société française : net après 31,4 % en 2026', () => {
    expect(expectedDividend({ events, date: '2026-06-02', sharesAt, account: 'CTO', symbol: 'ZZZ.PA' }).net).toBeCloseTo(30.87, 2);
    // Société étrangère : la retenue du pays n'est pas connue.
    expect(expectedDividend({ events, date: '2026-06-02', sharesAt, account: 'CTO', symbol: 'AAPL' }).net).toBeNull();
  });

  it('rien sans détachement récent ni parts', () => {
    expect(expectedDividend({ events, date: '2026-11-05', sharesAt, account: 'PEA', symbol: 'ZZZ.PA' })).toBeNull();
    expect(expectedDividend({ events, date: '2026-06-02', sharesAt: () => 0, account: 'PEA', symbol: 'ZZZ.PA' })).toBeNull();
  });
});

describe('dividendes publiés par le marché', () => {
  const { dueDividends, upcomingDividends } = require('../income');
  const now = new Date('2026-12-20T12:00:00');
  const tx = (symbol, account, quantity, date, side = 'buy') => ({ assetId: `stock:${symbol}`, symbol, name: symbol, account, side, quantity, date: `${date}T12:00:00` });
  const calendar = {
    'stock:AAA.PA': { currency: 'EUR', events: [{ date: '2025-10-01', amount: 1 }, { date: '2026-01-05', amount: 1 }, { date: '2026-04-01', amount: 1 }, { date: '2026-07-01', amount: 1 }, { date: '2026-10-01', amount: 2 }] },
    'stock:KO': { currency: 'USD', events: [{ date: '2026-11-30', amount: 0.5 }] },
    'stock:ACC.PA': { currency: 'EUR', events: [] },
  };
  const transactions = [
    tx('AAA.PA', 'CTO', 100, '2026-06-01'),
    tx('AAA.PA', 'PEA', 10, '2026-06-01'),
    tx('AAA.PA', 'PEA', 5, '2026-10-01'), // acheté le jour du détachement : trop tard
    tx('KO', 'CTO', 20, '2026-06-01'),
  ];
  const saved = (account, date, symbol = 'AAA.PA') => ({ id: date + account, assetId: `stock:${symbol}`, symbol, account, amount: 1, currency: 'EUR', date: `${date}T12:00:00` });
  const due = (extra) => dueDividends({ transactions, calendar, today: now, ...extra });

  test('proposé sans rien avoir saisi, parts de la veille, net par enveloppe', () => {
    expect(due().map((d) => [d.key, d.amount, d.isGross])).toEqual([
      ['stock:AAA.PA:CTO:2026-10-01', 137.2, false], // 200 brut moins 31,4 %
      ['stock:AAA.PA:PEA:2026-10-01', 20, false],
      ['stock:KO:CTO:2026-11-30', 10, true], // étranger : brut
    ]);
    expect(due({ abroad: true })[0].amount).toBe(174.4); // 200 brut moins 12,8 %
  });

  test('un dividende saisi ne couvre que son enveloppe et son détachement', () => {
    expect(due({ dividends: [saved('CTO', '2026-10-03')] }).map((d) => d.account)).toEqual(['PEA', 'CTO']);
    // Celui de juillet, versé en juillet, ne couvre pas octobre.
    expect(due({ dividends: [saved('CTO', '2026-07-03')] })).toHaveLength(3);
  });

  test('écarté, y compris avec l’ancienne clé au mois ; pas proposé dès le lendemain', () => {
    expect(due({ dismissed: ['stock:AAA.PA:CTO:2026-10-01'] })).toHaveLength(2);
    expect(due({ dismissed: ['stock:AAA.PA:2026-10'] }).map((d) => d.symbol)).toEqual(['KO']);
    const nextDay = dueDividends({ transactions, calendar, today: new Date('2026-10-02T12:00:00') });
    expect(nextDay.map((d) => d.exDate)).toEqual(['2026-07-01', '2026-07-01']);
  });

  test('« Pas encore » : caché une semaine, puis reproposé même au-delà de quatre mois', () => {
    const { snoozeUntil } = require('../income');
    const key = 'stock:AAA.PA:CTO:2026-10-01';
    const snoozed = { [key]: snoozeUntil(now) };
    expect(snoozed[key]).toBe('2026-12-27');
    expect(due({ snoozed }).map((d) => d.key)).not.toContain(key);
    expect(due({ snoozed, today: new Date('2026-12-26T23:00:00') }).map((d) => d.key)).not.toContain(key);
    expect(due({ snoozed, today: new Date('2026-12-27T00:30:00') }).map((d) => d.key)).toContain(key);
    // 140 jours après le détachement : seul celui qu'on attend encore reste.
    expect(due({ snoozed, today: new Date('2027-02-18T12:00:00') }).filter((d) => d.exDate === '2026-10-01').map((d) => d.key)).toEqual([key]);
  });

  test('mis de côté : écartés et reportés, avec de quoi les rétablir', () => {
    const { setAsideDividends } = require('../income');
    const args = {
      transactions, calendar, today: now,
      dismissed: ['stock:AAA.PA:2026-10'], // ancienne clé au mois
      snoozed: { 'stock:KO:CTO:2026-11-30': '2026-12-27' },
    };
    const aside = setAsideDividends(args);
    expect(aside.map((d) => [d.symbol, d.account, d.until])).toEqual([
      ['AAA.PA', 'CTO', null], ['AAA.PA', 'PEA', null], ['KO', 'CTO', '2026-12-27'],
    ]);
    const dismissed = args.dismissed.filter((k) => !aside[0].keys.includes(k));
    expect(due({ dismissed })).toHaveLength(3);
    // Une fois saisi, il n'est plus mis de côté.
    expect(setAsideDividends({ ...args, dividends: [saved('CTO', '2026-12-04', 'KO')] }).map((d) => d.symbol)).toEqual(['AAA.PA', 'AAA.PA']);
    expect(setAsideDividends({ transactions, calendar, today: now })).toEqual([]);
  });

  test('versé après le détachement suivant : il répond à celui d’où il a été saisi', () => {
    const later = { ...calendar, 'stock:AAA.PA': { currency: 'EUR', events: [...calendar['stock:AAA.PA'].events, { date: '2026-12-10', amount: 1 }] } };
    const late = saved('CTO', '2026-12-16');
    const cto = (dividends) => due({ calendar: later, dividends }).filter((d) => d.symbol === 'AAA.PA' && d.account === 'CTO').map((d) => d.exDate);
    expect(cto([late])).toEqual(['2026-10-01']);
    expect(cto([{ ...late, exDate: '2026-10-01' }])).toEqual(['2026-12-10']);
  });

  test('à venir : quatre versements par an, jamais comptés deux fois', () => {
    const r = upcomingDividends({ transactions, calendar, fx, today: now, dividends: [saved('CTO', '2026-10-03')] });
    const cto = r.items.filter((i) => i.account === 'CTO' && i.symbol === 'AAA.PA');
    expect(cto.map((i) => i.date.slice(0, 7))).toEqual(['2027-01', '2027-04', '2027-07', '2027-10']);
    expect(cto.reduce((s, i) => s + i.amount, 0)).toBeCloseTo(500 * 0.686, 2);
    expect(r.items.find((i) => i.symbol === 'KO').amount).toBeCloseTo(9); // 10 $ à 0,90
  });

  test('versement un peu en retard sur l’an dernier : il compte encore, une seule fois', () => {
    const late = { 'stock:AAA.PA': { currency: 'EUR', events: [{ date: '2025-12-12', amount: 1 }] } };
    const one = upcomingDividends({ transactions, calendar: late, fx, today: now });
    expect(one.items.filter((i) => i.account === 'PEA')).toHaveLength(1);
    late['stock:AAA.PA'].events.push({ date: '2026-12-15', amount: 1 });
    const both = upcomingDividends({ transactions, calendar: late, fx, today: now }).items.filter((i) => i.account === 'PEA');
    expect(both.map((i) => i.date.slice(0, 10))).toEqual(['2027-12-15']);
  });

  test('titre muet côté marché : les dividendes saisis servent encore', () => {
    const list = [tx('ACC.PA', 'PEA', 4, '2025-01-01')];
    const r = upcomingDividends({ transactions: list, calendar, fx, today: now, dividends: [{ ...saved('PEA', '2026-03-01', 'ACC.PA'), amount: 8 }] });
    expect(r.total).toBeCloseTo(8);
  });
});
