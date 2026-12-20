import { describe, expect, it } from 'vitest';
import { fillHotline } from './hotlines';

describe('fillHotline', () => {
  it('puts the Hotline name and number into a message', () => {
    expect(
      fillHotline('{name} number copied: {number}', {
        name: 'K9 Unit',
        number: '09178004989',
      })
    ).toBe('K9 Unit number copied: 09178004989');
  });

  it('inserts names literally', () => {
    expect(
      fillHotline('Call {name}', { name: '$& {number}', number: '1' })
    ).toBe('Call $& {number}');
  });
});
