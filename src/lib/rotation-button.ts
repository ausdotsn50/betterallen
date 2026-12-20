import { reducedMotion } from './reduced-motion';
import { createRotator, type Rotator } from './rotator';

export const ROTATION_DELAY_MS = 5_000;

/**
 * A rotator with its pause/play button (`RotationButton.astro`).
 * With reduced motion it starts paused, and play opts in.
 */
export function createRotatorWithButton(
  win: Window,
  button: HTMLButtonElement,
  onStep: (index: number) => void
): Rotator {
  const reduced = reducedMotion(win);
  const rotator = createRotator({
    delay: ROTATION_DELAY_MS,
    playing: !reduced.matches,
    onStep,
  });
  const setPlaying = (playing: boolean) => {
    rotator.setPlaying(playing);
    button.dataset.playing = String(playing);
    const { pauseLabel = '', playLabel = '' } = button.dataset;
    button.setAttribute('aria-label', playing ? pauseLabel : playLabel);
  };
  setPlaying(rotator.playing);
  button.addEventListener('click', () => setPlaying(!rotator.playing));
  reduced.addEventListener('change', () => {
    if (reduced.matches) setPlaying(false);
  });
  return rotator;
}
