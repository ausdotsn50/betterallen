/**
 * Allen's official eLGU site, made by DICT, where residents send an
 * Online Application. The services there have no addresses of their
 * own, so every "Apply online" button opens the home page.
 *
 * `scripts/check-elgu.ts` compares the site with this file each week.
 */
export const elgu = {
  url: 'https://elgu-allen-northern-samar.e.gov.ph',
  /** The list that the eLGU home page loads. DICT does not document it. */
  servicesUrl:
    'https://elgu-allen-northern-samar-ws.e.gov.ph/api/v1/taxpayers/module_systems',
  /** Active services by their eLGU code, with their application types. */
  services: {
    BPLS: ['NEW', 'RENEWAL', 'CHANGE', 'QUARTERLY', 'DELINQUENT', 'RETIREMENT'],
    PSA: ['BIRTH CERTIFICATE', 'MARRIAGE CERTIFICATE', 'DEATH CERTIFICATE'],
    CDL: ['INDIVIDUAL', 'CORPORATION'],
  } as Record<string, string[]>,
};
