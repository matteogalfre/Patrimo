/**
 * Sélecteur d'enveloppe : Tout, PEA, chaque compte-titres, crypto, liquidités.
 * N'affiche que les enveloppes réellement utilisées.
 */

import React from 'react';

import { useSettings } from '../../context/SettingsContext';
import { useAccounts } from '../../hooks/useAccounts';
import SegmentedControl from '../SegmentedControl';

const ALL = 'ALL';

const AccountFilter = ({ value, onChange, available, style }) => {
  const { t } = useSettings();
  const { order, label } = useAccounts();
  const accounts = order.filter((a) => !available || available.includes(a));
  if (accounts.length < 2) return null;
  const options = [
    { key: ALL, label: t('accounts.all') },
    ...accounts.map((acc) => ({ key: acc, label: label(acc) })),
  ];

  return (
    <SegmentedControl
      options={options}
      value={value || ALL}
      onChange={(k) => onChange(k === ALL ? null : k)}
      scrollable
      style={style}
      contentStyle={{ paddingHorizontal: 12 }}
    />
  );
};

export default AccountFilter;
