import { scheduleIdle } from './idle';
import { createRotatorWithButton } from './rotation-button';

/**
 * Tourism hero (#38): crossfade the featured Places. The first photo
 * is in the page. The others wait in a `<template>` until the page
 * has loaded, or until play is pressed with reduced motion.
 */
export function initHeroPhotos(doc: Document = document): void {
  const win = doc.defaultView;
  const root = doc.querySelector<HTMLElement>('[data-hero-photos]');
  const template = root?.querySelector('template');
  const first = root?.querySelector<HTMLElement>('img');
  const button = root?.querySelector<HTMLButtonElement>(
    '[data-rotation-button]'
  );
  if (!win || !template || !first || !button) return;

  let photos = [first];
  let current = first;
  const rotator = createRotatorWithButton(win, button, index => {
    current.removeAttribute('data-active');
    current = photos[index];
    current.setAttribute('data-active', '');
  });

  let loading = false;
  const loadOthers = () => {
    if (loading) return;
    loading = true;
    const fragment = doc.importNode(template.content, true);
    const others = [...fragment.querySelectorAll('img')];
    const ready = new Set<HTMLElement>([first]);
    template.before(fragment);
    for (const photo of others) {
      // Never fade to a photo that the browser cannot draw yet.
      photo.decode().then(
        () => {
          ready.add(photo);
          photos = [first, ...others].filter(el => ready.has(el));
          button.hidden = false;
          rotator.setLength(photos.length, photos.indexOf(current));
        },
        () => photo.remove()
      );
    }
  };

  if (!rotator.playing) {
    button.hidden = false;
    button.addEventListener('click', loadOthers, { once: true });
  } else if (doc.readyState === 'complete') {
    scheduleIdle(loadOthers, win);
  } else {
    win.addEventListener('load', () => scheduleIdle(loadOthers, win), {
      once: true,
    });
  }
}
