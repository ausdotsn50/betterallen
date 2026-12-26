/**
 * Arranges the HTML of a Service Document for its page: the facts for
 * the summary box, then the sections in the order that a citizen needs
 * (who, what to bring, steps). Text that fits no known place stays
 * visible: an unknown table row or contact line goes to the summary
 * box, and an unknown section keeps its position.
 */
import { readApplyOnline } from './apply-online';
import { phoneHref } from './phone';

export interface Fact {
  label: string;
  html: string;
}

export interface ServiceSection {
  id: string;
  title: string;
  html: string;
  /** The steps, when the service also has an Online Application. */
  hasOnline?: boolean;
}

export interface ServicePage {
  facts: Fact[];
  office?: string;
  /** The desk to go to, when it differs from `office`. */
  desk?: string;
  address?: { html: string; mapUrl?: string };
  hours?: string;
  /** `href` is missing when the number is not a valid one to call. */
  phone?: { text: string; href?: string };
  email?: string;
  facebook?: string;
  /** Set when the service has an Online Application. */
  online?: {
    reminder?: string;
    /** Name of the service on the eLGU site. */
    service?: string;
  };
  /** Office terms, for the end of the page. */
  transaction: string[];
  /** The remark at the end of the document. */
  note?: string;
  sections: ServiceSection[];
}

const textOf = (html: string) =>
  html
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim();

const hrefOf = (html: string) => html.match(/href="([^"]+)"/)?.[1];

/** Split before each match of `heading`, which starts every part. */
const splitAt = (html: string, heading: RegExp) =>
  html.split(new RegExp(`(?=${heading.source})`));

function splitSections(html: string): ServiceSection[] {
  return splitAt(html, /<h2\b/)
    .filter(part => part.startsWith('<h2'))
    .map(part => {
      const [, attrs, title, body] = part.match(
        /^<h2\b([^>]*)>([\s\S]*?)<\/h2>([\s\S]*)$/
      )!;
      return {
        id: attrs.match(/id="([^"]+)"/)?.[1] ?? '',
        title: title.trim(),
        html: body.trim(),
      };
    });
}

/** Checkboxes that a citizen can tick, each with its text as the label. */
export function labelChecklists(html: string): string {
  return html.replace(
    /<input type="checkbox"[^>]*>\s*([\s\S]*?)(?=\s*(?:<\/li>|<\/p>|<ul|<ol|<p>))/g,
    (_, text: string) => {
      const [, item, source] = text.match(
        /^([\s\S]*?)\s+[—–-]\s+<em>([^<]+)<\/em>$/
      ) ?? [undefined, text, undefined];
      // "Barangay Hall" is a source, "any government-issued ID" is not.
      const from = source && /^[A-Z]/.test(source) ? 'From: ' : '';
      const detail = source ? `<small>${from}${source}</small>` : '';
      return `<label><input type="checkbox"><span>${item}${detail}</span></label>`;
    }
  );
}

/** "Step 1: …" headings become a numbered list, one list per group. */
export function numberSteps(html: string): string {
  const parts = splitAt(html, /<h3\b/);
  const isStep = (part: string) => /^<h3\b[^>]*>\s*Step \d+[:.]/.test(part);
  if (!parts.some(isStep)) return html;
  const grouped = parts.some(p => p.startsWith('<h3') && !isStep(p));
  const tag = grouped ? 'h4' : 'h3';
  let inList = false;
  let out = '';
  for (const part of parts) {
    const step = isStep(part);
    if (step && !inList) out += '<ol class="service-steps">';
    if (!step && inList) out += '</ol>';
    inList = step;
    out += step
      ? `<li>${part.replace(
          /^<h3\b([^>]*)>\s*Step \d+[:.]\s*([\s\S]*?)<\/h3>/,
          `<${tag}$1>$2</${tag}>`
        )}</li>`
      : part;
  }
  return inList ? `${out}</ol>` : out;
}

function phoneOf(html: string): ServicePage['phone'] {
  const text = textOf(html);
  const digits = text.replace(/[\s()-]/g, '');
  return /^0\d{9,10}$/.test(digits)
    ? { text, href: phoneHref(digits) }
    : { text };
}

export function arrangeServicePage(source: string): ServicePage {
  const page: ServicePage = { facts: [], transaction: [], sections: [] };
  const all = splitSections(source.replace(/<hr\s*\/?>/g, ''));
  const who: string[] = [];
  let requirements: ServiceSection | undefined;
  let onlineService: string | undefined;

  for (const section of all) {
    if (section.title === 'What You Need to Know') {
      for (const [, name, html] of section.html.matchAll(
        /<tr>\s*<td[^>]*>([\s\S]*?)<\/td>\s*<td[^>]*>([\s\S]*?)<\/td>\s*<\/tr>/g
      )) {
        const label = textOf(name);
        if (label === 'Office') page.office = html;
        else if (/^apply online$/i.test(label)) {
          page.online = readApplyOnline(html);
        } else if (/^online service$/i.test(label)) {
          onlineService = html.trim();
        } else if (/^who (may avail|can apply)$/i.test(label)) {
          who.push(`<p>${html}</p>`);
        } else if (
          /^(classification|type of transaction|service type)$/i.test(label)
        ) {
          page.transaction.push(textOf(html));
        } else if (/fees$/i.test(label)) {
          page.facts.unshift({ label: 'Fee', html });
        } else if (/processing time$/i.test(label)) {
          page.facts.push({ label: 'Processing time', html });
        } else page.facts.push({ label, html });
      }
    } else if (section.title === 'Contact Information') {
      page.note = section.html.match(
        /<blockquote>([\s\S]*?)<\/blockquote>/
      )?.[1];
      for (const [, item] of section.html.matchAll(/<li>([\s\S]*?)<\/li>/g)) {
        const [, name, html] = item.match(
          /^\s*(?:<strong>)?([^:<]+)(?:<\/strong>)?:(?:<\/strong>)?\s*([\s\S]*)$/
        ) ?? [undefined, '', item];
        const label = name.trim();
        if (label === 'Office') {
          page.desk = html.replace(/,\s*Municipality of Allen\s*$/, '').trim();
        } else if (label === 'Address') {
          page.address = {
            html: textOf(html).replace(/\s+,/g, ','),
            mapUrl: hrefOf(html),
          };
        } else if (label === 'Hours') page.hours = html;
        else if (label === 'Contact Number') page.phone = phoneOf(html);
        else if (label === 'Email') page.email = textOf(html);
        else if (/^Facebook/.test(label)) {
          page.facebook = hrefOf(html) ?? textOf(html);
        } else page.facts.push({ label, html });
      }
    } else if (section.title === 'Requirements') {
      const kept = splitAt(section.html, /<h3\b/).filter(part => {
        const [, title, body] =
          part.match(/^<h3\b[^>]*>([\s\S]*?)<\/h3>([\s\S]*)$/) ?? [];
        if (title?.trim() !== 'Eligibility') return part.trim();
        who.push(body.trim());
        return false;
      });
      let html = kept.join('').trim();
      // The section title already says it, when there is only one part.
      if (kept.length === 1) {
        html = html.replace(/^<h3\b[^>]*>Documents Needed<\/h3>\s*/, '');
      }
      if (html) {
        const isList = html.includes('type="checkbox"');
        requirements = {
          id: section.id,
          title: isList ? 'What to Bring' : 'Requirements',
          html: labelChecklists(html),
        };
      }
    } else page.sections.push({ ...section, html: numberSteps(section.html) });
  }

  if (page.online) {
    if (onlineService) page.online.service = onlineService;
    let steps = page.sections.find(s => s.title.startsWith('How to'));
    if (steps) {
      // The heading makes the walk-in steps one of two groups.
      const { html } = all.find(s => s.id === steps!.id)!;
      steps.html = numberSteps(
        `<h3 id="walk-in">At the Municipal Hall</h3>${html}`
      );
    } else {
      steps = { id: 'how-to-apply', title: 'How to Apply', html: '' };
      page.sections.push(steps);
    }
    steps.hasOnline = true;
  }
  if (requirements) {
    const steps = page.sections.findIndex(s => s.title.startsWith('How to'));
    page.sections.splice(Math.max(steps, 0), 0, requirements);
  }
  if (who.length > 0) {
    page.sections.unshift({
      id: 'who-can-apply',
      title: 'Who Can Apply',
      html: who.join('\n'),
    });
  }
  if (page.desk && page.office && textOf(page.office).startsWith(page.desk)) {
    delete page.desk;
  }
  return page;
}

export interface OfficeContact {
  verb: string;
  href: string;
  text: string;
}

/**
 * A contact that works from home, so nobody travels only to ask.
 * An office without one gives `undefined`.
 */
export function officeContact({
  phone,
  email,
  facebook,
}: Pick<ServicePage, 'phone' | 'email' | 'facebook'>):
  OfficeContact | undefined {
  if (phone?.href) {
    return { verb: 'Call', href: phone.href, text: phone.text };
  }
  if (email) return { verb: 'Email', href: `mailto:${email}`, text: email };
  if (facebook) {
    return { verb: 'Message', href: facebook, text: 'the office on Facebook' };
  }
  return undefined;
}

/**
 * Other documents of the same Category, those that share the most
 * title words first.
 */
export function relatedDocuments<T extends { slug: string; title: string }>(
  doc: T,
  siblings: T[],
  limit = 3
): T[] {
  const words = (title: string) =>
    new Set(title.toLowerCase().match(/[a-z]{4,}/g) ?? []);
  // Every title ends with the name of the municipality.
  const own = words(doc.title.replace(/Municipality of Allen/i, ''));
  const score = (other: T) =>
    [...words(other.title)].filter(word => own.has(word)).length;
  return siblings
    .filter(other => other.slug !== doc.slug)
    .map(other => ({ other, score: score(other) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ other }) => other);
}
