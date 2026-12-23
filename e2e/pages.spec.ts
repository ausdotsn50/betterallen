import { expect, test, type APIRequestContext } from '@playwright/test';

/**
 * T6 (#32) page acceptance, against the built site.
 *
 * PRE_ASTRO_URLS is the `pre-astro` sitemap URL list (157 URLs from
 * `scripts/generate-sitemap.js` on the `pre-astro` tag), minus the
 * three unpublished draft categories excluded by ADR-0005. Every one
 * must still resolve in the Astro build (redirects followed). The
 * Place detail URLs in that list were dead 404s before T6 and must
 * now be real pages.
 */
const PRE_ASTRO_URLS = [
  '/',
  '/about',
  '/about/allen',
  '/about/bettergov',
  '/contact',
  '/government',
  '/government/barangays',
  '/government/elected-officials',
  '/government/elected-officials/committees',
  '/government/municipal-offices',
  '/services',
  '/services/agriculture-fisheries',
  '/services/agriculture-fisheries/access-free-inbred-and-hybrid-seeds-through-rcef',
  '/services/agriculture-fisheries/access-support-services-from-da-bfar-and-partner-agencies',
  '/services/agriculture-fisheries/enroll-in-the-registry-system-for-basic-sector-in-agriculture',
  '/services/agriculture-fisheries/get-free-insurance-for-crops-livestock-and-fisheries',
  '/services/agriculture-fisheries/get-free-vegetable-seeds-for-backyard-gardening',
  '/services/agriculture-fisheries/get-technical-assistance-on-crop-production-and-management',
  '/services/agriculture-fisheries/get-veterinary-services-for-your-farm-animals',
  '/services/business',
  '/services/business/amend-business-information-and-change-ownership-or-location',
  '/services/business/get-a-certification-of-no-business-record',
  '/services/business/renew-your-business-permit',
  '/services/business/request-a-certified-true-copy-of-your-business-permit',
  '/services/business/retire-or-close-a-business-operation',
  '/services/business/secure-a-business-permit',
  '/services/business/secure-an-occupational-permit',
  '/services/civil-registry',
  '/services/civil-registry/file-for-correction-of-clerical-error-change-of-name-or-change-of-gender',
  '/services/civil-registry/get-a-certificate-or-transcription-of-birth-death-or-marriage',
  '/services/civil-registry/get-a-certified-photocopy-or-certification-of-registration-documents',
  '/services/civil-registry/process-legal-instruments-through-the-civil-registrar',
  '/services/civil-registry/register-a-birth-death-or-marriage-document-late',
  '/services/civil-registry/register-a-birth-death-or-marriage-document-on-time',
  '/services/civil-registry/register-a-court-decree',
  '/services/disaster-preparedness',
  '/services/disaster-preparedness/attend-disaster-preparedness-lectures',
  '/services/disaster-preparedness/request-emergency-response-team-assistance',
  '/services/disaster-preparedness/request-simulation-exercises-and-drills',
  '/services/education',
  '/services/education/access-early-childhood-education-programs',
  '/services/employment',
  '/services/employment/access-dilp-livelihood-assistance',
  '/services/employment/access-tupad-assistance-for-displaced-workers',
  '/services/employment/apply-for-company-accreditation',
  '/services/employment/apply-for-leave',
  '/services/employment/apply-for-recruitment-activity-approval',
  '/services/employment/apply-for-the-government-internship-program',
  '/services/employment/apply-for-the-special-program-for-employment-of-students',
  '/services/employment/get-a-certificate-of-employment',
  '/services/employment/get-a-certification-of-earned-leave-credits',
  '/services/employment/get-a-contract-of-service-or-job-contract',
  '/services/employment/get-an-applicant-referral-letter-for-employment',
  '/services/employment/get-assistance-from-the-owwa-help-desk',
  '/services/employment/get-employment-and-career-coaching',
  '/services/employment/get-your-service-record',
  '/services/employment/request-a-job-posting',
  '/services/employment/request-employment-verification',
  '/services/employment/submit-a-job-application',
  '/services/employment/submit-documents-or-correspondence',
  '/services/garbage-waste-disposal',
  '/services/garbage-waste-disposal/garbage-collection-services',
  '/services/garbage-waste-disposal/garbage-collection-special-trip',
  '/services/health-services',
  '/services/health-services/access-family-planning-and-reproductive-health-services',
  '/services/health-services/access-nutrition-program-materials-and-resources',
  '/services/health-services/access-prenatal-and-child-health-services',
  '/services/health-services/enroll-in-philhealth-yakap-outpatient-services',
  '/services/health-services/enroll-in-supplemental-feeding-programs',
  '/services/health-services/get-dental-checkups-extractions-and-fillings',
  '/services/health-services/get-free-tb-screening-and-treatment-dots',
  '/services/health-services/get-general-medical-consultation-and-basic-emergency-care',
  '/services/health-services/get-leprosy-treatment-and-follow-up-care',
  '/services/health-services/get-nutrition-assessment-and-counseling',
  '/services/health-services/get-schistosomiasis-treatment-and-follow-up-care',
  '/services/health-services/join-nutrition-counseling-and-child-immunization-services',
  '/services/health-services/report-notifiable-or-vector-borne-diseases',
  '/services/health-services/request-a-medical-certificate-for-work-school-or-benefits',
  '/services/health-services/request-an-emergency-ambulance-transfer',
  '/services/health-services/secure-a-sanitary-permit-and-health-card',
  '/services/infrastructure-public-works',
  '/services/infrastructure-public-works/get-an-electrical-and-building-permit-or-occupancy-permit',
  '/services/infrastructure-public-works/get-an-electrical-permit',
  '/services/infrastructure-public-works/request-a-program-of-work',
  '/services/legislative',
  '/services/legislative/submit-an-ordinance-or-resolution-for-approval',
  '/services/social-welfare',
  '/services/social-welfare/access-intervention-and-diversion-programs-for-children-in-conflict-with-the-law',
  '/services/social-welfare/access-welfare-programs-for-socially-disadvantaged-women',
  '/services/social-welfare/apply-for-financial-assistance-during-crisis-situations',
  '/services/social-welfare/get-a-certificate-of-indigency-or-financial-assessment',
  '/services/social-welfare/get-a-person-with-disability-pwd-identification-card',
  '/services/social-welfare/get-a-senior-citizen-identification-card',
  '/services/social-welfare/get-a-solo-parent-identification-card',
  '/services/social-welfare/get-care-and-protection-for-children-in-need-of-special-assistance',
  '/services/social-welfare/get-pre-marriage-counseling',
  '/services/social-welfare/get-referral-letters-to-partner-agencies',
  '/services/social-welfare/request-a-social-case-study-report',
  '/services/tax-revenue',
  '/services/tax-revenue/apply-for-land-conversion',
  '/services/tax-revenue/get-a-certified-copy-of-your-tax-declaration',
  '/services/tax-revenue/get-a-community-tax-certificate',
  '/services/tax-revenue/get-an-official-receipt-for-civil-registry-matters',
  '/services/tax-revenue/get-a-property-certification-from-the-assessor',
  '/services/tax-revenue/get-a-tax-bill-or-letter-of-delinquency',
  '/services/tax-revenue/get-a-tax-clearance-or-certificate',
  '/services/tax-revenue/get-receipts-for-police-clearance-livestock-registration-and-other-fees',
  '/services/tax-revenue/pay-market-stall-rental-or-cemetery-lot-lease',
  '/services/tax-revenue/pay-your-mayors-business-permit',
  '/services/tax-revenue/pay-your-real-property-tax',
  '/services/tax-revenue/process-payroll-and-voucher-payments',
  '/services/tax-revenue/request-lot-subdivision-or-consolidation',
  '/services/tax-revenue/request-property-reclassification',
  '/services/tax-revenue/transfer-property-ownership-or-tax-declaration',
  '/services/tourism',
  '/services/tourism/apply-for-dot-accreditation-as-a-tourism-enterprise',
  '/services/tourism/file-a-tourism-related-complaint',
  '/services/tourism/get-tourism-related-certifications',
  '/services/tourism/get-tourist-information-services',
  '/services/tourism/request-tourism-data',
  '/tourism',
  '/tourism/beaches-resorts',
  '/tourism/beaches-resorts/bantayan-resort',
  '/tourism/beaches-resorts/ba-tonying-beach-resort',
  '/tourism/beaches-resorts/birmingham-hotel',
  '/tourism/beaches-resorts/buenos-diaz',
  '/tourism/beaches-resorts/caba-beach',
  '/tourism/beaches-resorts/domina-andrea-beach-club',
  '/tourism/beaches-resorts/imaga-rest-house',
  '/tourism/beaches-resorts/uma',
  '/tourism/cafes-dining',
  '/tourism/cafes-dining/bobbys-cafe',
  '/tourism/cafes-dining/don-macchiatos',
  '/tourism/cafes-dining/edwards-hill',
  '/tourism/cafes-dining/hungry-hurry',
  '/tourism/cafes-dining/jamies-kain',
  '/tourism/cafes-dining/mango-corner',
  '/tourism/cafes-dining/marias-garden',
  '/tourism/cafes-dining/marias-kitchen',
  '/tourism/cafes-dining/ngrande',
  '/tourism/cafes-dining/park-zone',
  '/tourism/cafes-dining/rams-food-haus',
  '/tourism/cafes-dining/reaprap',
  '/tourism/cafes-dining/sarahs',
  '/tourism/cafes-dining/sigad',
  '/tourism/cultural-heritage',
  '/tourism/cultural-heritage/allen-heritage-museum',
  '/tourism/hotels-lodging',
  '/tourism/hotels-lodging/birmingham-hotel',
  '/tourism/hotels-lodging/mamori-hotel',
  '/tourism/nature-outdoor',
  '/tourism/nature-outdoor/kinaguitman-falls',
  '/tourism/nature-outdoor/punta-rock-formation',
  '/tourism/nature-outdoor/tarangban-peak',
];

const DRAFT_URLS = [
  '/services/environment',
  '/services/housing-land-use',
  '/tourism/activities-recreation',
];

async function expectSeo(
  request: APIRequestContext,
  path: string,
  expected: { title: string; description?: string; image?: string }
) {
  const response = await request.get(path);
  expect(response.status(), path).toBe(200);
  const html = await response.text();

  expect(html, path).toContain(`<title>${expected.title}</title>`);
  if (expected.description) {
    expect(html, path).toContain(
      `name="description" content="${expected.description}"`
    );
    expect(html, path).toContain(
      `property="og:description" content="${expected.description}"`
    );
  }
  expect(html, path).toContain('property="og:title"');
  expect(html, path).toContain(
    `property="og:url" content="https://betterallen.org${path}"`
  );
  expect(html, path).toContain(
    `<link rel="canonical" href="https://betterallen.org${path}"`
  );
  const imageMeta = html.match(/property="og:image" content="([^"]+)"/);
  expect(imageMeta, path).not.toBeNull();
  if (expected.image) {
    expect(imageMeta![1]).toBe(expected.image);
  }
  return html;
}

test('every pre-astro URL (minus drafts) resolves in the new build', async ({
  request,
}) => {
  for (const path of PRE_ASTRO_URLS) {
    const response = await request.get(path);
    expect(response.status(), `${path} -> ${response.url()}`).toBe(200);
  }
});

test('draft categories and unknown paths are real 404s (no catch-all)', async ({
  request,
}) => {
  for (const path of [...DRAFT_URLS, '/no-such-page', '/some-random-doc']) {
    const response = await request.get(path, { maxRedirects: 0 });
    expect(response.status(), path).toBe(404);
    expect(await response.text(), path).toContain('Page not found');
  }
});

test('/government and /about redirect to their landing pages', async ({
  page,
  request,
}) => {
  // Static Astro redirects are meta-refresh pages (HTTP 200).
  const govHtml = await (await request.get('/government')).text();
  expect(govHtml).toContain('/government/elected-officials');
  await page.goto('/government');
  await expect(page).toHaveURL(/\/government\/elected-officials/);
  await expect(page.getByText(/Katrina Mae E\. Suan/).first()).toBeVisible();

  await page.goto('/about');
  await expect(page).toHaveURL(/\/about\/allen/);
  await expect(page.getByText('26,527')).toBeVisible();
});

test('layout chrome (header nav + footer) is on content pages', async ({
  request,
}) => {
  const html = await (await request.get('/services')).text();

  expect(html).toContain('href="/services"');
  expect(html).toContain('href="/tourism"');
  expect(html).toContain('href="/contact"');
  expect(html).toContain('href="https://transparency.betterallen.org"');
  expect(html).toContain('href="/government/elected-officials"');
  expect(html).toContain('Emergency hotline');
  expect(html).toContain('All content is public domain');
});

test('home renders hero, tourism preview, leaders, about and contact', async ({
  page,
}) => {
  await page.goto('/');
  await expect(
    page.getByRole('heading', { name: /BetterAllen/ }).first()
  ).toBeVisible();
  // Tourism preview places (preview:true entries)
  await expect(page.getByText('Caba Beach').first()).toBeVisible();
  // Executive leaders from the government listing
  await expect(page.getByText(/Katrina Mae E\. Suan/).first()).toBeVisible();
  await expect(page.getByText('About Allen & BetterGov')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Contact Us' })).toBeVisible();
});

test('raw HTML SEO from content for each route type', async ({ request }) => {
  await expectSeo(request, '/services/business', {
    title: 'Business and Livelihood | Municipality of Allen',
    description:
      'What permits and clearances you need, where to pay taxes or renew permits, and what livelihood or trade opportunities are offered.',
  });

  await expectSeo(request, '/services/business/secure-a-business-permit', {
    title: 'Secure a Business Permit | Municipality of Allen',
    description:
      "All business owners are required to secure a Business or Mayor's Permit before starting operations in Allen. Use the prescribed Unified Application Form and complete all requirements before the permit is issued.",
  });

  await expectSeo(request, '/tourism/beaches-resorts/caba-beach', {
    title: 'Caba Beach | Municipality of Allen',
    description:
      'A beautiful beachfront resort offering cottage rentals, swimming areas, and sunset views.',
  });

  await expectSeo(request, '/government/elected-officials', {
    title: 'Elected Officials | Municipality of Allen',
  });

  await expectSeo(request, '/contact', {
    title: 'Contact Us | Municipality of Allen',
    description:
      'Contact information and emergency hotlines for the Municipality of Allen',
  });
});

test('services index lists published categories only', async ({ page }) => {
  await page.goto('/services');
  await expect(
    page.getByRole('heading', { name: 'Local Government Services' })
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Business and Livelihood' })
  ).toBeVisible();
  await expect(page.getByText('Environment', { exact: true })).toHaveCount(0);
  await expect(page.getByText('Housing and Land Use')).toHaveCount(0);
});

test('service category lists its documents; document renders markdown body', async ({
  page,
  request,
}) => {
  await page.goto('/services/business');
  await expect(
    page.getByRole('link', { name: /Secure a Business Permit/ }).first()
  ).toBeVisible();

  await page.goto('/services/business/secure-a-business-permit');
  await expect(
    page.getByRole('heading', {
      name: 'Secure a Business Permit',
      exact: true,
    })
  ).toBeVisible();
  await expect(
    page.getByText(/Business Permits and Licensing/).first()
  ).toBeVisible();
  // Citizen-charter table from the Markdown body is real HTML.
  const html = await (
    await request.get('/services/business/secure-a-business-permit')
  ).text();
  // The facts of the first table are in the summary box.
  expect(html).toMatch(/<dt>Processing time<\/dt>\s*<dd>2 days/);
  expect(html).not.toContain('<table');

  const withFees = await (
    await request.get(
      '/services/civil-registry/get-a-certified-photocopy-or-certification-of-registration-documents'
    )
  ).text();
  expect(withFees).toContain('<table');
});

test('tourism index and category list places; place detail renders fully', async ({
  page,
  request,
}) => {
  await page.goto('/tourism');
  await expect(
    page.getByRole('heading', { name: 'Tourism' }).first()
  ).toBeVisible();
  // Scoped to <main>: the header's Tourism dropdown carries the
  // same category names (hidden until hovered/opened).
  await expect(
    page.locator('main').getByText('Beaches and Resorts').first()
  ).toBeVisible();
  await expect(page.getByText('Activities and Recreation')).toHaveCount(0);

  await page.goto('/tourism/beaches-resorts');
  await expect(
    page.getByRole('link', { name: /Caba Beach/ }).first()
  ).toBeVisible();

  // Structured entry: name, description, barangay, maps; optional
  // contact/social render only when present.
  await page.goto('/tourism/beaches-resorts/caba-beach');
  await expect(page.getByRole('heading', { name: 'Caba Beach' })).toBeVisible();
  await expect(page.getByText('Cabacungan').first()).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Open in Maps', exact: true })
  ).toHaveAttribute('href', 'https://maps.app.goo.gl/pq4zygcsmtvFeb98A');
  await expect(page.getByText('0966 185 3693')).toHaveCount(0);

  await page.goto('/tourism/beaches-resorts/birmingham-hotel');
  await expect(
    page.getByRole('link', { name: 'Call 0966 185 3693', exact: true })
  ).toHaveAttribute('href', 'tel:09661853693');

  // Colocated local images are build-optimized; the one external
  // place image stays an external URL.
  const localHtml = await (
    await request.get('/tourism/beaches-resorts/caba-beach')
  ).text();
  expect(localHtml).toContain('/_astro/');
  const externalHtml = await (
    await request.get('/tourism/cafes-dining/bobbys-cafe')
  ).text();
  expect(externalHtml).toContain(
    'https://static2.menufyy.com/bobbys-cafe-albums-1.jpg'
  );
});

test('government listings render elected officials, committees, offices, barangays, hotlines', async ({
  page,
}) => {
  await page.goto('/government/elected-officials');
  await expect(page.getByText(/Hon\. Katrina Mae E\. Suan/)).toBeVisible();
  await expect(page.getByText(/Hon\. Christian G\. Lao/)).toBeVisible();
  await expect(page.getByText(/Hon\. Apple P\. Cajandab/)).toBeVisible();

  await page.getByRole('link', { name: 'View committees' }).click();
  await expect(page).toHaveURL(/\/elected-officials\/committees$/);
  await expect(
    page.getByText('Appropriation, Budget & Finance').first()
  ).toBeVisible();
  await expect(page.getByText(/\d+ standing committees/)).toBeVisible();
  await page.getByRole('link', { name: 'Back to Elected Officials' }).click();
  await expect(page).toHaveURL(/\/elected-officials#sangguniang-bayan$/);
  // The sticky header does not cover the title.
  await expect
    .poll(() =>
      page.evaluate(() => {
        const box = (selector: string) =>
          document.querySelector(selector)!.getBoundingClientRect();
        const title = box('#legislative-branch');
        return title.top >= box('header').bottom && title.bottom <= innerHeight;
      })
    )
    .toBe(true);

  await page.goto('/government/municipal-offices');
  await expect(
    page.getByRole('heading', { name: "Local Civil Registrar's Office" })
  ).toBeVisible();

  await page.goto('/government/barangays');
  await expect(
    page.getByRole('main').getByRole('heading', { level: 2 })
  ).toHaveCount(20);
  await expect(page.getByText(/Jocelyn B\. Cadayong/)).toBeVisible();

  await page.goto('/government/hotlines');
  await expect(
    page.getByRole('heading', { name: 'Hotlines' }).first()
  ).toBeVisible();
  await expect(
    page.getByRole('link', { name: /Police Station/ }).first()
  ).toBeVisible();
});

test('about pages render Allen stats/timeline and BetterGov mission', async ({
  page,
}) => {
  await page.goto('/about/allen');
  await expect(page.getByText('26,527')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'History' })).toBeVisible();

  await page.goto('/about/bettergov');
  await expect(page.getByText(/volunteer project by Filipinos/)).toBeVisible();
  await expect(page.getByText('For Citizens')).toBeVisible();
});

for (const [width, beside] of [
  [360, false],
  [768, false],
  [1024, true],
  [1440, true],
] as const) {
  test(`About Allen sections fit the page at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/about/allen');
    for (const [name, content] of [
      ['History', page.getByRole('list', { name: 'Historical timeline' })],
      ['Geography', page.locator('figure')],
    ] as const) {
      const heading = await page
        .getByRole('heading', { name, exact: true })
        .boundingBox();
      const box = await content.boundingBox();
      expect(box!.x > heading!.x + heading!.width).toBe(beside);
      expect(box!.y > heading!.y + heading!.height).toBe(!beside);
    }
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth)
    ).toBe(width);
  });
}

test('contact page shows office hours and hotlines with no undefined env values', async ({
  page,
  request,
}) => {
  await page.goto('/contact');
  await expect(
    page.getByRole('heading', { name: 'Office Hours' })
  ).toBeVisible();
  await expect(page.getByText('Monday - Friday')).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Emergency Hotlines' })
  ).toBeVisible();
  await expect(
    page.getByRole('link', { name: /Police Station/ }).first()
  ).toBeVisible();

  const html = await (await request.get('/contact')).text();
  expect(html).not.toContain('undefined');
  expect(html).not.toContain('mailto:undefined');
  expect(html).not.toContain('tel:undefined');
});
