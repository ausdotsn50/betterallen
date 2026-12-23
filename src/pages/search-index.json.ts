import type { APIRoute } from 'astro';
import { getContent } from '../lib/content-data';
import { localePath } from '../lib/i18n';
import { buildSearchIndex } from '../lib/search';

/** The static search index, one file for each language. */
export const GET: APIRoute = async ({ currentLocale }) =>
  Response.json(
    buildSearchIndex(await getContent(), path =>
      localePath(currentLocale, path)
    )
  );
