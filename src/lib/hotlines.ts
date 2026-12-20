import { copyText } from './clipboard';
import type { Hotline } from './content';
import { wireDialog } from './dialog';
import { createRotatorWithButton } from './rotation-button';
import { groupByWidth } from './rotator';

/** Fill `{name}` and `{number}` in a dictionary message. */
export function fillHotline(
  template: string,
  hotline: Pick<Hotline, 'name' | 'number'>
): string {
  return template.replace(
    /\{(name|number)\}/g,
    (_, key: 'name' | 'number') => hotline[key]
  );
}

/**
 * The rotating Hotline bar (#38): Hotlines in groups that fit the
 * screen. Without JavaScript the bar is a scrollable row of `tel:`
 * links; here each link becomes a button that copies the number.
 */
function initHotlineBar(doc: Document, win: Window): void {
  const bar = doc.querySelector<HTMLElement>('[data-hotline-bar]');
  const viewport = bar?.querySelector<HTMLElement>('[data-hotline-viewport]');
  const track = viewport?.querySelector<HTMLElement>('ul');
  const button = bar?.querySelector<HTMLButtonElement>(
    '[data-rotation-button]'
  );
  const allLink = bar?.querySelector<HTMLElement>('[data-hotline-panel-open]');
  if (!viewport || !track || !button || !allLink) return;
  const items = [...track.children] as HTMLElement[];

  for (const link of track.querySelectorAll('a')) {
    const copy = doc.createElement('button');
    copy.type = 'button';
    copy.className = link.className;
    copy.title = viewport.dataset.copyTitle ?? '';
    copy.dataset.copyName = link.dataset.name;
    copy.dataset.copyNumber = link.dataset.number;
    copy.append(...link.childNodes);
    link.replaceWith(copy);
  }
  viewport.scrollLeft = 0;
  viewport.dataset.ready = '';

  let groups: Array<[number, number]> = [];
  let firstShown = 0;
  const show = (group: number) => {
    const [start, end] = groups[group];
    firstShown = start;
    items.forEach((item, index) => {
      item.inert = index < start || index >= end;
    });
    const offset = items[start].offsetLeft - items[0].offsetLeft;
    track.style.transform = `translateX(${-offset}px)`;
  };
  const rotator = createRotatorWithButton(win, button, show);

  // Not the pause button: a hold there would make play do nothing.
  for (const zone of [viewport, allLink]) {
    zone.addEventListener('pointerenter', () =>
      rotator.setHeld('pointer', true)
    );
    zone.addEventListener('pointerleave', () =>
      rotator.setHeld('pointer', false)
    );
    zone.addEventListener('focusin', event => {
      // Keyboard focus only: a click must not stop the bar for good.
      const { target } = event;
      rotator.setHeld(
        'focus',
        target instanceof Element && target.matches(':focus-visible')
      );
    });
    zone.addEventListener('focusout', () => rotator.setHeld('focus', false));
  }

  // Runs once at the start, then when the bar or the text resizes.
  const observer = new ResizeObserver(() => {
    if (viewport.clientWidth === 0) return;
    groups = groupByWidth(
      items.map(item => item.getBoundingClientRect().width),
      Number.parseFloat(win.getComputedStyle(track).columnGap) || 0,
      viewport.clientWidth
    );
    if (groups.length === 0) return;
    const group = groups.findIndex(([, end]) => firstShown < end);
    show(group);
    button.hidden = groups.length < 2;
    rotator.setLength(groups.length, group);
  });
  observer.observe(viewport);
  observer.observe(track);
}

const COPIED_MESSAGE_MS = 4_000;
// Longer, so there is time to write the number down.
const COPY_FAILED_MESSAGE_MS = 12_000;

function initCopyButtons(doc: Document, win: Window): void {
  const toast = doc.querySelector<HTMLElement>('[data-hotline-toast]');
  if (!toast) return;
  const { copied = '', copyFailed = '' } = toast.dataset;
  let clear = () => {};

  for (const button of doc.querySelectorAll<HTMLElement>(
    '[data-copy-number][hidden]'
  )) {
    button.hidden = false;
  }
  doc.addEventListener('click', async event => {
    const button =
      event.target instanceof Element
        ? event.target.closest<HTMLElement>('[data-copy-number]')
        : null;
    if (!button) return;
    const { copyName: name = '', copyNumber: number = '' } = button.dataset;
    const dialog = button.closest('dialog');
    const ok = await copyText(number, dialog ?? doc.body);

    // A modal dialog makes the toast inert, so it has its own line.
    const status =
      (dialog?.open &&
        dialog.querySelector<HTMLElement>('[data-hotline-status]')) ||
      toast;
    const message = fillHotline(ok ? copied : copyFailed, { name, number });
    // VoiceOver skips a repeated message unless the text differs.
    const repeated = status.textContent === message;
    clear();
    status.textContent = repeated ? `${message}\u00a0` : message;
    status.toggleAttribute('data-failed', !ok);
    button.toggleAttribute('data-copy-done', ok);
    const timer = win.setTimeout(
      () => clear(),
      ok ? COPIED_MESSAGE_MS : COPY_FAILED_MESSAGE_MS
    );
    clear = () => {
      win.clearTimeout(timer);
      status.textContent = '';
      button.removeAttribute('data-copy-done');
    };
  });
}

/** Wire the Hotline bar, the Hotline panel, and all copy buttons. */
export function initHotlines(doc: Document = document): void {
  const win = doc.defaultView;
  if (!win) return;
  const panel = doc.querySelector<HTMLDialogElement>('[data-hotline-panel]');
  if (panel) {
    wireDialog(
      panel,
      doc.querySelectorAll<HTMLElement>('[data-hotline-panel-open]'),
      panel.querySelector<HTMLElement>('[data-hotline-panel-close]')
    );
  }
  initCopyButtons(doc, win);
  initHotlineBar(doc, win);
}
