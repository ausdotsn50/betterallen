/**
 * The search box (`SearchBar.astro`): a list of results under a static
 * kapwa Input, as a small vanilla script. It follows the ARIA combobox
 * pattern: the focus stays in the box, the arrow keys move through the
 * results, Enter opens one, and Escape closes the list.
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
  const input = box.querySelector('input')!;
  const list = box.querySelector<HTMLElement>('[role="listbox"]')!;
  const status = box.querySelector<HTMLElement>('[data-search-empty]')!;
  const option = box.querySelector('template')!.content.firstElementChild!;
  const index: SearchEntry[] = JSON.parse(
    box.querySelector('script[type="application/json"]')!.textContent
  );
  const win = box.ownerDocument.defaultView!;
  let active = -1;

  const options = () => [
    ...list.querySelectorAll<HTMLAnchorElement>('[role="option"]'),
  ];

  const setActive = (position: number) => {
    active = position;
    options().forEach((el, i) => {
      el.setAttribute('aria-selected', String(i === position));
      if (i !== position) return;
      input.setAttribute('aria-activedescendant', el.id);
      el.scrollIntoView({ block: 'nearest' });
    });
    if (position < 0) input.removeAttribute('aria-activedescendant');
  };

  const close = () => {
    list.hidden = true;
    input.setAttribute('aria-expanded', 'false');
    setActive(-1);
  };

  // Open on the side with room, between the sticky header and the bottom
  // of the screen (or the on-screen keyboard).
  const place = () => {
    if (list.hidden) return;
    const view = win.visualViewport;
    const rect = input.getBoundingClientRect();
    const header = box.ownerDocument
      .querySelector('header')
      ?.getBoundingClientRect();
    const top = Math.max(view?.offsetTop ?? 0, header?.bottom ?? 0);
    const bottom = view ? view.offsetTop + view.height : win.innerHeight;
    const roomAbove = rect.top - top - 2 * GAP;
    const roomBelow = bottom - rect.bottom - 2 * GAP;
    const above = roomBelow < MAX_HEIGHT && roomAbove > roomBelow;
    const room = above ? roomAbove : roomBelow;
    list.style.inset = above
      ? `auto 0 calc(100% + ${GAP}px)`
      : `calc(100% + ${GAP}px) 0 auto`;
    list.style.maxHeight = `${Math.min(MAX_HEIGHT, room)}px`;
  };

  const render = () => {
    const results = searchEntries(index, input.value);
    status.textContent = '';
    if (!input.value.trim()) {
      close();
      return;
    }
    const items: HTMLElement[] = results.map((result, i) => {
      const el = option.cloneNode(true) as HTMLAnchorElement;
      el.id = `${list.id}-${i}`;
      el.href = result.href;
      el.querySelector('[data-title]')!.textContent = result.title;
      el.querySelector('[data-type]')!.textContent = result.typeLabel;
      el.querySelector('[data-description]')!.textContent =
        result.description ?? '';
      return el;
    });
    if (items.length === 0) {
      const empty = box.ownerDocument.createElement('p');
      empty.className = 'kapwa-body-sm-default p-4 text-center';
      empty.textContent = status.textContent = status.dataset.label ?? '';
      items.push(empty);
    }
    list.replaceChildren(...items);
    list.hidden = false;
    input.setAttribute('aria-expanded', 'true');
    setActive(-1);
    list.scrollTop = 0;
    place();
  };

  input.addEventListener('input', render);
  input.addEventListener('focus', render);
  input.addEventListener('blur', close);
  // Keep the focus in the box until a click opens its result.
  list.addEventListener('pointerdown', event => event.preventDefault());
  list.addEventListener('mousedown', event => event.preventDefault());
  input.addEventListener('keydown', event => {
    if (event.isComposing) return;
    if (event.key === 'Escape' && !list.hidden) {
      // The first Escape closes the list and keeps the text.
      event.preventDefault();
      close();
      return;
    }
    if (event.key === 'Enter' && !list.hidden && active >= 0) {
      event.preventDefault();
      options()[active].click();
      return;
    }
    const step =
      event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
    if (step === 0 || !input.value.trim()) return;
    event.preventDefault();
    if (list.hidden) render();
    const count = options().length;
    if (count === 0) return;
    setActive(
      active < 0 ? (step > 0 ? 0 : count - 1) : (active + step + count) % count
    );
  });
  (win.visualViewport ?? win).addEventListener('resize', place);

  // The box can be in use before this script loads.
  if (box.ownerDocument.activeElement === input) render();
}
