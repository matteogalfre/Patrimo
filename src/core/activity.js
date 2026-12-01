/**
 * Activité récente du portefeuille (fonctions pures) : les derniers achats,
 * pour les retrouver d'un coup d'œil sur l'accueil.
 */

const num = (v) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

/**
 * Derniers achats, du plus récent au plus ancien.
 * @param {object[]} transactions
 * @param {{limit?: number, account?: string|null}} [opts]
 * @returns {Array<object & {total: number|null}>} total frais compris, dans la devise de l'opération ; null si le prix manque
 */
export const recentBuys = (transactions = [], { limit = 4, account = null } = {}) => transactions
  .filter((tx) => tx.side !== 'sell' && (!account || tx.account === account))
  .sort((a, b) => {
    const d = new Date(b.date) - new Date(a.date);
    return d !== 0 ? d : String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
  })
  .slice(0, limit)
  .map((tx) => {
    const qty = Math.abs(num(tx.quantity));
    const price = num(tx.unitPrice);
    return { ...tx, total: price > 0 ? qty * price + Math.abs(num(tx.fees)) : null };
  });
