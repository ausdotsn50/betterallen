import { describe, expect, it } from 'vitest';
import {
  ContentValidationError,
  parseMarkdownDocument,
  parseServiceDocument,
} from './index';

describe('parseMarkdownDocument', () => {
  it('extracts title from first heading and description from first paragraph', () => {
    const doc = parseMarkdownDocument(
      '# Secure a Business Permit\n\n' +
        'All business owners are required to secure a permit.\n\n' +
        '## Requirements\n'
    );

    expect(doc.title).toBe('Secure a Business Permit');
    expect(doc.description).toBe(
      'All business owners are required to secure a permit.'
    );
  });

  it('joins a wrapped paragraph and strips inline formatting', () => {
    const doc = parseMarkdownDocument(
      '# Renew a Permit\n\nRenew **before** it expires,\nbring your old permit.\n'
    );

    expect(doc.description).toBe(
      'Renew before it expires, bring your old permit.'
    );
  });

  it('reads a blockquote first paragraph without the > marker', () => {
    const doc = parseMarkdownDocument(
      '# Renew a Permit\n\n> Renew an existing permit before expiry.\n'
    );

    expect(doc.description).toBe('Renew an existing permit before expiry.');
  });

  it('uses the first heading even when later headings exist', () => {
    const doc = parseMarkdownDocument(
      '# First Title\n\nFirst paragraph.\n\n# Second Title\n\nSecond.\n'
    );

    expect(doc.title).toBe('First Title');
    expect(doc.description).toBe('First paragraph.');
  });

  it('returns no title or description when the document has neither', () => {
    const doc = parseMarkdownDocument('Just some text.\n');

    expect(doc.title).toBeUndefined();
    expect(doc.description).toBeUndefined();
  });
});

describe('parseServiceDocument', () => {
  it('builds a document with slug and category from the file location', () => {
    const doc = parseServiceDocument(
      '# Secure a Permit\n\nApply for a permit in Allen.\n',
      {
        file: 'services/business/secure-a-permit.md',
        slug: 'secure-a-permit',
        categorySlug: 'business',
        section: 'services',
      }
    );

    expect(doc.slug).toBe('secure-a-permit');
    expect(doc.categorySlug).toBe('business');
    expect(doc.title).toBe('Secure a Permit');
    expect(doc.description).toBe('Apply for a permit in Allen.');
  });

  it('fails naming the file and field when the heading is missing', () => {
    let caught: unknown;
    try {
      parseServiceDocument('No heading here.\n\nA paragraph.\n', {
        file: 'services/business/no-heading.md',
        slug: 'no-heading',
        categorySlug: 'business',
        section: 'services',
      });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(ContentValidationError);
    const message = String(caught);
    expect(message).toContain('services/business/no-heading.md');
    expect(message).toContain('title');
  });

  it('fails naming the file and field when the first paragraph is missing', () => {
    expect(() =>
      parseServiceDocument('# Title Only\n\n| A | B |\n|---|---|\n', {
        file: 'services/business/title-only.md',
        slug: 'title-only',
        categorySlug: 'business',
        section: 'services',
      })
    ).toThrow(/title-only\.md.*description/);
  });

  it('reads the "Apply Online" row, and refuses other values', () => {
    const parse = (row: string) =>
      parseServiceDocument(`# T\n\nText.\n\n| A | B |\n|---|---|\n${row}\n`, {
        file: 'services/business/t.md',
        slug: 't',
        categorySlug: 'business',
        section: 'services',
      });
    expect(parse('| **Fees** | None |').onlineApplication).toBe(false);
    expect(parse('| **Apply Online** | Yes |').onlineApplication).toBe(true);
    expect(
      parse('| **Apply Online** | Yes. Ends soon. |').onlineApplication
    ).toBe(true);
    for (const value of ['No', '', 'Yesterday', 'Yes.', 'Yes.Soon']) {
      expect(() => parse(`| **Apply Online** | ${value} |`)).toThrow(
        /t\.md.*Apply Online/
      );
    }
  });
});
