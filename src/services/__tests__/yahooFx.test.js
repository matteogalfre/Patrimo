// Taux de change Yahoo : le bon sens de la paire, et l'euro comme passage.
jest.mock('@react-native-async-storage/async-storage', () => ({ getItem: jest.fn(async () => null), setItem: jest.fn(async () => {}) }));
jest.mock('../apiClient', () => ({ fetchWithRetry: jest.fn() }));

const { fetchWithRetry } = require('../apiClient');
const { yahooFx } = require('../yahooApi');

const DAYS = [Date.UTC(2026, 11, 1, 12), Date.UTC(2026, 11, 2, 12)].map((d) => d / 1000);
const chart = (closes, currency) => ({ chart: { result: [{ meta: { regularMarketPrice: closes[closes.length - 1], currency }, timestamp: DAYS.slice(-closes.length), indicators: { quote: [{ close: closes }] } }] } });
const PAIRS = {
  'EURMAD=X': chart([10, 12.5], 'MAD'),
  'MADEUR=X': chart([0.0906], 'EUR'), // arrondi, un seul jour : à ne pas utiliser
  'EURGBP=X': chart([0.8, 0.8], 'GBP'),
  'GBPEUR=X': chart([1.25, 1.25], 'EUR'),
  'EURAUD=X': chart([1.6, 1.6], 'AUD'),
};
fetchWithRetry.mockImplementation(async (url) => {
  const pair = Object.keys(PAIRS).find((p) => url.includes(encodeURIComponent(p)));
  if (!pair) throw new Error('HTTP 404');
  return PAIRS[pair];
});

describe('yahooFx', () => {
  test('devise faible : on inverse la paire précise', async () => {
    expect(await yahooFx.latest('MAD', 'EUR')).toBeCloseTo(1 / 12.5, 8);
    expect(await yahooFx.history('MAD', 'EUR', new Date('2026-12-01'))).toEqual({ '2026-12-01': 1 / 10, '2026-12-02': 1 / 12.5 });
  });

  test('devise forte : la paire directe', async () => {
    expect(await yahooFx.latest('GBP', 'EUR')).toBe(1.25);
    expect((await yahooFx.history('GBP', 'EUR', new Date('2026-12-01')))['2026-12-02']).toBe(1.25);
  });

  test('paire inexistante (AUDMAD) : par l’euro', async () => {
    expect(await yahooFx.latest('MAD', 'AUD')).toBeCloseTo(1.6 / 12.5, 8);
    expect((await yahooFx.history('MAD', 'AUD', new Date('2026-12-01')))['2026-12-01']).toBeCloseTo(1.6 / 10, 8);
  });

  test('devise inconnue : rien plutôt qu’un taux faux', async () => {
    expect(await yahooFx.latest('ZZZ', 'EUR')).toBeNull();
    expect(await yahooFx.history('ZZZ', 'EUR', new Date('2026-12-01'))).toEqual({});
  });
});
