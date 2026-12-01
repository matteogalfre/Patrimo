import { recentBuys } from '../activity';
import { duePlans, newPlanHandled, planIdFromLink, planLink, upcomingPlans } from '../plans';

const tx = (id, side, date, quantity, unitPrice, fees = 0, account = 'PEA') => ({ id, side, date: `${date}T12:00:00Z`, quantity, unitPrice, fees, account, currency: 'EUR' });

describe('derniers achats', () => {
  const list = [
    tx('a', 'buy', '2026-10-05', 2, 100, 1),
    tx('b', 'sell', '2026-11-20', 1, 120),
    tx('c', 'buy', '2026-11-05', 3, 50, 0, 'CTO'),
    tx('d', 'buy', '2026-09-05', 1, 0),
  ];

  test('achats seulement, du plus récent au plus ancien, frais compris', () => {
    const r = recentBuys(list);
    expect(r.map((x) => x.id)).toEqual(['c', 'a', 'd']);
    expect(r[1].total).toBe(201);
    expect(r[2].total).toBeNull();
  });

  test('filtre par enveloppe et limite', () => {
    expect(recentBuys(list, { account: 'PEA' }).map((x) => x.id)).toEqual(['a', 'd']);
    expect(recentBuys(list, { limit: 1 })).toHaveLength(1);
  });
});

describe('prochains DCA', () => {
  const plan = (id, day, handled = [], createdAt = '2026-11-15T12:00:00Z') => ({ id, day, active: true, handled, amount: 100, createdAt });

  test('prévient quelques jours avant, pas au-delà', () => {
    const today = new Date(2026, 11, 1);
    const r = upcomingPlans([plan('p5', 5), plan('p20', 20)], today);
    expect(r.map((p) => p.id)).toEqual(['p5']);
    expect(r[0].inDays).toBe(4);
  });

  test('un plan dû ou déjà traité ce mois-ci n’est pas annoncé', () => {
    const today = new Date(2026, 11, 6);
    expect(upcomingPlans([plan('p5', 5)], today)).toEqual([]);
    expect(upcomingPlans([plan('p8', 8, ['2026-12'])], today)).toEqual([]);
  });

  test('échéance du mois suivant, jour absent ramené à la fin du mois', () => {
    const r = upcomingPlans([plan('p2', 2, ['2026-11'])], new Date(2026, 10, 28));
    expect(r[0].date.getMonth()).toBe(11);
    expect(r[0].inDays).toBe(4);
    const feb = upcomingPlans([plan('p31', 31, ['2027-01'], '2027-01-31T12:00:00Z')], new Date(2027, 1, 25));
    expect(feb[0].date.getDate()).toBe(28);
  });
});

test('un plan le 31 est dû le dernier jour d’un mois court', () => {
  const p = { id: 'p31', day: 31, active: true, handled: [] };
  expect(duePlans([p], new Date(2026, 10, 30))).toHaveLength(1);
  expect(duePlans([p], new Date(2026, 10, 29))).toHaveLength(0);
});

describe('DCA en retard et nouveaux plans', () => {
  test('échéance du mois précédent non traitée : signalée en retard, avec son mois', () => {
    const p = { id: 'p28', day: 28, active: true, handled: ['2026-10'], createdAt: '2026-09-01T12:00:00Z' };
    const r = duePlans([p], new Date(2026, 11, 2));
    expect(r).toHaveLength(1);
    expect(r[0].late).toBe(true);
    expect(r[0].dueMonth).toBe('2026-11');
  });

  test('un plan créé après l’échéance du mois précédent n’est pas en retard', () => {
    const p = { id: 'p28', day: 28, active: true, handled: [], createdAt: '2026-11-30T12:00:00Z' };
    expect(duePlans([p], new Date(2026, 11, 2))).toEqual([]);
  });

  test('créé après son jour du mois : le mois compte comme traité', () => {
    expect(newPlanHandled(5, new Date(2026, 11, 20))).toEqual(['2026-12']);
    expect(newPlanHandled(25, new Date(2026, 11, 20))).toEqual([]);
  });
});

test('lien d’un plan aller-retour, autre lien ignoré', () => {
  expect(planIdFromLink(planLink('plan_a b'))).toBe('plan_a b');
  expect(planIdFromLink('patrimo://bank-callback?ref=1')).toBeNull();
});

test('plan réactivé après une pause : pas de retard réclamé', () => {
  // eslint-disable-next-line global-require
  const { resumeHandled } = require('../plans');
  const today = new Date(2026, 11, 10);
  const p = { id: 'p', day: 5, active: true, createdAt: '2026-01-01T12:00:00Z', handled: ['2026-09'] };
  const resumed = { ...p, handled: resumeHandled(p, today) };
  expect(resumed.handled).toEqual(['2026-09', '2026-11', '2026-12']);
  expect(duePlans([resumed], today)).toEqual([]);
});
