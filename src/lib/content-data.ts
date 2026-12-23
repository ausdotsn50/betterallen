/**
 * Build-time bridge between the colocated content tree and Astro
 * pages (T6, #32). Server-only: pages call this from frontmatter /
 * `getStaticPaths`, never from a browser bundle.
 *
 * - `getContent()` runs T3 discovery over `content/` once per build
 *   and caches the result (module state is per-build in Astro).
 * - Markdown bodies and colocated images are exposed through Vite
 *   globs so Astro's own pipeline renders Markdown and optimizes
 *   images (`astro:assets` / `<Image>`), with no `public/images`
 *   string paths.
 * - About-page YAML lives in `content/about/` and is read here;
 *   UI dictionaries come from `src/lib/i18n.ts` (T7, #33);
 *   validating the About YAML is out of scope — the content
 *   layer schemas cover categories/documents/places/listings.
 */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { load as loadYamlDocument } from 'js-yaml';
import type { ImageMetadata, MDXContent } from 'astro';
import { discoverContent, type DiscoveredContent } from './content';
import {
  getDictionary,
  normalizeLocale,
  type Locale,
  type LocaleDictionary,
} from './i18n';

const contentRoot = join(process.cwd(), 'content');

let cached: Promise<DiscoveredContent> | undefined;

export function getContent(): Promise<DiscoveredContent> {
  cached ??= discoverContent(contentRoot).then(content => {
    for (const warning of content.warnings) {
      console.warn(`[content] ${warning}`);
    }
    return content;
  });
  return cached;
}

// ---------------------------------------------------------------------------
// Colocated images -> astro:assets metadata
// ---------------------------------------------------------------------------

const imageModules = import.meta.glob<{ default: ImageMetadata }>(
  '../../content/**/images/*.{jpg,jpeg,png,webp,avif,gif}',
  { eager: true }
);

function imageMap(): Map<string, ImageMetadata> {
  const map = new Map<string, ImageMetadata>();
  for (const [key, mod] of Object.entries(imageModules)) {
    const marker = 'content/';
    const at = key.indexOf(marker);
    if (at !== -1) map.set(key.slice(at), mod.default);
  }
  return map;
}

/**
 * Resolve a colocated image reference (`./images/caba.jpg`, relative
 * to a Category/listing folder given as a path under `content/`, e.g.
 * `tourism/beaches-resorts`) to build-optimized image metadata.
 * External http(s) images and missing files return `undefined`;
 * callers fall back to a plain `<img>` / no image.
 */
export function resolveContentImage(
  contentRelativeDir: string,
  imageRef: string | undefined
): ImageMetadata | undefined {
  if (!imageRef || /^https?:\/\//.test(imageRef)) return undefined;
  const clean = imageRef.replace(/^\.\//, '');
  return imageMap().get(`content/${contentRelativeDir}/${clean}`);
}

// ---------------------------------------------------------------------------
// Markdown bodies -> Astro Content components
// ---------------------------------------------------------------------------

interface MarkdownModule {
  Content: MDXContent;
  compiledContent: () => Promise<string>;
}

const markdownModules = import.meta.glob<MarkdownModule>(
  '../../content/**/*.md',
  { eager: true }
);

function markdownMap(): Map<string, MDXContent> {
  const map = new Map<string, MDXContent>();
  for (const [key, mod] of Object.entries(markdownModules)) {
    const marker = 'content/';
    const at = key.indexOf(marker);
    if (at !== -1) map.set(key.slice(at), mod.Content);
  }
  return map;
}

/**
 * Astro `<Content />` component for a discovered file
 * (`services/business/secure-a-business-permit.md`, relative to the
 * content root), or `undefined` when the file has no component.
 */
export function markdownContentFor(file: string): MDXContent | undefined {
  return markdownMap().get(`content/${file}`);
}

/**
 * HTML of a Service Document without its first heading, because the
 * page banner already shows that title as the `<h1>`.
 */
export async function serviceDocumentHtml(file: string): Promise<string> {
  const module = Object.entries(markdownModules).find(([key]) =>
    key.endsWith(`/content/${file}`)
  )?.[1];
  if (!module) throw new Error(`No Markdown module for ${file}`);
  const html = await module.compiledContent();
  return html.replace(/<h1\b[^>]*>[\s\S]*?<\/h1>/, '');
}

// ---------------------------------------------------------------------------
// About-page data + English UI dictionary (existing files, read once)
// ---------------------------------------------------------------------------

export interface AboutAllenData {
  name: string;
  province: string;
  region: string;
  description: string;
  history: string;
  geography: string;
  card_description: string;
  stats: Array<{
    label: string;
    value: string;
    sublabel?: string;
    asOf?: string;
    icon: string;
  }>;
  timeline: Array<{ year: string; event: string }>;
}

export interface AboutBetterGovData {
  name: string;
  tagline: string;
  url: string;
  description: string;
  mission: string;
  why: string;
  card_description: string;
  benefits: Array<{ audience: string; description: string; icon: string }>;
}

async function loadYamlFile<T>(relativePath: string): Promise<T> {
  const raw = await readFile(join(process.cwd(), relativePath), 'utf8');
  return loadYamlDocument(raw) as T;
}

let aboutAllen: Promise<AboutAllenData> | undefined;
let aboutBetterGov: Promise<AboutBetterGovData> | undefined;

export function getAboutAllen(): Promise<AboutAllenData> {
  aboutAllen ??= loadYamlFile<AboutAllenData>('content/about/allen.yaml');
  return aboutAllen;
}

export function getAboutBetterGov(): Promise<AboutBetterGovData> {
  aboutBetterGov ??= loadYamlFile<AboutBetterGovData>(
    'content/about/bettergov.yaml'
  );
  return aboutBetterGov;
}

export type UiStrings = LocaleDictionary;

/**
 * UI dictionary for `locale` (T7, #33), from the build-time modules
 * in `src/lib/i18n.ts`. Unknown locales fall back to English;
 * callers pass `Astro.currentLocale` so `/fil/…` pages get Filipino
 * chrome while content stays English.
 */
export async function getUiStrings(locale?: string | null): Promise<UiStrings> {
  return getDictionary(normalizeLocale(locale ?? undefined));
}

export type { Locale };
