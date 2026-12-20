/**
 * Build-failing content validation errors.
 *
 * Every issue names the offending file and field so a Maintainer (or CI
 * log reader) can find the problem without running the site. Discovery
 * collects issues across all files and throws a single error, so one
 * build reports every problem at once.
 */

export interface ContentIssue {
  /** Path of the offending file, relative to the content root. */
  file: string;
  /** Field that failed, e.g. `places[0].description` or `icon`. */
  field: string;
  message: string;
}

export class ContentValidationError extends Error {
  readonly issues: ContentIssue[];

  constructor(issues: ContentIssue[]) {
    super(
      [
        `Content validation failed with ${issues.length} issue(s):`,
        ...issues.map(
          issue => `  ${issue.file}: ${issue.field}: ${issue.message}`
        ),
      ].join('\n')
    );
    this.name = 'ContentValidationError';
    this.issues = issues;
  }
}

export function formatIssues(issues: ContentIssue[]): string {
  return issues
    .map(issue => `${issue.file}: ${issue.field}: ${issue.message}`)
    .join('\n');
}
