// Import « Ajouter à l'existant » : les opérations modifiées ne sont remplacées qu'à la demande.
jest.mock('@react-native-async-storage/async-storage', () => {
  const store = new Map();
  return {
    __store: store,
    getItem: jest.fn(async (k) => (store.has(k) ? store.get(k) : null)),
    setItem: jest.fn(async (k, v) => { store.set(k, v); }),
  };
});
jest.mock('expo-document-picker', () => ({ getDocumentAsync: jest.fn() }));
jest.mock('expo-sharing', () => ({ shareAsync: jest.fn(), isAvailableAsync: jest.fn(async () => false) }));
jest.mock('expo-crypto', () => ({ randomUUID: () => 'id', getRandomBytes: (k) => new Uint8Array(k) }));

const { backupService, transactionsRepo, dividendsRepo, cashRepo } = require('../storage');
const { importChangeLine } = require('../../utils/importChange');

const tx = (id, date, extra = {}) => ({ id, assetType: 'stock', symbol: 'AAA.PA', name: 'Alpha', account: 'CTO', side: 'buy', quantity: 10, unitPrice: 50, currency: 'EUR', date: `${date}T12:00:00`, ...extra });
const div = (id, amount) => ({ id, symbol: 'AAA.PA', name: 'Alpha', account: 'CTO', amount, currency: 'EUR', date: '2026-05-04T12:00:00' });
const cash = (balance) => ({ id: 'c1', name: 'Livret', kind: 'livretA', rate: 3, history: [{ date: '2026-01-01', balance }] });
const file = (data) => ({ appName: 'Patrimo', data });
const dates = async () => (await transactionsRepo.getAll()).data.map((x) => `${x.id} ${x.date.slice(0, 10)}`);

beforeEach(async () => {
  await backupService.applyBackup(file({ transactions: [tx('a', '2026-03-02'), tx('b', '2026-03-03')], dividends: [div('d', 5)], cashAccounts: [cash(100)] }), { mode: 'replace' });
});

const next = file({ transactions: [tx('a', '2026-03-05'), tx('b', '2026-03-03'), tx('c', '2026-03-09')], dividends: [div('d', 6)], cashAccounts: [cash(900)] });

test('ajoute le nouveau, signale le modifié, ne touche à rien d’autre', async () => {
  const r = await backupService.applyBackup(next, { mode: 'merge' });
  expect(r).toMatchObject({ success: true, added: 1, kept: 1 });
  expect(r.changed.map((c) => [c.kind, c.after.id, c.fields])).toEqual([['transaction', 'a', ['date']], ['dividend', 'd', ['amount']]]);
  expect(await dates()).toEqual(['a 2026-03-02', 'b 2026-03-03', 'c 2026-03-09']);
});

test('remplace à la demande, sans doublon ; un second import ne signale plus rien', async () => {
  const { changed } = await backupService.applyBackup(next, { mode: 'merge' });
  expect(await backupService.replaceChanged(changed)).toEqual({ replaced: 2, error: null });
  expect(await dates()).toEqual(['a 2026-03-05', 'b 2026-03-03', 'c 2026-03-09']);
  expect((await dividendsRepo.getAll()).data.map((d) => d.amount)).toEqual([6]);
  expect((await cashRepo.getAll()).data[0].history[0].balance).toBe(100);
  expect((await backupService.applyBackup(next, { mode: 'merge' })).changed).toEqual([]);
});

test('une ligne lisible par changement', async () => {
  const { changed } = await backupService.applyBackup(next, { mode: 'merge' });
  const tools = { t: (k) => k, locale: 'fr-FR', formatMoney: (v, c) => `${v} ${c}`, accountLabel: (a) => a };
  expect(changed.map((c) => importChangeLine(c, tools))).toEqual(['Alpha · 2 mars 2026 → 5 mars 2026', 'Alpha · 5 EUR → 6 EUR']);
  expect(importChangeLine({ before: { name: 'Alpha', fees: 1, currency: 'EUR' }, after: { fees: 2, currency: 'EUR' }, fields: ['fees'] }, tools)).toBe('Alpha · settings.importChangedFees 1 EUR → 2 EUR');
  expect(importChangeLine({ before: { name: 'Alpha' }, after: {}, fields: ['notes'] }, tools)).toBe('Alpha · settings.importChangedDetails');
});
