/** The visitor's live reduced-motion preference. */
export function reducedMotion(win: Window): MediaQueryList {
  return win.matchMedia('(prefers-reduced-motion: reduce)');
}
