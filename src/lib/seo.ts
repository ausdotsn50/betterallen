import { site } from '../config/site';

export interface SeoInput {
  title?: string;
  description?: string;
  keywords?: string;
  image?: string;
  path?: string;
  type?: string;
}

export interface SeoMeta {
  title: string;
  description: string;
  keywords: string;
  canonical: string;
  image: string;
  siteName: string;
  type: string;
}

function absoluteUrl(pathOrUrl: string): string {
  if (/^https?:\/\//.test(pathOrUrl)) {
    return pathOrUrl;
  }
  const path = pathOrUrl.startsWith('/') ? pathOrUrl : `/${pathOrUrl}`;
  return `${site.url}${path}`;
}

export function buildSeoMeta(input: SeoInput = {}): SeoMeta {
  const path = input.path ?? '/';
  const canonical = absoluteUrl(path);
  const image = absoluteUrl(input.image ?? site.ogImage);

  return {
    title: input.title
      ? `${input.title} | ${site.name}`
      : `${site.name} - Community Information Portal`,
    description: input.description ?? site.description,
    keywords: input.keywords ?? site.keywords,
    canonical,
    image,
    siteName: site.name,
    type: input.type ?? 'website',
  };
}
