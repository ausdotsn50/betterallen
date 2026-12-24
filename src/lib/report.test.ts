import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { githubIssueUrl, reportProblemUrl } from './report';

describe('reportProblemUrl', () => {
  it('fills in the address of the page', () => {
    const url = new URL(reportProblemUrl('/services/a/b'));
    expect(url.origin).toBe('https://docs.google.com');
    expect(url.pathname).toMatch(/^\/forms\/d\/e\/[\w-]+\/viewform$/);
    expect(url.searchParams.get('entry.598639187')).toBe(
      'https://betterallen.org/services/a/b'
    );
  });

  it('leaves the form empty without a page', () => {
    expect(new URL(reportProblemUrl()).search).toBe('');
  });
});

describe('githubIssueUrl', () => {
  it('fills in the title and address of the page', () => {
    const url = new URL(
      githubIssueUrl({ title: 'Fees & Taxes', path: '/services/a/b' })
    );
    expect(url.origin + url.pathname).toBe(
      'https://github.com/xandreiAThome/betterallen/issues/new'
    );
    expect(url.searchParams.get('title')).toBe('Website problem: Fees & Taxes');
    expect(url.searchParams.get('page')).toBe(
      'https://betterallen.org/services/a/b'
    );
  });

  it('opens a form that exists and has the page field', () => {
    const params = new URL(githubIssueUrl()).searchParams;
    expect([...params.keys()]).toEqual(['template']);
    const file = `.github/ISSUE_TEMPLATE/${params.get('template')}`;
    expect(existsSync(file)).toBe(true);
    expect(readFileSync(file, 'utf8')).toContain('id: page');
  });
});
