import { expect, test } from '@playwright/test';

const WITH_LINKS = [
  '/services/business/secure-a-business-permit',
  '/tourism/beaches-resorts/buenos-diaz',
];
const WITHOUT_LINKS = [
  '/',
  '/services',
  '/services/business',
  '/government/hotlines',
  '/tourism',
  '/tourism/beaches-resorts',
  '/about/allen',
  '/contact',
];
const FORM_FIELD = 'entry.598639187';

for (const [prefix, formLabel, githubLabel] of [
  ['', 'Report a problem with this page', 'Report on GitHub'],
  ['/fil', 'Mag-ulat ng problema sa pahinang ito', 'Mag-ulat sa GitHub'],
]) {
  for (const path of WITH_LINKS.map(page => `${prefix}${page}`)) {
    test(`the report links on ${path} send its address`, async ({ page }) => {
      await page.goto(path);
      const href = async (name: string) =>
        new URL(
          (await page
            .getByRole('main')
            .getByRole('link', { name, exact: true })
            .getAttribute('href'))!
        );
      const address = `https://betterallen.org${path}`;
      const form = await href(formLabel);
      expect(form.hostname).toBe('docs.google.com');
      expect(form.searchParams.get(FORM_FIELD)).toBe(address);
      expect((await href(githubLabel)).searchParams.get('page')).toBe(address);
    });
  }
}

test('only a Service Document and a Place have the report links', async ({
  request,
}) => {
  for (const path of WITHOUT_LINKS) {
    const response = await request.get(path);
    expect(response.status(), path).toBe(200);
    expect(await response.text(), path).not.toContain(FORM_FIELD);
  }
});
