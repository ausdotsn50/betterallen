import { describe, expect, it } from 'vitest';
import {
  formatGovName,
  splitHeadStatus,
  toTitleCase,
  withoutMunicipality,
} from './stringUtils';

describe('withoutMunicipality', () => {
  it.each(['-', '–', '—'])('removes the ending after "%s"', dash => {
    expect(
      withoutMunicipality(`Get a Permit ${dash} Municipality of Allen`)
    ).toBe('Get a Permit');
  });

  it('keeps other titles, and the words inside a title', () => {
    expect(withoutMunicipality('Follow-up Care')).toBe('Follow-up Care');
    expect(withoutMunicipality('Municipality of Allen - Taxes')).toBe(
      'Municipality of Allen - Taxes'
    );
  });
});

describe('splitHeadStatus', () => {
  it('separates the status from the name', () => {
    expect(splitHeadStatus('CARLO T. OMBROG - OIC')).toEqual({
      name: 'CARLO T. OMBROG',
      status: 'Officer in Charge',
    });
    expect(splitHeadStatus('ART WENSO G. TAN - DESIGNATE')).toEqual({
      name: 'ART WENSO G. TAN',
      status: 'Designate',
    });
  });

  it('keeps a name without a status, also with a hyphen', () => {
    expect(splitHeadStatus('ANTONETE JE-ANN F. CABAHUG')).toEqual({
      name: 'ANTONETE JE-ANN F. CABAHUG',
    });
  });
});

describe('office titles', () => {
  it('keeps PESO in capitals', () => {
    expect(toTitleCase(formatGovName('PESO MANAGER', 'department'))).toBe(
      'PESO Manager'
    );
  });
});
