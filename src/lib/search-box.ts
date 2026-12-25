/**
 * The search box (`SearchBar.astro`): a list of result links under a
 * static kapwa Input, as a small vanilla script. It keeps the keyboard
 * use from #43: Tab moves from the box into the results, Enter opens
 * the focused result, and the list closes when the focus leaves the box
 * and its results. The index is fetched once, when the visitor first
 * uses the box (#40).
 */
import { searchEntries, type SearchEntry } from './search';

/** The tallest the results can be, and their distance from the box. */
const MAX_HEIGHT = 384;
const GAP = 8;

export function initSearchBoxes(doc: Document = document): void {
  for (const box of doc.querySelectorAll<HTMLElement>('[data-search-box]')) {
    initSearchBox(box);
  }
}

function initSearchBox(box: HTMLElement): void {
  const doc = box.ownerDocument;
  const input = box.querySelector('input')!;
  const panel = box.querySelector<HTMLElement>(
    '[data-testid="search-results"]'
  )!;
  const status = box.querySelector<HTMLElement>('[data-search-status]')!;
  const item = box.querySelector('template')!.content.firstElementChild!;
  const {
    indexUrl = '',
    noResults = '',
    unavailable = '',
    servicesLabel = '',
    servicesHref = '',
    resultsLabel = '',
  } = box.dataset;
  let index: SearchEntry[] | 'failed' | null = null;
  let requested = false;
  const win = doc.defaultView!;

  const close = () => {
    panel.hidden = true;
  };

  // Open on the side with room, between the sticky header and the bottom
  // of the screen (or the on-screen keyboard).
  const place = () => {
    if (panel.hidden) return;
    const view = win.visualViewport;
    const rect = input.getBoundingClientRect();
    const header = doc.querySelector('header')?.getBoundingClientRect();
    const top = Math.max(view?.offsetTop ?? 0, header?.bottom ?? 0);
    const bottom = view ? view.offsetTop + view.height : win.innerHeight;
    const roomAbove = rect.top - top - 2 * GAP;
    const roomBelow = bottom - rect.bottom - 2 * GAP;
    const above = roomBelow < MAX_HEIGHT && roomAbove > roomBelow;
    const room = above ? roomAbove : roomBelow;
    panel.style.inset = above
      ? `auto 0 calc(100% + ${GAP}px)`
      : `calc(100% + ${GAP}px) 0 auto`;
    panel.style.maxHeight = `${Math.min(MAX_HEIGHT, room)}px`;
  };

  const createMessage = (text: string) => {
    const el = doc.createElement('p');
    el.className = 'kapwa-body-sm-default p-4 text-center';
    el.textContent = text;
    status.textContent = text;
    return el;
  };

  const createContent = (entries: SearchEntry[] | 'failed'): HTMLElement => {
    if (entries === 'failed') {
      const message = createMessage(unavailable);
      const services = doc.createElement('a');
      services.href = servicesHref;
      services.className =
        'font-medium text-(--color-kapwa-text-brand) underline';
      services.textContent = servicesLabel;
      message.append(' ', services);
      return message;
    }
    const results = searchEntries(entries, input.value);
    if (results.length === 0) return createMessage(noResults);
    const list = doc.createElement('ul');
    list.setAttribute('aria-label', resultsLabel);
    for (const result of results) {
      const li = item.cloneNode(true) as HTMLLIElement;
      const link = li.querySelector('a')!;
      link.href = result.href;
      link.querySelector('[data-title]')!.textContent = result.title;
      link.querySelector('[data-type]')!.textContent = result.typeLabel;
      const description = link.querySelector('[data-description]')!;
      if (result.description) description.textContent = result.description;
      else description.remove();
      list.append(li);
    }
    return list;
  };

  const render = () => {
    status.textContent = '';
    if (!input.value.trim() || index === null) {
      close();
      return;
    }
    panel.replaceChildren(createContent(index));
    panel.hidden = false;
    panel.scrollTop = 0;
    place();
  };

  // After a failure, the next focus or keystroke tries again. The message
  // stays until a request succeeds.
  const load = async () => {
    if (requested) return;
    requested = true;
    try {
      const response = await fetch(indexUrl);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      index = await response.json();
    } catch {
      requested = false;
      index = 'failed';
    }
    if (doc.activeElement === input) render();
  };

  const use = () => {
    render();
    void load();
  };

  input.addEventListener('input', use);
  input.addEventListener('focus', use);
  box.addEventListener('focusout', event => {
    // Stay open while the focus is on a result. When the visitor goes to
    // another window, the focused element stays the active one.
    if (box.contains(event.relatedTarget as Node | null)) return;
    if (box.contains(doc.activeElement)) return;
    close();
  });
  // Keep the focus in the box until a click opens its result.
  panel.addEventListener('pointerdown', event => event.preventDefault());
  panel.addEventListener('mousedown', event => event.preventDefault());
  (win.visualViewport ?? win).addEventListener('resize', place);

  // The box can be in use before this script loads.
  if (doc.activeElement === input || input.value) void load();
}
