export interface PageScripts {
  path: string;
  scripts: string[];
}

export interface PageJsSummary {
  path: string;
  bytes: number;
}

export interface JsBudgetSummary {
  totalBytes: number;
  pagesWithJs: PageJsSummary[];
  zeroJsPages: number;
  pageCount: number;
  missing: string[];
}

export interface JsBudgets {
  maxPageBytes: number;
  maxTotalBytes: number;
}

export const DEFAULT_BUDGETS: JsBudgets;

export function scriptSrcsFromHtml(html: string): string[];

export function summarizePages(
  pages: PageScripts[],
  fileSizes: Map<string, number>,
  dependencies?: Map<string, string[]>
): JsBudgetSummary;

export function jsDependenciesFromSource(
  source: string,
  fromRoute: string
): string[];

export function findBudgetViolations(
  summary: JsBudgetSummary,
  budgets: JsBudgets
): string[];
