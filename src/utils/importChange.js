/**
 * Une ligne lisible par opération modifiée dans un fichier importé :
 * « TotalEnergies · 16 déc. 2026 → 17 déc. 2026 ».
 */

import { ASSET_TYPES } from '../core/assets';
import { formatDate, formatQuantity } from './formatters';

/** Valeur affichable d'un champ, ou null s'il n'a rien à montrer. */
const show = (record, field, { t, locale, formatMoney, accountLabel }) => {
  switch (field) {
    case 'date':
      return formatDate(record.date, { locale });
    case 'quantity':
      return formatQuantity(record.quantity, record.assetType || ASSET_TYPES.STOCK, locale);
    case 'unitPrice':
      return record.unitPrice > 0 ? formatMoney(record.unitPrice, record.currency) : '--';
    case 'amount':
    case 'fees':
      return formatMoney(record[field], record.currency);
    case 'account':
      return accountLabel(record.account, { short: true });
    case 'side':
      return t(`transaction.modes.${record.side}`);
    default:
      return null;
  }
};

export const importChangeLine = ({ before, after, fields }, tools) => {
  const parts = fields
    .map((f) => [f, show(before, f, tools), show(after, f, tools)])
    .filter(([, a, b]) => a !== null && a !== b)
    // Des frais seuls passeraient pour un prix.
    .map(([f, a, b]) => `${f === 'fees' ? `${tools.t('settings.importChangedFees')} ` : ''}${a} → ${b}`);
  const name = before.name || before.symbol || after.name || '--';
  return `${name} · ${parts.length ? parts.join(', ') : tools.t('settings.importChangedDetails')}`;
};
