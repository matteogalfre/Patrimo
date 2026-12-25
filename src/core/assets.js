/**
 * Actifs et enveloppes.
 *
 * Un actif est identifié par `type:SYMBOLE` (ex. `crypto:BTC`, `stock:CW8.PA`)
 * pour qu'une crypto et une action portant le même ticker ne se confondent
 * jamais. Une position, elle, est un actif DANS une enveloppe : le même ETF
 * détenu en PEA et en compte-titres forme deux positions, parce que leur
 * prix de revient et leur fiscalité sont distincts.
 *
 * On n'a qu'un PEA, mais on peut avoir plusieurs comptes-titres (Interactive
 * Brokers et Bourse Direct…). Le premier s'appelle `CTO`, les suivants
 * `CTO:<identifiant>` : chacun a son courtier, ses frais et ses positions.
 * `accountKind` donne le type d'enveloppe derrière un compte.
 */

export const ASSET_TYPES = Object.freeze({
  CRYPTO: 'crypto',
  STOCK: 'stock', // actions, ETF et fonds cotés
});

export const ACCOUNTS = Object.freeze({
  PEA: 'PEA',
  CTO: 'CTO',
  CRYPTO: 'CRYPTO',
  // Livrets, comptes, assurance-vie : des soldes saisis, pas des opérations.
  CASH: 'CASH',
});

/** Ordre d'affichage des enveloppes. */
export const ACCOUNT_ORDER = [ACCOUNTS.PEA, ACCOUNTS.CTO, ACCOUNTS.CRYPTO, ACCOUNTS.CASH];

const EXTRA_CTO = /^CTO:[A-Za-z0-9_-]{1,64}$/;

/** Type d'enveloppe d'un compte : `CTO:abc` est un compte-titres comme `CTO`. */
export const accountKind = (account) => (EXTRA_CTO.test(String(account || '')) ? ACCOUNTS.CTO : account);

export const isCto = (account) => accountKind(account) === ACCOUNTS.CTO;

/** Tous les comptes dans l'ordre d'affichage, comptes-titres supplémentaires compris. */
export const accountOrder = (ctoAccounts = [ACCOUNTS.CTO]) => ACCOUNT_ORDER
  .flatMap((acc) => (acc === ACCOUNTS.CTO ? [...new Set([ACCOUNTS.CTO, ...ctoAccounts])] : [acc]));

/** Trie des comptes : PEA, comptes-titres (le premier d'abord), crypto, liquidités. */
export const sortAccounts = (accounts = []) => [...accounts].sort((a, b) => (
  ACCOUNT_ORDER.indexOf(accountKind(a)) - ACCOUNT_ORDER.indexOf(accountKind(b))
  || (a === b ? 0 : a < b ? -1 : 1)
));

/**
 * Nom d'un compte. Avec un seul compte-titres, « Compte-titres » suffit ; avec
 * plusieurs, on ajoute le courtier, ou un numéro s'il n'est pas indiqué ou si
 * deux comptes sont chez le même.
 * @param {string} account
 * @param {{base: string, ctoAccounts?: string[], brokerOf?: (account: string) => string|null}} opts
 */
export const accountName = (account, { base, ctoAccounts = [], brokerOf = () => null }) => {
  if (!isCto(account) || ctoAccounts.length < 2) return base;
  const broker = brokerOf(account);
  const twins = ctoAccounts.filter((a) => (brokerOf(a) || null) === (broker || null));
  const rank = twins.length > 1 ? twins.indexOf(account) + 1 : 0;
  if (broker) return rank > 1 ? `${base} ${broker} ${rank}` : `${base} ${broker}`;
  return `${base} ${ctoAccounts.indexOf(account) + 1}`;
};

/** Plafond légal des versements sur un PEA classique. */
export const PEA_DEPOSIT_CEILING = 150000;

/** Ancienneté (en années) à partir de laquelle un retrait ne clôture plus le PEA. */
export const PEA_MATURITY_YEARS = 5;

/** Enveloppes autorisées pour un type d'actif. */
export const accountsForType = (type, ctoAccounts = [ACCOUNTS.CTO]) =>
  type === ASSET_TYPES.CRYPTO ? [ACCOUNTS.CRYPTO] : [ACCOUNTS.PEA, ...ctoAccounts];

export const defaultAccountFor = (type) =>
  type === ASSET_TYPES.CRYPTO ? ACCOUNTS.CRYPTO : ACCOUNTS.CTO;

export const isValidAccountForType = (account, type) =>
  accountsForType(type).includes(accountKind(account));

export const normalizeSymbol = (symbol) => String(symbol || '').trim().toUpperCase();

export const makeAssetId = (type, symbol) => `${type}:${normalizeSymbol(symbol)}`;

export const parseAssetId = (assetId) => {
  const str = String(assetId || '');
  const i = str.indexOf(':');
  if (i < 0) return { type: ASSET_TYPES.STOCK, symbol: normalizeSymbol(str) };
  return { type: str.slice(0, i), symbol: str.slice(i + 1) };
};

/** Clé d'une position : un actif dans une enveloppe. */
export const positionKey = (assetId, account) => `${assetId}@${account}`;
