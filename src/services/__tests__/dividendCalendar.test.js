// Calendrier des dividendes : gardé un jour, et jamais perdu si la source se tait.
jest.mock('@react-native-async-storage/async-storage', () => {
  const store = new Map();
  return { __store: store, getItem: jest.fn(async (k) => store.get(k) ?? null), setItem: jest.fn(async (k, v) => { store.set(k, v); }) };
});
jest.mock('../yahooApi', () => ({ yahooApi: { getDividendEvents: jest.fn() } }));

const { yahooApi } = require('../yahooApi');
const { marketData } = require('../marketData');
const { formatDateKey } = require('../../utils/formatters');

const day = (ago) => formatDateKey(new Date(Date.now() - ago * 86400000));
const stock = { assetId: 'stock:AAA.PA', assetType: 'stock', symbol: 'AAA.PA' };
const coin = { assetId: 'crypto:BTC', assetType: 'crypto', symbol: 'BTC' };

describe('getDividendCalendar', () => {
  afterEach(() => jest.restoreAllMocks());

  test('les actions seulement, dates récentes, une lecture par jour', async () => {
    yahooApi.getDividendEvents.mockResolvedValue({ currency: 'EUR', events: [{ date: day(900), amount: 1 }, { date: day(30), amount: 2 }] });
    const first = await marketData.getDividendCalendar([stock, coin]);
    expect(Object.keys(first)).toEqual([stock.assetId]);
    expect(first[stock.assetId].events).toEqual([{ date: day(30), amount: 2 }]);
    await marketData.getDividendCalendar([stock]);
    expect(yahooApi.getDividendEvents).toHaveBeenCalledTimes(1);
  });

  test('source muette deux jours plus tard : les dates connues restent', async () => {
    yahooApi.getDividendEvents.mockResolvedValue({ currency: null, events: [] });
    const later = Date.now() + 2 * 86400000;
    jest.spyOn(Date, 'now').mockReturnValue(later);
    const r = await marketData.getDividendCalendar([stock]);
    expect(r[stock.assetId].events).toHaveLength(1);
  });
});
