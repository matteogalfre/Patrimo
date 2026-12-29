/**
 * Revenus passifs : dividendes reçus et intérêts estimés des livrets
 * (fonctions pures).
 *
 * La projection sur 12 mois suppose que les actifs encore détenus versent les
 * mêmes dividendes que sur les 12 derniers mois : c'est une estimation, pas
 * une promesse, et l'écran le dit.
 *
 * `calendar` : dividendes par action publiés par le marché, à leur date de
 * détachement ({ [assetId]: { currency, events: [{ date, amount }] } }). Ils
 * priment sur les dividendes saisis, qui ne servent que pour un titre dont le
 * marché ne dit rien.
 */

import { ASSET_TYPES } from './assets';
import { netDividend } from './taxRates';
import { formatDateKey } from '../utils/formatters';

const DAY = 24 * 60 * 60 * 1000;

const monthKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
const DUST = 1e-9;

/** Quantité détenue d'un actif dans une enveloppe à une date. */
const quantityAt = (transactions, assetId, account, time) => transactions.reduce((q, tx) => {
  if (tx.assetId !== assetId || tx.account !== account || new Date(tx.date).getTime() > time) return q;
  const n = Math.abs(Number(tx.quantity) || 0);
  return q + (tx.side === 'sell' ? -n : n);
}, 0);

const eventsOf = (calendar, assetId) => calendar?.[assetId]?.events || [];
const noon = (dateKey) => new Date(`${dateKey}T12:00:00`).getTime();
/** Dernier instant de la veille : il faut avoir l'action avant le détachement. */
const eveOf = (dateKey) => new Date(`${dateKey}T00:00:00`).getTime() - 1;

/** Titres du calendrier, par enveloppe où ils ont eu des opérations. */
const calendarHoldings = (calendar, transactions) => {
  const map = new Map();
  transactions.forEach((tx) => {
    if (eventsOf(calendar, tx.assetId).length) {
      map.set(`${tx.assetId}|${tx.account}`, { assetId: tx.assetId, account: tx.account, symbol: tx.symbol, name: tx.name || tx.symbol });
    }
  });
  return [...map.values()];
};

// Écart admis d'une année sur l'autre pour un même versement.
const DRIFT = 20 * DAY;

/**
 * Dividendes attendus sur les 12 prochains mois. Chaque versement des 12
 * derniers mois d'un titre encore détenu revient un an plus tard, pour la
 * quantité détenue aujourd'hui. Les sociétés versent en général aux mêmes
 * périodes d'une année sur l'autre ; le montant, lui, peut changer : c'est
 * une estimation, nette quand la retenue est connue.
 *
 * @returns {{items: object[], months: Array<{key: string, month: number, year: number, total: number}>, total: number}}
 */
export const upcomingDividends = ({ dividends = [], transactions = [], calendar = {}, abroad = false, fx, today = new Date() }) => {
  const now = today.getTime();
  const yearAgo = now - 365 * DAY;
  const items = [];

  calendarHoldings(calendar, transactions).forEach(({ assetId, account, symbol, name }) => {
    const shares = quantityAt(transactions, assetId, account, now);
    if (shares <= DUST) return;
    const { currency } = calendar[assetId];
    const past = eventsOf(calendar, assetId).filter((e) => noon(e.date) <= now);
    past.forEach((e) => {
      // Un peu plus d'un an : le versement de cette année a pris du retard.
      if (noon(e.date) <= yearAgo - DRIFT) return;
      const next = new Date(noon(e.date));
      next.setFullYear(next.getFullYear() + 1);
      // Celui de cette année est déjà détaché : c'est lui qui reviendra.
      if (past.some((x) => Math.abs(noon(x.date) - next.getTime()) <= DRIFT)) return;
      const date = new Date(Math.max(next.getTime(), now));
      const gross = shares * e.amount;
      const net = netDividend({ gross, account, symbol, year: date.getFullYear(), abroad });
      items.push({ assetId, symbol, name, account, date: date.toISOString(), amount: (net ?? gross) * (fx.now(currency) || 0), basedOn: e.date });
    });
  });

  dividends.forEach((d) => {
    const time = new Date(d.date).getTime();
    if (!d.assetId || eventsOf(calendar, d.assetId).length || time <= yearAgo || time > now) return;
    const current = quantityAt(transactions, d.assetId, d.account, now);
    if (current <= DUST) return;
    const then = quantityAt(transactions, d.assetId, d.account, time);
    const ratio = then > DUST ? current / then : 1;
    const next = new Date(time);
    next.setFullYear(next.getFullYear() + 1);
    const rate = fx.now(d.currency) || 0;
    items.push({
      assetId: d.assetId,
      symbol: d.symbol,
      name: d.name || d.symbol,
      account: d.account,
      date: next.toISOString(),
      amount: d.amount * ratio * rate,
      basedOn: d.date,
    });
  });
  items.sort((a, b) => (a.date < b.date ? -1 : 1));

  // Les 12 prochains mois, mois en cours compris, même vides.
  const months = [];
  for (let i = 0; i < 12; i += 1) {
    const d = new Date(today.getFullYear(), today.getMonth() + i, 1);
    months.push({ key: monthKey(d), month: d.getMonth(), year: d.getFullYear(), total: 0 });
  }
  const index = new Map(months.map((m, i) => [m.key, i]));
  items.forEach((it) => {
    const i = index.get(monthKey(new Date(it.date)));
    if (i !== undefined) months[i].total += it.amount;
  });
  return { items, months, total: items.reduce((s, it) => s + it.amount, 0) };
};

/**
 * @param {object} params
 * @param {object[]} params.dividends
 * @param {{at: Function}} params.fx
 * @param {object[]} params.positions - positions calculées par le moteur
 * @param {number} [params.cashYearlyInterest] - intérêts annuels estimés des livrets
 * @param {object} [params.calendar] - dividendes publiés par le marché (voir en tête)
 * @param {boolean} [params.abroad] - non-résident fiscal français
 * @param {Date} [params.today]
 */
export const computeIncome = ({ dividends = [], transactions = null, calendar = {}, abroad = false, fx, positions = [], cashYearlyInterest = 0, today = new Date() }) => {
  const yearAgo = today.getTime() - 365 * DAY;
  const held = new Set(positions.filter((p) => p.isHeld).map((p) => p.assetId));

  const list = dividends
    .map((d) => ({ ...d, value: d.amount * (fx.at(d.currency, d.date) || 0), time: new Date(d.date).getTime() }))
    .sort((a, b) => a.time - b.time);

  // Douze derniers mois, mois en cours compris, même vides.
  const months = [];
  for (let i = 11; i >= 0; i -= 1) {
    const d = new Date(today.getFullYear(), today.getMonth() - i, 1);
    months.push({ key: monthKey(d), month: d.getMonth(), year: d.getFullYear(), total: 0 });
  }
  const monthIndex = new Map(months.map((m, i) => [m.key, i]));

  const years = new Map();
  const assets = new Map();
  let ttm = 0;
  let ttmHeld = 0;
  let total = 0;

  list.forEach((d) => {
    const date = new Date(d.time);
    total += d.value;
    const mi = monthIndex.get(monthKey(date));
    if (mi !== undefined) months[mi].total += d.value;
    years.set(date.getFullYear(), (years.get(date.getFullYear()) || 0) + d.value);
    if (d.time > yearAgo) {
      ttm += d.value;
      if (held.has(d.assetId)) ttmHeld += d.value;
    }
    const key = d.assetId || `orphan:${d.symbol || '?'}`;
    if (!assets.has(key)) {
      assets.set(key, { assetId: d.assetId, symbol: d.symbol, name: d.name || d.symbol, total: 0, count: 0, last: null });
    }
    const a = assets.get(key);
    a.total += d.value;
    a.count += 1;
    a.last = d.date;
  });

  // Avec les opérations, la projection suit les quantités détenues aujourd'hui.
  const upcoming = transactions ? upcomingDividends({ dividends, transactions, calendar, abroad, fx, today }) : null;
  const projectedDividends = upcoming ? upcoming.total : ttmHeld;

  const stocks = positions.filter((p) => p.isHeld && p.assetType === ASSET_TYPES.STOCK);
  const stockCost = stocks.reduce((s, p) => s + p.costBasis, 0);
  const stockValue = stocks.reduce((s, p) => s + p.value, 0);

  return {
    total,
    ttm,
    months,
    years: [...years.entries()].sort((a, b) => a[0] - b[0]).map(([year, value]) => ({ year, total: value })),
    byAsset: [...assets.values()].sort((a, b) => b.total - a.total),
    yieldOnCost: stockCost > 0 ? (projectedDividends / stockCost) * 100 : 0,
    currentYield: stockValue > 0 ? (projectedDividends / stockValue) * 100 : 0,
    upcoming,
    projectedDividends,
    projectedInterest: cashYearlyInterest,
    projected: projectedDividends + cashYearlyInterest,
  };
};

const DUE_WINDOW = 120 * DAY;
// Le versement suit le détachement de deux jours ouvrés en Europe, plus ailleurs.
const PAYMENT_DELAY = 3 * DAY;
// Au-delà, un dividende saisi ne correspond plus à ce détachement.
const PAYMENT_MAX = 75 * DAY;

const SNOOZE_DAYS = 7;

/** « Pas encore » : jour (AAAA-MM-JJ) où reproposer le dividende. */
export const snoozeUntil = (today = new Date()) => {
  const d = new Date(today);
  d.setDate(d.getDate() + SNOOZE_DAYS);
  return formatDateKey(d);
};
const isSnoozed = (snoozed, key, now) => !!snoozed[key] && formatDateKey(new Date(now)) < snoozed[key];
/** Un dividende reporté est attendu : on le propose deux fois plus longtemps. */
const dueWindow = (snoozed, key) => (snoozed[key] ? 2 * DUE_WINDOW : DUE_WINDOW);

/** Détachements récents d'un titre détenu la veille, sans dividende saisi en face. */
const dueFromCalendar = ({ dividends, transactions, calendar, abroad, now, dismissed, snoozed }) => {
  const out = [];
  calendarHoldings(calendar, transactions).forEach(({ assetId, account, symbol, name }) => {
    const events = eventsOf(calendar, assetId);
    // Un dividende saisi depuis la carte garde son détachement ; les autres
    // répondent au dernier qui les précède.
    const entered = new Set(dividends.filter((d) => d.assetId === assetId && (!d.account || d.account === account)).map((d) => {
      if (d.exDate && events.some((e) => e.date === d.exDate)) return d.exDate;
      const time = new Date(d.date).getTime();
      const before = events.filter((e) => noon(e.date) <= time + PAYMENT_DELAY && time - noon(e.date) <= PAYMENT_MAX);
      return before.reduce((last, e) => (!last || e.date > last ? e.date : last), null);
    }));
    events.forEach((e) => {
      const age = now - noon(e.date);
      const key = `${assetId}:${account}:${e.date}`;
      if (age < PAYMENT_DELAY || age > dueWindow(snoozed, key) || entered.has(e.date)) return;
      // Écarté avant les détachements officiels : la clé était le mois du versement.
      const months = [e.date.slice(0, 7), monthKey(new Date(noon(e.date) + 30 * DAY))];
      const keys = [...new Set([key, ...months.map((m) => `${assetId}:${m}`)])];
      if (keys.some((k) => dismissed.includes(k)) || isSnoozed(snoozed, key, now)) return;
      const shares = quantityAt(transactions, assetId, account, eveOf(e.date));
      if (shares <= DUST) return;
      const gross = Math.round(shares * e.amount * 100) / 100;
      const net = netDividend({ gross, account, symbol, year: Number(e.date.slice(0, 4)), abroad });
      out.push({
        key,
        keys,
        assetId,
        symbol,
        name,
        account,
        exDate: e.date,
        date: new Date(noon(e.date) + 2 * DAY).toISOString(),
        amount: net ?? gross,
        isGross: net === null,
        currency: calendar[assetId].currency,
      });
    });
  });
  return out;
};

/**
 * Dividendes probablement reçus mais pas encore saisis : les détachements des
 * 4 derniers mois publiés par le marché, pour les parts détenues la veille.
 * Pour un titre dont le marché ne dit rien, on se fie aux saisies : un
 * dividende reçu il y a environ un an en appelle un à la même période, montant
 * ajusté à la quantité détenue.
 *
 * @param {{dividends: object[], transactions: object[], calendar?: object, abroad?: boolean, today?: Date, dismissed?: string[], snoozed?: Object<string, string>}} params
 * @returns {Array<{key: string, keys: string[], assetId: string, symbol: string, name: string, account: string, date: string, amount: number, currency: string, exDate?: string, isGross?: boolean}>}
 */
export const dueDividends = ({ dividends = [], transactions = [], calendar = {}, abroad = false, today = new Date(), dismissed = [], snoozed = {} }) => {
  const now = today.getTime();
  const MATCH = 45 * DAY;
  const out = dueFromCalendar({ dividends, transactions, calendar, abroad, now, dismissed, snoozed });
  dividends.forEach((d) => {
    if (!d.assetId || eventsOf(calendar, d.assetId).length) return;
    const next = new Date(d.date);
    next.setFullYear(next.getFullYear() + 1);
    const due = next.getTime();
    const key = `${d.assetId}:${monthKey(next)}`;
    if (due > now || now - due > dueWindow(snoozed, key)) return;
    if (dismissed.includes(key) || isSnoozed(snoozed, key, now) || out.some((x) => x.key === key)) return;
    const already = dividends.some((x) => x.assetId === d.assetId && Math.abs(new Date(x.date).getTime() - due) <= MATCH);
    if (already) return;
    const current = quantityAt(transactions, d.assetId, d.account, now);
    if (current <= DUST) return;
    const then = quantityAt(transactions, d.assetId, d.account, new Date(d.date).getTime());
    const ratio = then > DUST ? current / then : 1;
    out.push({
      key,
      keys: [key],
      assetId: d.assetId,
      symbol: d.symbol,
      name: d.name || d.symbol,
      account: d.account,
      date: next.toISOString(),
      amount: Math.round(d.amount * ratio * 100) / 100,
      currency: d.currency,
    });
  });
  return out.sort((a, b) => (a.date < b.date ? -1 : 1));
};

/**
 * Dividendes mis de côté, pour pouvoir revenir dessus : écartés (« Pas reçu »)
 * ou reportés (« Pas encore », avec la date `until`), tant qu'ils seraient
 * encore proposés sans ça.
 */
export const setAsideDividends = ({ dismissed = [], snoozed = {}, today = new Date(), ...params }) => {
  const shown = new Set(dueDividends({ ...params, today, dismissed, snoozed }).map((d) => d.key));
  // Date passée : elle ne cache plus rien, mais garde la fenêtre allongée.
  const awake = Object.fromEntries(Object.keys(snoozed).map((k) => [k, '0000-00-00']));
  return dueDividends({ ...params, today, snoozed: awake })
    .filter((d) => !shown.has(d.key))
    .map((d) => ({ ...d, until: d.keys.some((k) => dismissed.includes(k)) ? null : snoozed[d.key] }));
};

/**
 * Le dividende attendu pour un versement saisi à une date : le dernier
 * détachement des 120 jours précédents, multiplié par les parts détenues la
 * veille (il faut les avoir avant le détachement). Sur un PEA, le net est le
 * brut ; sur un compte-titres, voir netDividend (null pour une société
 * étrangère : seul le brut est donné).
 * @param {{events: Array<{date: string, amount: number}>, date: any, sharesAt: (dateKey: string) => number, account: string, symbol: string, abroad?: boolean}} params
 * @returns {{exDate: string, perShare: number, shares: number, gross: number, net: number|null}|null}
 */
export const expectedDividend = ({ events = [], date, sharesAt, account, symbol, abroad = false }) => {
  const day = formatDateKey(date);
  const limit = new Date(`${day}T12:00:00`).getTime() - 120 * DAY;
  const event = [...events]
    .filter((e) => e.date <= day && new Date(`${e.date}T12:00:00`).getTime() >= limit)
    .sort((a, b) => (a.date < b.date ? 1 : -1))[0];
  if (!event) return null;
  const before = formatDateKey(new Date(new Date(`${event.date}T12:00:00`).getTime() - DAY));
  const shares = Number(sharesAt(before)) || 0;
  if (!(shares > 0)) return null;
  const gross = Math.round(shares * event.amount * 100) / 100;
  const year = new Date(`${day}T12:00:00`).getFullYear();
  const net = netDividend({ gross, account, symbol, year, abroad });
  return { exDate: event.date, perShare: event.amount, shares, gross, net };
};
