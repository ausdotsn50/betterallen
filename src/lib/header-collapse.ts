/**
 * Header collapse (#38): once the red and blue bars would have
 * scrolled away, slide the sticky header up by their height, and
 * slide it back near the top. The bars keep their space in the page,
 * so nothing shifts. Without JavaScript they stay open.
 */
export function initHeaderCollapse(doc: Document = document): void {
  const win = doc.defaultView;
  const bars = doc.querySelector<HTMLElement>('[data-header-bars]');
  const header = bars?.closest('header');
  if (!win || !bars || !header) return;

  const update = () => {
    const collapsed = win.scrollY > bars.offsetHeight;
    if (collapsed === bars.inert) return;
    const focused = doc.activeElement;
    // `inert` drops the focus too, but not every browser then sends
    // the `focusout` that releases the Hotline bar.
    if (collapsed && focused instanceof HTMLElement && bars.contains(focused)) {
      focused.blur();
    }
    bars.inert = collapsed;
    header.toggleAttribute('data-collapsed', collapsed);
  };
  win.addEventListener('scroll', update, { passive: true });
  update();
}
