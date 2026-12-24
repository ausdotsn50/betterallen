import { site } from '../config/site';

/** The "Page address" question of the Google Form. */
const PAGE_FIELD = 'entry.598639187';

/**
 * Address of the Google Form for website problems, which needs no
 * account. With a path, the form opens with the page address filled in.
 */
export function reportProblemUrl(path?: string) {
  const url = new URL(site.reportForm);
  if (path) {
    url.searchParams.set('usp', 'pp_url');
    url.searchParams.set(PAGE_FIELD, `${site.url}${path}`);
  }
  return url.href;
}

/**
 * Address of the GitHub form for website problems
 * (`.github/ISSUE_TEMPLATE/website-problem.yml`), for people with a
 * GitHub account. With a page, its title and address are filled in.
 */
export function githubIssueUrl(page?: { title: string; path: string }) {
  const url = new URL(`${site.repository}/issues/new`);
  url.searchParams.set('template', 'website-problem.yml');
  if (page) {
    url.searchParams.set('title', `Website problem: ${page.title}`);
    url.searchParams.set('page', `${site.url}${page.path}`);
  }
  return url.href;
}
