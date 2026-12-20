/**
 * Header widgets restored from the pre-Astro React Navbar, as a tiny
 * vanilla script (no React runtime): a live Asia/Manila clock, the
 * Allen temperature (Open-Meteo), and the rotating USD→PHP-style
 * forex line (exchangerate-api), plus the mobile navigation dialog
 * and hover-opening desktop dropdowns.
 *
 * Network fetches are deferred until idle and cached in localStorage
 * with the pre-Astro keys/lifetimes (weather 12h, forex 24h), so an
 * offline visit keeps showing the last known values (temperature
 * defaults to 28°C, forex to "₱-" until a rate has been fetched).
 */
import { wireDialog } from './dialog';
import { scheduleIdle } from './idle';
import { reducedMotion } from './reduced-motion';

export const ALLEN_LATITUDE = 12.5006;
export const ALLEN_LONGITUDE = 124.2849;
export const MANILA_TIME_ZONE = 'Asia/Manila';

export const WEATHER_API_URL =
  'https://api.open-meteo.com/v1/forecast' +
  `?latitude=${ALLEN_LATITUDE}&longitude=${ALLEN_LONGITUDE}` +
  '&current=temperature_2m';
export const FOREX_API_BASE_URL = 'https://api.exchangerate-api.com/v4/latest';

export const CURRENCIES = ['USD', 'EUR', 'JPY', 'GBP', 'SGD'] as const;
export type Currency = (typeof CURRENCIES)[number];
export type ExchangeRates = Partial<Record<Currency, number>>;

export const CURRENCY_SYMBOLS: Record<Currency, string> = {
  USD: '$',
  EUR: '€',
  JPY: '¥',
  GBP: '£',
  SGD: '$',
};

export const WEATHER_CACHE_TTL_MS = 43_200_000; // 12h, as pre-Astro.
export const FOREX_CACHE_TTL_MS = 86_400_000; // 1 day, as pre-Astro.
export const DEFAULT_TEMPERATURE_C = '28';
export const FOREX_CYCLE_MS = 5_000;
const FOREX_FADE_MS = 500;

const WEATHER_TEMP_KEY = 'weather_temp';
const WEATHER_LAST_FETCH_KEY = 'weather_last_fetch';
const EXCHANGE_RATES_KEY = 'exchange_rates';
const EXCHANGE_LAST_FETCH_KEY = 'exchange_last_fetch';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

const nullStorage: StorageLike = {
  getItem: () => null,
  setItem: () => undefined,
};

function safeGet(storage: StorageLike, key: string): string | null {
  try {
    return storage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(storage: StorageLike, key: string, value: string): void {
  try {
    storage.setItem(key, value);
  } catch {
    // Private mode / quota: caching is best-effort only.
  }
}

const dateFormatter = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  timeZone: MANILA_TIME_ZONE,
});
const timeFormatter = new Intl.DateTimeFormat('en-US', {
  hour: 'numeric',
  minute: '2-digit',
  second: '2-digit',
  hour12: true,
  timeZone: MANILA_TIME_ZONE,
});

/** e.g. "Dec 14, 2026 · 10:30:45 AM PHT" — the old Navbar format. */
export function formatManilaDateTime(date: Date): string {
  return `${dateFormatter.format(date)} · ${timeFormatter.format(date)} PHT`;
}

export function formatForexRate(
  currency: Currency,
  rate: number | undefined
): string {
  const value =
    rate !== undefined && Number.isFinite(rate) ? rate.toFixed(2) : '-';
  return `${CURRENCY_SYMBOLS[currency]}1 ${currency} = ₱${value}`;
}

/** Open-Meteo payload → rounded temperature string, or null. */
export function parseTemperatureC(value: unknown): string | null {
  if (value === null || typeof value !== 'object') return null;
  const current = (value as { current?: { temperature_2m?: unknown } }).current;
  const temperature = current?.temperature_2m;
  return typeof temperature === 'number' && Number.isFinite(temperature)
    ? String(Math.round(temperature))
    : null;
}

/** exchangerate-api payload → PHP rate for 1 unit, or null. */
export function parsePhpRate(value: unknown): number | null {
  if (value === null || typeof value !== 'object') return null;
  const rate = (value as { rates?: { PHP?: unknown } }).rates?.PHP;
  return typeof rate === 'number' && Number.isFinite(rate) && rate > 0
    ? rate
    : null;
}

export function isStale(
  lastFetchMs: number,
  nowMs: number,
  ttlMs: number
): boolean {
  return !Number.isFinite(lastFetchMs) || nowMs - lastFetchMs >= ttlMs;
}

export function readCachedTemperature(storage: StorageLike): string {
  const cached = safeGet(storage, WEATHER_TEMP_KEY);
  return cached !== null && /^-?\d{1,3}$/.test(cached.trim())
    ? String(Number.parseInt(cached, 10))
    : DEFAULT_TEMPERATURE_C;
}

export function readCachedRates(storage: StorageLike): ExchangeRates {
  const raw = safeGet(storage, EXCHANGE_RATES_KEY);
  if (!raw) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    if (parsed === null || typeof parsed !== 'object') return {};
    const rates: ExchangeRates = {};
    for (const currency of CURRENCIES) {
      const value = (parsed as Record<string, unknown>)[currency];
      if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
        rates[currency] = value;
      }
    }
    return rates;
  } catch {
    return {};
  }
}

interface FetchOptions {
  fetchFn?: typeof fetch;
  storage?: StorageLike;
  now?: () => number;
}

async function fetchJson(fetchFn: typeof fetch, url: string): Promise<unknown> {
  const response = await fetchFn(url);
  if (!response.ok) throw new Error(`Request failed: ${response.status}`);
  return response.json();
}

/**
 * Current Allen temperature. Fetches Open-Meteo and caches the
 * rounded value; on any failure returns the cached/default value.
 */
export async function fetchTemperatureC(
  options: FetchOptions = {}
): Promise<string> {
  const fetchFn = options.fetchFn ?? fetch;
  const storage = options.storage ?? nullStorage;
  const now = options.now ?? Date.now;
  try {
    const parsed = parseTemperatureC(await fetchJson(fetchFn, WEATHER_API_URL));
    if (parsed === null) throw new Error('Malformed weather payload');
    safeSet(storage, WEATHER_TEMP_KEY, parsed);
    safeSet(storage, WEATHER_LAST_FETCH_KEY, String(now()));
    return parsed;
  } catch {
    return readCachedTemperature(storage);
  }
}

/**
 * PHP rates for every supported currency. Successful rates are
 * cached (merged over previously cached ones); on total failure the
 * cached rates are returned unchanged.
 */
export async function fetchExchangeRates(
  options: FetchOptions = {}
): Promise<ExchangeRates> {
  const fetchFn = options.fetchFn ?? fetch;
  const storage = options.storage ?? nullStorage;
  const now = options.now ?? Date.now;
  const rates: ExchangeRates = { ...readCachedRates(storage) };
  const results = await Promise.allSettled(
    CURRENCIES.map(async currency => {
      const rate = parsePhpRate(
        await fetchJson(fetchFn, `${FOREX_API_BASE_URL}/${currency}`)
      );
      if (rate === null) throw new Error('Malformed forex payload');
      return [currency, rate] as const;
    })
  );
  let fetched = 0;
  for (const result of results) {
    if (result.status === 'fulfilled') {
      rates[result.value[0]] = result.value[1];
      fetched += 1;
    }
  }
  if (fetched > 0) {
    safeSet(storage, EXCHANGE_RATES_KEY, JSON.stringify(rates));
    safeSet(storage, EXCHANGE_LAST_FETCH_KEY, String(now()));
  }
  return rates;
}

function lastFetchMs(storage: StorageLike, key: string): number {
  const raw = safeGet(storage, key);
  return raw === null ? Number.NaN : Number.parseInt(raw, 10);
}

function browserStorage(win: Window): StorageLike {
  try {
    const storage = win.localStorage;
    // Access itself can throw in some privacy modes.
    storage.getItem(WEATHER_TEMP_KEY);
    return storage;
  } catch {
    return nullStorage;
  }
}

function initClockAndFeeds(doc: Document): void {
  const clockEl = doc.querySelector<HTMLElement>('[data-header-clock]');
  const tempEl = doc.querySelector<HTMLElement>('[data-header-temp]');
  const forexEl = doc.querySelector<HTMLElement>('[data-header-forex]');
  const win = doc.defaultView;
  if (!win || (!clockEl && !tempEl && !forexEl)) return;
  const root = (clockEl ?? tempEl ?? forexEl) as HTMLElement;
  if (root.dataset.headerWidgetsInit === 'true') return;
  root.dataset.headerWidgetsInit = 'true';

  if (clockEl) {
    const tick = () => {
      const now = new Date();
      clockEl.textContent = formatManilaDateTime(now);
      clockEl.setAttribute('datetime', now.toISOString());
    };
    tick();
    win.setInterval(tick, 1_000);
  }

  const storage = browserStorage(win);
  if (tempEl) tempEl.textContent = readCachedTemperature(storage);

  let rates = readCachedRates(storage);
  let currencyIndex = 0;
  const renderForex = () => {
    if (forexEl) {
      const currency = CURRENCIES[currencyIndex % CURRENCIES.length];
      forexEl.textContent = formatForexRate(currency, rates[currency]);
    }
  };
  renderForex();
  if (forexEl) {
    win.setInterval(() => {
      if (reducedMotion(win).matches) return;
      currencyIndex += 1;
      renderForex();
      forexEl.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: FOREX_FADE_MS,
        easing: 'ease-in-out',
      });
    }, FOREX_CYCLE_MS);
  }

  // Feeds never block first render: fetch only when idle, and only
  // when the cached value is older than its pre-Astro lifetime.
  scheduleIdle(() => {
    void (async () => {
      const now = Date.now();
      if (
        tempEl &&
        isStale(
          lastFetchMs(storage, WEATHER_LAST_FETCH_KEY),
          now,
          WEATHER_CACHE_TTL_MS
        )
      ) {
        tempEl.textContent = await fetchTemperatureC({ storage });
      }
      if (
        forexEl &&
        isStale(
          lastFetchMs(storage, EXCHANGE_LAST_FETCH_KEY),
          now,
          FOREX_CACHE_TTL_MS
        )
      ) {
        rates = await fetchExchangeRates({ storage });
        renderForex();
      }
    })();
  }, win);
}

/**
 * Mobile navigation: a native modal `<dialog>` (top layer, focus
 * trapped, Esc/back-gesture dismissal) with `closedby="any"` light
 * dismiss (wired in `dialog.ts`). Scroll containment is CSS
 * (`overscroll-behavior` on the dialog and its backdrop) — the page
 * behind is made inert by `showModal()`, so no body lock is needed.
 */
function initMobileNav(doc: Document): void {
  const dialog = doc.querySelector<HTMLDialogElement>('[data-mobile-nav]');
  const win = doc.defaultView;
  if (!dialog || !win || dialog.dataset.mobileNavInit === 'true') return;
  dialog.dataset.mobileNavInit = 'true';

  wireDialog(
    dialog,
    doc.querySelectorAll<HTMLElement>('[data-mobile-nav-open]'),
    dialog.querySelector<HTMLElement>('[data-mobile-nav-close]')
  );

  // The dialog is a small-screen pattern; close it if the viewport
  // grows to desktop size while it is open.
  const desktop = win.matchMedia('(min-width: 1024px)');
  const onDesktop = (event: MediaQueryListEvent) => {
    if (event.matches && dialog.open) dialog.close();
  };
  if (typeof desktop.addEventListener === 'function') {
    desktop.addEventListener('change', onDesktop);
  }
}

const HOVER_CLOSE_DELAY_MS = 150;

interface DropdownState {
  hoverOpened: boolean;
  pinned: boolean;
  timer: number | undefined;
}

/**
 * Desktop dropdowns: native `<details>` disclosures (click / tap /
 * Enter / Space toggle natively) that also open as a hover preview
 * on fine pointers. A click while hover-previewed pins the menu
 * open instead of toggling it shut; moving the pointer into the
 * panel (the trigger gap is a transparent padded bridge inside the
 * same `<details>`) keeps it open, and leaving closes it after a
 * short delay. Keyboard: Tab into the links pins it open, Tab away
 * closes it, Escape closes it and returns focus to the trigger.
 */
function initDesktopDropdowns(doc: Document): void {
  const win = doc.defaultView;
  const dropdowns = [
    ...doc.querySelectorAll<HTMLDetailsElement>('[data-desktop-dropdown]'),
  ];
  if (!win || dropdowns.length === 0) return;

  for (const details of dropdowns) {
    if (details.dataset.desktopDropdownInit === 'true') continue;
    details.dataset.desktopDropdownInit = 'true';
    const summary = details.querySelector<HTMLElement>('summary');
    if (!summary) continue;
    const state: DropdownState = {
      hoverOpened: false,
      pinned: false,
      timer: undefined,
    };
    const clearTimer = () => {
      if (state.timer !== undefined) win.clearTimeout(state.timer);
      state.timer = undefined;
    };
    const close = () => {
      clearTimer();
      state.hoverOpened = false;
      state.pinned = false;
      details.open = false;
    };
    const openPreview = () => {
      for (const other of dropdowns) {
        if (other !== details) other.open = false;
      }
      details.open = true;
    };

    details.addEventListener('pointerenter', event => {
      if (event.pointerType === 'touch') return;
      if (!win.matchMedia('(hover: hover)').matches) return;
      clearTimer();
      state.hoverOpened = true;
      openPreview();
    });
    details.addEventListener('pointerleave', () => {
      clearTimer();
      state.timer = win.setTimeout(() => {
        const focusInside =
          doc.activeElement !== null && details.contains(doc.activeElement);
        if (state.hoverOpened && !state.pinned && !focusInside) {
          close();
        }
      }, HOVER_CLOSE_DELAY_MS);
    });
    summary.addEventListener('click', event => {
      if (state.hoverOpened && details.open && !state.pinned) {
        // Clicking a hover preview pins it open (native toggle
        // would close it); a second click then closes it.
        event.preventDefault();
        state.hoverOpened = false;
        state.pinned = true;
      }
    });
    details.addEventListener('toggle', () => {
      if (!details.open) {
        state.hoverOpened = false;
        state.pinned = false;
      } else if (!state.hoverOpened) {
        state.pinned = true;
      }
    });
    details.addEventListener('focusin', event => {
      if (event.target !== summary) {
        state.pinned = true;
        state.hoverOpened = false;
      }
    });
    details.addEventListener('focusout', event => {
      const next = event.relatedTarget;
      if (next instanceof Node && details.contains(next)) return;
      state.pinned = false;
      if (!state.hoverOpened) close();
    });
    details.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || !details.open) return;
      event.preventDefault();
      event.stopPropagation();
      close();
      summary.focus();
    });
  }
}

/** Wire every header behaviour. Idempotent per document. */
export function initSiteHeader(doc: Document = document): void {
  initClockAndFeeds(doc);
  initMobileNav(doc);
  initDesktopDropdowns(doc);
}
