/** Defer non-critical work until the browser is idle. */
export function scheduleIdle(task: () => void, win: Window): void {
  type IdleWindow = Window & {
    requestIdleCallback?: (
      callback: () => void,
      options?: { timeout: number }
    ) => number;
  };
  const idleWindow = win as IdleWindow;
  if (typeof idleWindow.requestIdleCallback === 'function') {
    idleWindow.requestIdleCallback(task, { timeout: 2_000 });
  } else {
    win.setTimeout(task, 1_000);
  }
}
