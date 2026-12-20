/**
 * Shared wiring for the site's native modal `<dialog>`s: the mobile
 * menu and the Hotline panel. `showModal()` gives the top layer, the
 * inert page, the focus trap, and Escape. An opener can be a link:
 * without JavaScript it still goes to its page.
 */
export function wireDialog(
  dialog: HTMLDialogElement,
  openers: Iterable<HTMLElement>,
  closeButton: HTMLElement | null
): void {
  const buttons = [...openers];
  const setExpanded = (expanded: boolean) => {
    for (const button of buttons) {
      button.setAttribute('aria-expanded', String(expanded));
    }
  };
  setExpanded(false);
  for (const button of buttons) {
    button.setAttribute('aria-haspopup', 'dialog');
    button.addEventListener('click', event => {
      // Leave "open in a new tab" clicks on links alone.
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) {
        return;
      }
      event.preventDefault();
      if (dialog.open) return;
      dialog.showModal();
      setExpanded(true);
    });
  }
  closeButton?.addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => setExpanded(false));
  if (!('closedBy' in HTMLDialogElement.prototype)) wireLightDismiss(dialog);
}

/**
 * Light dismiss where `closedby="any"` is unsupported (Safari):
 * require both press and release outside the dialog's box.
 */
function wireLightDismiss(dialog: HTMLDialogElement): void {
  const outside = (event: PointerEvent) => {
    const rect = dialog.getBoundingClientRect();
    return (
      event.clientX < rect.left ||
      event.clientX > rect.right ||
      event.clientY < rect.top ||
      event.clientY > rect.bottom
    );
  };
  let pressedOutside = false;
  dialog.addEventListener('pointerdown', event => {
    pressedOutside = outside(event);
  });
  dialog.addEventListener('pointerup', event => {
    if (pressedOutside && outside(event)) dialog.close();
  });
}
