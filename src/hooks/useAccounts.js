import { useMemo } from 'react';

import { usePlanning } from '../context/PlanningContext';
import { useSettings } from '../context/SettingsContext';
import { ACCOUNTS, accountKind, accountName, accountOrder, accountsForType } from '../core/assets';
import { institutionById } from '../core/institutions';

/**
 * Tes enveloppes, avec plusieurs comptes-titres s'il y en a : leur ordre,
 * celles qui acceptent un actif, et leur nom (« Compte-titres Bourse Direct »
 * dès qu'il faut les distinguer).
 */
export const useAccounts = () => {
  const { t, language } = useSettings();
  const { ctoAccounts, accountInstitutions } = usePlanning();
  return useMemo(() => {
    const brokerOf = (account) => institutionById(accountInstitutions?.[account])?.name || null;
    const several = ctoAccounts.length > 1;
    return {
      ctoAccounts,
      order: accountOrder(ctoAccounts),
      /** Enveloppes de placements, sans les liquidités. */
      envelopes: accountOrder(ctoAccounts).filter((a) => a !== ACCOUNTS.CASH),
      forType: (type) => accountsForType(type, ctoAccounts),
      label: (account, { short = false } = {}) => accountName(account, {
        base: t(`accounts.${short ? 'short.' : ''}${accountKind(account)}`),
        ctoAccounts,
        brokerOf,
      }),
      /** Le nom contient déjà le courtier : inutile de le répéter à côté. */
      namesBroker: (account) => several && accountKind(account) === ACCOUNTS.CTO,
    };
    // `language` change les libellés renvoyés par `t`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [t, language, ctoAccounts, accountInstitutions]);
};

export default useAccounts;
