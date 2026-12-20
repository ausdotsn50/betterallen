import { reducedMotion } from './reduced-motion';

/**
 * Home page reveals (#38): elements fade and rise once, on first view.
 *
 * The animation is CSS (`global.css`), so the first viewport animates
 * from the first paint and a failed script hides nothing. The script
 * only makes the elements below the viewport wait for their turn.
 */

/** Markup for one element that rises `distance` pixels. */
export function reveal(distance: number, durationMs = 500) {
  return {
    'data-reveal-distance': distance,
    style: `--reveal-distance:${distance}px;--reveal-duration:${durationMs}ms`,
  };
}

/** Markup for a parent whose elements appear one after the other. */
export function revealGroup(staggerMs: number, delayMs = 0) {
  return {
    'data-reveal-group': true,
    style: `--reveal-stagger:${staggerMs}ms;--reveal-delay:${delayMs}ms`,
  };
}

export function initReveals(doc: Document = document): void {
  const win = doc.defaultView;
  if (!win || reducedMotion(win).matches) return;
  const below = [
    ...doc.querySelectorAll<HTMLElement>('[data-reveal-distance]'),
  ].filter(el => el.getBoundingClientRect().top >= win.innerHeight);

  const observer = new IntersectionObserver(entries => {
    const shownPerGroup = new Map<Element | null, number>();
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      const el = target as HTMLElement;
      observer.unobserve(el);
      // Stagger only the elements that appear together.
      const group = el.closest('[data-reveal-group]');
      const position = shownPerGroup.get(group) ?? 0;
      shownPerGroup.set(group, position + 1);
      el.style.setProperty('--reveal-position', String(position));
      el.removeAttribute('data-reveal-pending');
    }
  });
  for (const el of below) {
    el.setAttribute('data-reveal-pending', '');
    observer.observe(el);
  }
}
