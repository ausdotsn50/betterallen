import { describe, expect, it, vi } from 'vitest';
import {
  ALLEN_LATITUDE,
  ALLEN_LONGITUDE,
  CURRENCIES,
  DEFAULT_TEMPERATURE_C,
  FOREX_CACHE_TTL_MS,
  MANILA_TIME_ZONE,
  WEATHER_CACHE_TTL_MS,
  fetchExchangeRates,
  fetchTemperatureC,
  formatForexRate,
  formatManilaDateTime,
  isStale,
  parsePhpRate,
  parseTemperatureC,
  readCachedRates,
  readCachedTemperature,
  type StorageLike,
} from './header-widgets';

function fakeStorage(initial: Record<string, string> = {}): StorageLike & {
  data: Map<string, string>;
} {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
  };
}

describe('pre-Astro header widget constants', () => {
  it('preserves Allen coordinates and the Manila timezone', () => {
    expect(ALLEN_LATITUDE).toBe(12.5006);
    expect(ALLEN_LONGITUDE).toBe(124.2849);
    expect(MANILA_TIME_ZONE).toBe('Asia/Manila');
  });

  it('restores the old currency rotation and cache lifetimes', () => {
    expect(CURRENCIES).toEqual(['USD', 'EUR', 'JPY', 'GBP', 'SGD']);
    expect(WEATHER_CACHE_TTL_MS).toBe(43_200_000);
    expect(FOREX_CACHE_TTL_MS).toBe(86_400_000);
  });
});

describe('formatManilaDateTime', () => {
  it('formats date and time in Asia/Manila with a PHT suffix', () => {
    // 2026-12-14T02:30:45Z is 10:30:45 AM the same day in Manila.
    const text = formatManilaDateTime(new Date('2026-12-14T02:30:45Z'));
    expect(text).toBe('Dec 14, 2026 · 10:30:45 AM PHT');
  });
});

describe('formatForexRate', () => {
  it('formats a rate with its currency symbol and peso sign', () => {
    expect(formatForexRate('USD', 56.123)).toBe('$1 USD = ₱56.12');
    expect(formatForexRate('EUR', 61.5)).toBe('€1 EUR = ₱61.50');
  });

  it('shows a dash when the rate is unavailable (offline fallback)', () => {
    expect(formatForexRate('JPY', undefined)).toBe('¥1 JPY = ₱-');
  });
});

describe('feed parsers', () => {
  it('rounds the Open-Meteo temperature and rejects malformed payloads', () => {
    expect(parseTemperatureC({ current: { temperature_2m: 31.4 } })).toBe('31');
    expect(parseTemperatureC({ current: { temperature_2m: 28.6 } })).toBe('29');
    expect(parseTemperatureC({ current: {} })).toBeNull();
    expect(parseTemperatureC(null)).toBeNull();
    expect(
      parseTemperatureC({ current: { temperature_2m: 'hot' } })
    ).toBeNull();
  });

  it('extracts a positive PHP rate and rejects malformed payloads', () => {
    expect(parsePhpRate({ rates: { PHP: 56.12 } })).toBe(56.12);
    expect(parsePhpRate({ rates: {} })).toBeNull();
    expect(parsePhpRate({ rates: { PHP: -1 } })).toBeNull();
    expect(parsePhpRate(null)).toBeNull();
  });
});

describe('isStale', () => {
  it('is stale when the TTL has elapsed or no fetch time is stored', () => {
    expect(isStale(0, 100, 50)).toBe(true);
    expect(isStale(Number.NaN, 100, 50)).toBe(true);
    expect(isStale(90, 100, 50)).toBe(false);
  });
});

describe('caches (localStorage keys preserved from pre-Astro)', () => {
  it('defaults the temperature to 28°C and validates cached values', () => {
    expect(readCachedTemperature(fakeStorage())).toBe(DEFAULT_TEMPERATURE_C);
    expect(readCachedTemperature(fakeStorage({ weather_temp: '27' }))).toBe(
      '27'
    );
    expect(readCachedTemperature(fakeStorage({ weather_temp: 'warm' }))).toBe(
      DEFAULT_TEMPERATURE_C
    );
  });

  it('returns {} for missing/corrupt rates and drops invalid entries', () => {
    expect(readCachedRates(fakeStorage())).toEqual({});
    expect(
      readCachedRates(fakeStorage({ exchange_rates: 'not json' }))
    ).toEqual({});
    expect(
      readCachedRates(
        fakeStorage({
          exchange_rates: JSON.stringify({ USD: 56.12, EUR: 'x', JPY: -2 }),
        })
      )
    ).toEqual({ USD: 56.12 });
  });

  it('keeps working when storage throws (private mode / quota)', () => {
    const throwing: StorageLike = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    };
    expect(readCachedTemperature(throwing)).toBe(DEFAULT_TEMPERATURE_C);
    expect(readCachedRates(throwing)).toEqual({});
  });
});

describe('fetchTemperatureC', () => {
  it('fetches Open-Meteo for Allen, caches the result, returns it rounded', async () => {
    const storage = fakeStorage();
    const fetchFn = vi.fn(
      async () =>
        ({
          ok: true,
          json: async () => ({ current: { temperature_2m: 31.4 } }),
        }) as Response
    );
    await expect(
      fetchTemperatureC({
        fetchFn: fetchFn as typeof fetch,
        storage,
        now: () => 1234,
      })
    ).resolves.toBe('31');
    const url = String((fetchFn.mock.calls as unknown[][])[0]?.[0] ?? '');
    expect(url).toContain('api.open-meteo.com');
    expect(url).toContain('latitude=12.5006');
    expect(url).toContain('longitude=124.2849');
    expect(storage.data.get('weather_temp')).toBe('31');
    expect(storage.data.get('weather_last_fetch')).toBe('1234');
  });

  it('falls back to the cached temperature when offline', async () => {
    const storage = fakeStorage({ weather_temp: '26' });
    const fetchFn = vi.fn(async () => {
      throw new Error('offline');
    });
    await expect(
      fetchTemperatureC({
        fetchFn: fetchFn as typeof fetch,
        storage,
        now: () => 1234,
      })
    ).resolves.toBe('26');
  });
});

describe('fetchExchangeRates', () => {
  it('fetches every currency, caches the PHP rates, and returns them', async () => {
    const storage = fakeStorage();
    const fetchFn = vi.fn(async (input: RequestInfo | URL) => {
      const currency = String(input).split('/').at(-1);
      return {
        ok: true,
        json: async () => ({ rates: { PHP: currency === 'USD' ? 56.12 : 1 } }),
      } as Response;
    });
    const rates = await fetchExchangeRates({
      fetchFn: fetchFn as typeof fetch,
      storage,
      now: () => 99,
    });
    expect(rates.USD).toBe(56.12);
    expect(Object.keys(rates).sort()).toEqual([...CURRENCIES].sort());
    expect(JSON.parse(storage.data.get('exchange_rates') ?? '{}')).toEqual(
      rates
    );
    expect(storage.data.get('exchange_last_fetch')).toBe('99');
  });

  it('returns cached rates when every fetch fails (offline)', async () => {
    const storage = fakeStorage({
      exchange_rates: JSON.stringify({ USD: 55 }),
    });
    const fetchFn = vi.fn(async () => {
      throw new Error('offline');
    });
    await expect(
      fetchExchangeRates({
        fetchFn: fetchFn as typeof fetch,
        storage,
        now: () => 99,
      })
    ).resolves.toEqual({ USD: 55 });
  });
});
