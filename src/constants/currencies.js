/**
 * Devises possibles pour un compte de liquidités. Plus large que la devise de
 * référence : un compte local à l'étranger compte dans le patrimoine, sans
 * que l'app entière ait à passer dans sa devise. Toutes ont un taux de change
 * et un historique, à la BCE ou chez Yahoo (vérifié en décembre 2026).
 */
export const CASH_CURRENCIES = Object.freeze([
  // Les plus courantes d'abord, puis par code.
  'EUR', 'USD', 'GBP', 'CHF', 'CAD',
  'AED', 'AUD', 'BRL', 'CNY', 'COP', 'CLP', 'CZK', 'DKK', 'DZD', 'EGP', 'HKD', 'HUF',
  'IDR', 'ILS', 'INR', 'ISK', 'JPY', 'KRW', 'LKR', 'MAD', 'MGA', 'MUR', 'MXN', 'MYR', 'NOK',
  'NZD', 'PEN', 'PHP', 'PLN', 'QAR', 'RON', 'RSD', 'SAR', 'SEK', 'SGD', 'THB',
  'TND', 'TRY', 'TWD', 'UAH', 'VND', 'XAF', 'XOF', 'XPF', 'ZAR',
]);
