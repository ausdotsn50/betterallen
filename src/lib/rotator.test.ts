import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createRotator, groupByWidth } from './rotator';

describe('groupByWidth', () => {
  it('packs consecutive items into groups that fit, counting gaps', () => {
    // 100 + 10 + 100 = 210 fits in 210; a third would need 320.
    expect(groupByWidth([100, 100, 100], 10, 210)).toEqual([
      [0, 2],
      [2, 3],
    ]);
    expect(groupByWidth([100, 100, 100], 10, 209)).toEqual([
      [0, 1],
      [1, 2],
      [2, 3],
    ]);
  });

  it('keeps everything in one group when it all fits', () => {
    expect(groupByWidth([50, 50], 8, 500)).toEqual([[0, 2]]);
  });

  it('gives an item wider than the bar its own group', () => {
    expect(groupByWidth([40, 900, 40], 8, 100)).toEqual([
      [0, 1],
      [1, 2],
      [2, 3],
    ]);
  });

  it('has no groups without items', () => {
    expect(groupByWidth([], 8, 100)).toEqual([]);
  });
});

describe('createRotator', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  const setup = (length = 3, playing = true) => {
    const shown: number[] = [];
    const rotator = createRotator({
      delay: 5_000,
      playing,
      onStep: index => shown.push(index),
    });
    rotator.setLength(length);
    return { rotator, shown };
  };

  it('steps every delay and wraps around', () => {
    const { shown } = setup();
    vi.advanceTimersByTime(4_999);
    expect(shown).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(shown).toEqual([1]);
    vi.advanceTimersByTime(10_000);
    expect(shown).toEqual([1, 2, 0]);
  });

  it('does not step with fewer than two steps', () => {
    const { shown } = setup(1);
    vi.advanceTimersByTime(20_000);
    expect(shown).toEqual([]);
  });

  it('stops on pause and starts again on play', () => {
    const { rotator, shown } = setup();
    rotator.setPlaying(false);
    vi.advanceTimersByTime(20_000);
    expect(shown).toEqual([]);
    rotator.setPlaying(true);
    vi.advanceTimersByTime(5_000);
    expect(shown).toEqual([1]);
  });

  it('waits a full delay after the last hold is released', () => {
    const { rotator, shown } = setup();
    vi.advanceTimersByTime(4_000);
    rotator.setHeld('pointer', true);
    rotator.setHeld('focus', true);
    vi.advanceTimersByTime(20_000);
    rotator.setHeld('pointer', false);
    vi.advanceTimersByTime(20_000);
    expect(shown).toEqual([]);
    rotator.setHeld('focus', false);
    vi.advanceTimersByTime(4_999);
    expect(shown).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(shown).toEqual([1]);
  });

  it('does not restart a paused rotator when a hold is released', () => {
    const { rotator, shown } = setup(3, false);
    rotator.setHeld('pointer', true);
    rotator.setHeld('pointer', false);
    vi.advanceTimersByTime(20_000);
    expect(shown).toEqual([]);
  });

  it('continues from the given step when the length changes', () => {
    const { rotator, shown } = setup(5);
    vi.advanceTimersByTime(15_000);
    rotator.setLength(3, 1);
    vi.advanceTimersByTime(10_000);
    expect(shown).toEqual([1, 2, 3, 2, 0]);
  });
});
