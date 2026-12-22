import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Search } from 'lucide-react';
import { searchEntries, type SearchEntry } from '../lib/search';

/** The tallest the results can be, and their distance from the box. */
const MAX_HEIGHT = 384;
const GAP = 8;

/**
 * Search Island (T8, #34): the one interactive piece restored from
 * the pre-Astro site. The index is a static file from the build
 * (`src/lib/search.ts`). This component fetches it once, when the
 * visitor first uses the box, because an index in the page HTML
 * delays the rest of the hero and shifts the layout (#40). It imports
 * no loaders, router, or i18n runtime.
 */
export default function SearchBar({
  indexUrl,
  servicesHref,
  placeholder = 'Search services...',
  noResultsLabel = 'No results found',
  unavailableLabel = 'Search is not available right now.',
  servicesLabel = 'Browse all services.',
  label = 'Search services',
  size = 'md',
}: {
  indexUrl: string;
  servicesHref: string;
  placeholder?: string;
  noResultsLabel?: string;
  unavailableLabel?: string;
  servicesLabel?: string;
  label?: string;
  size?: 'md' | 'lg';
}) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);
  const [index, setIndex] = useState<SearchEntry[] | 'failed' | null>(null);
  const results = useMemo(
    () => (Array.isArray(index) ? searchEntries(index, query) : []),
    [index, query]
  );

  // A failed request clears the flag, so the next focus or keystroke
  // tries again. The failure message stays until a request succeeds.
  const requested = useRef(false);
  const loadIndex = useCallback(async () => {
    if (requested.current) return;
    requested.current = true;
    try {
      const response = await fetch(indexUrl);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      setIndex(await response.json());
    } catch {
      requested.current = false;
      setIndex('failed');
    }
  }, [indexUrl]);

  // The box can be in use before this Island loads, and React does not
  // see those events. Pick up the focus and the text from the page.
  useEffect(() => {
    const input = inputRef.current;
    if (!input) return;
    if (input.value) setQuery(input.value);
    const inUse = document.activeElement === input;
    if (inUse) setFocused(true);
    if (inUse || input.value) loadIndex();
  }, [loadIndex]);

  const showResults = focused && query.trim().length > 0 && index !== null;

  // Open on the side with room, between the sticky header and the bottom
  // of the screen (or the on-screen keyboard).
  const [place, setPlace] = useState({ above: false, maxHeight: MAX_HEIGHT });
  useLayoutEffect(() => {
    const input = inputRef.current;
    if (!showResults || !input) return;
    const view = window.visualViewport;
    const update = () => {
      const box = input.getBoundingClientRect();
      const header = document.querySelector('header')?.getBoundingClientRect();
      const top = Math.max(view?.offsetTop ?? 0, header?.bottom ?? 0);
      const bottom = view ? view.offsetTop + view.height : window.innerHeight;
      const roomAbove = box.top - top - 2 * GAP;
      const roomBelow = bottom - box.bottom - 2 * GAP;
      const above = roomBelow < MAX_HEIGHT && roomAbove > roomBelow;
      const room = above ? roomAbove : roomBelow;
      setPlace({ above, maxHeight: Math.min(MAX_HEIGHT, room) });
    };
    update();
    const target = view ?? window;
    target.addEventListener('resize', update);
    return () => target.removeEventListener('resize', update);
  }, [showResults]);

  return (
    <div
      className="relative w-full text-left"
      onFocus={() => setFocused(true)}
      onBlur={event => {
        // Stay open while focus is on a result. When the visitor goes to
        // another window, the focused element stays the active one.
        const box = event.currentTarget;
        if (box.contains(event.relatedTarget)) return;
        if (box.contains(document.activeElement)) return;
        setFocused(false);
      }}
    >
      <label htmlFor={inputId} className="sr-only">
        {label}
      </label>
      <Search
        className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-primary-600"
        aria-hidden="true"
      />
      <input
        ref={inputRef}
        id={inputId}
        type="search"
        value={query}
        onChange={event => {
          setQuery(event.target.value);
          loadIndex();
        }}
        onFocus={loadIndex}
        placeholder={placeholder}
        className={`w-full rounded-full border-0 bg-white py-3 pl-11 pr-5 text-gray-700 shadow-sm focus:outline-none focus:ring-2 ${size === 'lg' ? 'h-14 text-base focus:ring-4 focus:ring-primary-300' : 'h-11 text-sm focus:ring-primary-600'}`}
      />
      {showResults && (
        <div
          data-testid="search-results"
          className={`absolute left-0 right-0 z-20 overflow-y-auto rounded-lg border border-gray-300 bg-white text-left shadow-lg ${place.above ? 'bottom-full mb-2' : 'top-full mt-2'}`}
          style={{ maxHeight: place.maxHeight }}
          // Keep the input focused/blur state from hiding results
          // before a click navigates.
          onMouseDown={event => event.preventDefault()}
        >
          {index === 'failed' ? (
            <p className="p-4 text-center text-sm text-gray-700">
              {unavailableLabel}{' '}
              <a
                href={servicesHref}
                className="font-medium text-primary-700 underline"
              >
                {servicesLabel}
              </a>
            </p>
          ) : results.length > 0 ? (
            <ul aria-label="Search results">
              {results.map(result => (
                <li
                  key={result.href}
                  className="border-b border-gray-100 last:border-b-0"
                >
                  <a
                    href={result.href}
                    className="block px-4 py-2 hover:bg-primary-50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary-600"
                  >
                    <span className="block text-sm font-medium leading-5 text-gray-900">
                      {result.title}{' '}
                      <span className="whitespace-nowrap rounded-full bg-blue-100 px-2 py-0.5 align-middle text-xs font-medium text-blue-700">
                        {result.typeLabel}
                      </span>
                    </span>
                    {result.description && (
                      <span className="block truncate text-xs leading-4 text-gray-600">
                        {result.description}
                      </span>
                    )}
                  </a>
                </li>
              ))}
            </ul>
          ) : (
            <p className="p-4 text-center text-sm text-gray-500">
              {noResultsLabel}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
