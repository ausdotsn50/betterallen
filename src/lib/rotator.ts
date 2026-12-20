/**
 * Timed rotation shared by the Hotline bar and the tourism hero
 * (#38). No DOM access, so the timing rules are unit-tested.
 */

export interface Rotator {
  readonly playing: boolean;
  setPlaying(playing: boolean): void;
  /**
   * Suspend rotation for `reason` (pointer, focus, …) without
   * changing what the pause button says.
   */
  setHeld(reason: string, held: boolean): void;
  setLength(length: number, index?: number): void;
}

export function createRotator(options: {
  delay: number;
  playing: boolean;
  onStep: (index: number) => void;
}): Rotator {
  const holds = new Set<string>();
  let { playing } = options;
  let length = 0;
  let index = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;

  // Every change restarts the full delay, so a step never follows
  // directly after a release.
  const restart = () => {
    clearTimeout(timer);
    if (!playing || holds.size > 0 || length < 2) return;
    timer = setTimeout(() => {
      index = (index + 1) % length;
      options.onStep(index);
      restart();
    }, options.delay);
  };

  return {
    get playing() {
      return playing;
    },
    setPlaying(next) {
      playing = next;
      restart();
    },
    setHeld(reason, held) {
      if (held) holds.add(reason);
      else holds.delete(reason);
      restart();
    },
    setLength(next, nextIndex = 0) {
      length = next;
      index = nextIndex;
      restart();
    },
  };
}

/**
 * Split items into `[start, end)` groups that fit in `available`
 * pixels. An item that is wider than that gets its own group.
 */
export function groupByWidth(
  widths: number[],
  gap: number,
  available: number
): Array<[number, number]> {
  const groups: Array<[number, number]> = [];
  let used = 0;
  widths.forEach((width, index) => {
    const group = groups.at(-1);
    if (group && used + gap + width <= available) {
      group[1] = index + 1;
      used += gap + width;
    } else {
      groups.push([index, index + 1]);
      used = width;
    }
  });
  return groups;
}
