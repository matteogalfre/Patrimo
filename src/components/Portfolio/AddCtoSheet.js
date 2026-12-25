/**
 * Nouveau compte-titres : on choisit le courtier, le compte est créé avec sa
 * grille de frais. Sert dans les réglages et pendant la saisie d'un achat.
 */

import React from 'react';

import { useSettings } from '../../context/SettingsContext';
import { usePlanning } from '../../context/PlanningContext';
import { searchInstitutions } from '../../core/institutions';
import OptionSheet from '../Modal/OptionSheet';
import AssetLogo from '../AssetLogo';

const AddCtoSheet = ({ visible, onClose, onAdded }) => {
  const { t } = useSettings();
  const { addCtoAccount } = usePlanning();
  return (
    <OptionSheet
      visible={visible}
      onClose={onClose}
      title={t('envelopes.addCtoTitle')}
      message={t('envelopes.addCtoMessage')}
      options={visible ? [
        ...['broker', 'bank', 'neobank']
          .flatMap((type) => searchInstitutions('', { types: [type], limit: 100 }))
          .map((i) => ({ key: i.id, label: i.name, left: <AssetLogo institution={i} size={24} /> })),
        { key: null, label: t('envelopes.none') },
      ] : []}
      onSelect={(id) => {
        const account = addCtoAccount(id);
        onClose();
        onAdded?.(account);
      }}
    />
  );
};

export default AddCtoSheet;
