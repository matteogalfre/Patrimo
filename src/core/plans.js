/**
 * Investissements programmés (fonctions pures) : un montant fixe sur un actif,
 * chaque mois à un jour donné. L'app ne passe aucun ordre : elle rappelle et
 * pré-remplit l'opération, l'utilisateur la valide.
 */

/** Lien ouvert par la notification d'un plan : patrimo://plan/<id>. */
export const planLink = (id) => `patrimo://plan/${encodeURIComponent(id)}`;

/** Identifiant d'un plan dans un lien, ou null. */
export const planIdFromLink = (url) => {
  const m = /^patrimo:\/\/plan\/([^/?#]+)/.exec(String(url || ''));
  return m ? decodeURIComponent(m[1]) : null;
};

export const monthKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

/** Jour effectif d'un plan dans un mois : un plan le 31 tombe le dernier jour d'un mois plus court. */
const dueDate = (year, month, day) => new Date(year, month, Math.min(day, new Date(year, month + 1, 0).getDate()));

/**
 * Plans à saisir : l'échéance du mois passée et pas encore traitée, ou celle
 * du mois précédent restée en plan (signalée `late`), pour qu'un oubli en fin
 * de mois ne disparaisse pas le 1er. `dueMonth` dit quel mois cocher.
 * @returns {Array<object & {dueMonth: string, late: boolean}>}
 */
export const duePlans = (plans = [], today = new Date()) => {
  const key = monthKey(today);
  const prev = new Date(today.getFullYear(), today.getMonth() - 1, 1);
  const prevKey = monthKey(prev);
  const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return plans.flatMap((p) => {
    if (!p.active || !(p.day > 0)) return [];
    const handled = p.handled || [];
    // Le mois précédent ne compte que pour un plan qui existait à son échéance.
    // Sans date de création (plans d'avant), seulement s'il a été traité avant ce mois-là.
    const prevDue = dueDate(prev.getFullYear(), prev.getMonth(), p.day);
    const existed = p.createdAt ? new Date(p.createdAt) <= prevDue : handled.some((m) => m < prevKey);
    if (existed && !handled.includes(prevKey)) return [{ ...p, dueMonth: prevKey, late: true }];
    if (startOfToday >= dueDate(today.getFullYear(), today.getMonth(), p.day) && !handled.includes(key)) {
      return [{ ...p, dueMonth: key, late: false }];
    }
    return [];
  });
};

/**
 * Plan remis en route après une pause : les échéances manquées pendant la
 * pause ne sont pas réclamées (mois précédent, et celui-ci si le jour est passé).
 */
export const resumeHandled = (plan, today = new Date()) => {
  const prevKey = monthKey(new Date(today.getFullYear(), today.getMonth() - 1, 1));
  return [...new Set([...(plan.handled || []), prevKey, ...newPlanHandled(plan.day, today)])].sort().slice(-12);
};

/**
 * Nouveau plan : si son jour est déjà passé ce mois-ci, le mois compte comme
 * traité (on ne demande pas de saisir un achat d'avant sa création).
 */
export const newPlanHandled = (day, today = new Date()) => (
  new Date(today.getFullYear(), today.getMonth(), today.getDate()) >= dueDate(today.getFullYear(), today.getMonth(), day)
    ? [monthKey(today)]
    : []
);

/**
 * Prochaine échéance de chaque plan actif dans les `withinDays` jours à venir,
 * pas encore due ni traitée : de quoi prévenir quelques jours avant. Un jour
 * qui n'existe pas dans le mois (31 en novembre) tombe le dernier jour.
 * @returns {Array<object & {date: Date, inDays: number}>} triées par date
 */
export const upcomingPlans = (plans = [], today = new Date(), withinDays = 7) => {
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const due = new Set(duePlans(plans, today).map((p) => p.id));
  const at = dueDate;
  return plans
    .filter((p) => p.active && p.day > 0 && !due.has(p.id))
    .map((p) => {
      let date = at(start.getFullYear(), start.getMonth(), p.day);
      if (date <= start) date = at(start.getFullYear(), start.getMonth() + 1, p.day);
      return { ...p, date, inDays: Math.round((date - start) / 86400000) };
    })
    .filter((p) => p.inDays <= withinDays && !(p.handled || []).includes(monthKey(p.date)))
    .sort((a, b) => a.date - b.date);
};

/**
 * Quantité à saisir pour un montant donné. Les titres s'achètent souvent par
 * unité entière : on arrondit à l'unité inférieure dès qu'on dépasse 1.
 */
export const quantityForAmount = ({ amount, price, assetType }) => {
  if (!(amount > 0) || !(price > 0)) return null;
  const raw = amount / price;
  if (assetType === 'crypto') return Math.floor(raw * 1e8) / 1e8;
  return raw >= 1 ? Math.floor(raw) : Math.floor(raw * 1e4) / 1e4;
};

/** Marque un mois (celui d'aujourd'hui par défaut) comme traité, fait ou ignoré, en gardant un an d'historique. */
export const markHandled = (plan, today = new Date(), month = null) => {
  const key = month || monthKey(today);
  const handled = [...new Set([...(plan.handled || []), key])].sort().slice(-12);
  return { ...plan, handled };
};

const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const FUND = /\b(etf|ucits|msci|s ?p 500|nasdaq|stoxx|index|indice)\b/;

/**
 * Les lignes d'investissement du budget pas encore programmées, avec l'actif
 * qu'elles désignent probablement : un titre détenu dont le symbole ou le nom
 * apparaît dans la ligne (« BTC », « Bitcoin »), ou, pour une ligne « ETF »,
 * l'ETF le plus acheté des 12 derniers mois.
 * @returns {Array<{id: string, label: string, amount: number, asset: object|null}>}
 */
export const budgetPlanSuggestions = ({ budget, plans = [], assets = [], transactions = [], today = new Date() }) => {
  const lines = (budget?.groups || [])
    .filter((g) => g.kind === 'invest')
    .flatMap((g) => g.items)
    .filter((it) => Number(it.amount) > 0);
  if (!lines.length) return [];
  const held = assets.filter((a) => a.isHeld);
  const since = today.getTime() - 365 * 24 * 60 * 60 * 1000;
  const bought = new Map();
  transactions
    .filter((tx) => tx.side !== 'sell' && new Date(tx.date).getTime() >= since)
    .forEach((tx) => bought.set(tx.assetId, (bought.get(tx.assetId) || 0) + (Number(tx.quantity) || 0) * (Number(tx.unitPrice) || 0)));
  const isFund = (a) => a.assetType === 'etf' || FUND.test(norm(a.name));
  const topFund = held.filter(isFund).sort((a, b) => (bought.get(b.assetId) || 0) - (bought.get(a.assetId) || 0))[0] || null;

  const guess = (label) => {
    const text = ` ${norm(label)} `;
    const direct = held.find((a) => {
      const symbol = norm(String(a.symbol || '').split('.')[0]);
      const name = norm(a.name);
      return (symbol.length >= 2 && text.includes(` ${symbol} `)) || (name.length >= 3 && (text.includes(` ${name} `) || ` ${name} `.includes(text)));
    });
    if (direct) return direct;
    return FUND.test(norm(label)) ? topFund : null;
  };

  const programmed = new Set(plans.filter((p) => p.active !== false).map((p) => p.assetId));
  return lines
    .map((it) => ({ id: it.id, label: it.label, amount: Number(it.amount), asset: guess(it.label) }))
    .filter((s) => !s.asset || !programmed.has(s.asset.assetId));
};
