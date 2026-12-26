import { expect, it } from 'vitest';
import { phoneHref } from './phone';

it('makes a phone link with digits only', () => {
  expect(phoneHref('0966 185 3693')).toBe('tel:09661853693');
  expect(phoneHref('0968-549-5394')).toBe('tel:09685495394');
  expect(phoneHref('(055) 123 4567')).toBe('tel:0551234567');
  expect(phoneHref('+63 917 704 0680')).toBe('tel:+639177040680');
});
