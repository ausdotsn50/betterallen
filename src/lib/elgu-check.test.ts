import { describe, expect, it } from 'vitest';
import { activeServices, findChanges } from '../../scripts/check-elgu';

const service = (name: string, types: string[], extra = {}) => ({
  attributes: {
    name,
    is_active: 1,
    is_coming_soon: 0,
    application_statuses: types.map(type => ({ name: type, is_active: 1 })),
    ...extra,
  },
});

describe('activeServices', () => {
  it('leaves out inactive and "coming soon" services and types', () => {
    const births = service('PSA', ['BIRTH']);
    births.attributes.application_statuses.push({
      name: 'DEATH',
      is_active: 0,
    });
    expect(
      activeServices({
        data: [
          births,
          service('RPT', ['PAY'], { is_active: 0 }),
          service('CDL', ['INDIVIDUAL'], { is_coming_soon: 1 }),
        ],
      })
    ).toEqual({ PSA: ['BIRTH'] });
  });

  it('fails on a format that it does not know', () => {
    for (const answer of [null, {}, { data: 'x' }, { data: [{ id: 1 }] }]) {
      expect(() => activeServices(answer)).toThrow('new format');
    }
  });
});

describe('findChanges', () => {
  const expected = { BPLS: ['NEW', 'RENEWAL'], CDL: ['INDIVIDUAL'] };

  it('is empty when the site matches, in any order', () => {
    expect(
      findChanges(expected, { CDL: ['INDIVIDUAL'], BPLS: ['RENEWAL', 'NEW'] })
    ).toEqual([]);
  });

  it('names each removed and each new service and type', () => {
    expect(
      findChanges(expected, { BPLS: ['NEW', 'CHANGE'], RPT: ['PAY'] })
    ).toEqual([
      'BPLS does not offer RENEWAL now.',
      'BPLS offers a new type: CHANGE.',
      'The service CDL is not active on the site.',
      'The site has a new active service: RPT.',
    ]);
  });
});
