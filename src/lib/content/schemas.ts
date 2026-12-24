/**
 * Content schemas for the colocated content layer (ADR-0005).
 *
 * Required fields must be present and non-empty: `null`, `''`, and
 * whitespace-only values all count as missing. Optional fields may be
 * omitted, `null`, or empty, and are then normalized to `undefined`
 * (and simply not rendered downstream). Objects are strict: unknown
 * fields fail validation so typos (e.g. `mapUrl`) break the build
 * instead of being silently dropped.
 *
 * Legacy derived fields are stripped by the parsers in `parse.ts`
 * before these schemas run (Place `category`/`categoryColor`, the
 * registry `category` display name): slug and category truth now come
 * from the folder a file lives in, never from a duplicated field.
 */
import { z } from 'zod';
import { isAllowedIcon } from './icons';

export type Section = 'services' | 'government' | 'tourism';

export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const isBlank = (value: unknown): boolean =>
  value === null ||
  value === undefined ||
  (typeof value === 'string' && value.trim() === '');

const asTrimmedString = (value: unknown): unknown =>
  typeof value === 'number'
    ? String(value).trim()
    : typeof value === 'string'
      ? value.trim()
      : value;

/** Required non-empty string: missing, null, and blank all fail. */
export const requiredString = (message = 'is required (missing or empty)') =>
  z.preprocess(
    value => (isBlank(value) ? '' : asTrimmedString(value)),
    z.string().min(1, message)
  );

/** Optional string: null/blank normalize to `undefined` (not rendered). */
export const optionalString = z.preprocess(
  value => (isBlank(value) ? undefined : asTrimmedString(value)),
  z.string().trim().min(1).optional()
);

export const slugSchema = z
  .string()
  .trim()
  .regex(SLUG_PATTERN, 'must be a slug like "secure-a-permit"');

export const optionalSlug = z.preprocess(
  value => (isBlank(value) ? undefined : asTrimmedString(value)),
  slugSchema.optional()
);

export function isHttpUrl(value: string): boolean {
  if (/[\s"'<>`]/.test(value)) return false;
  try {
    const url = new URL(value);
    return (
      (url.protocol === 'http:' || url.protocol === 'https:') &&
      url.hostname.includes('.')
    );
  } catch {
    return false;
  }
}

const urlMessage = 'must be a valid http(s) URL without quotes or spaces';

/** Optional URL field (mapsUrl, socialUrl, website). */
export const optionalUrl = z.preprocess(
  value => (isBlank(value) ? undefined : asTrimmedString(value)),
  z.string().trim().refine(isHttpUrl, urlMessage).optional()
);

/** Image reference: a site path or an http(s) URL, never blank/quoted. */
export const imageSchema = z
  .string()
  .trim()
  .min(1, 'is required (missing or empty)')
  .refine(
    value => !/[\s"'<>`]/.test(value),
    'must be an image path or URL without quotes or spaces'
  )
  .refine(
    value =>
      !value.startsWith('http') || isHttpUrl(value) || value.startsWith('/'),
    'must be an image path or a valid http(s) URL'
  );

export const optionalBoolean = z.preprocess(
  value => (value === null || value === undefined ? undefined : value),
  z.boolean().optional()
);

export const optionalStringArray = z.preprocess(
  value => (isBlank(value) ? undefined : value),
  z.array(requiredString()).optional()
);

export const iconSchema = z
  .string()
  .trim()
  .min(1, 'is required (missing or empty)')
  .superRefine((value, ctx) => {
    if (!isAllowedIcon(value)) {
      ctx.addIssue({
        code: 'custom',
        message: `unknown icon "${value}" (not in the lucide-react allowlist)`,
      });
    }
  });

export const optionalIcon = z.preprocess(
  value => (isBlank(value) ? undefined : asTrimmedString(value)),
  iconSchema.optional()
);

export const optionalEmail = z.preprocess(
  value => (isBlank(value) ? undefined : asTrimmedString(value)),
  z
    .string()
    .trim()
    .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'must be a valid email address')
    .optional()
);

/** Contact may be a free-form string or an {email, phone} object. */
export const contactSchema = z.preprocess(
  value => (isBlank(value) ? undefined : value),
  z
    .union([
      z.string().trim().min(1),
      z.object({ email: optionalEmail, phone: optionalString }),
    ])
    .optional()
);

const OPTIONAL_NULLABLE = <S extends z.ZodType>(schema: S) =>
  z.preprocess(
    value => (value === null || value === undefined ? undefined : value),
    schema.optional()
  );

// ---------------------------------------------------------------------------
// Category metadata (one `category.yaml` per Category folder)
// ---------------------------------------------------------------------------

export const categoryMetadataSchema = z.strictObject({
  name: requiredString(),
  description: requiredString(),
  icon: iconSchema,
  /** Optional; when present it must agree with the folder name. */
  slug: optionalSlug,
  color: OPTIONAL_NULLABLE(
    z.strictObject({
      bg: requiredString(),
      text: requiredString(),
      border: requiredString(),
    })
  ),
});

export type CategoryMetadata = z.infer<typeof categoryMetadataSchema>;

export interface Category extends CategoryMetadata {
  /** Folder slug — the single source of truth for the category slug. */
  slug: string;
  section: Section;
}

// ---------------------------------------------------------------------------
// Place (tourism structured entry)
// ---------------------------------------------------------------------------

export const placeSchema = z.strictObject({
  name: requiredString(),
  slug: slugSchema,
  description: requiredString(),
  barangay: requiredString(),
  image: imageSchema,
  mapsUrl: optionalUrl,
  contact: optionalString,
  socialUrl: optionalUrl,
  featured: optionalBoolean,
  preview: optionalBoolean,
});

export type Place = z.infer<typeof placeSchema>;

export interface DiscoveredPlace extends Place {
  categorySlug: string;
  /** Raw optional Markdown body from `<slug>.md`, when present. */
  body?: string;
  file: string;
}

// ---------------------------------------------------------------------------
// Service Document (Markdown file in a services/government Category)
// ---------------------------------------------------------------------------

export interface ServiceDocument {
  slug: string;
  categorySlug: string;
  section: Section;
  /** First heading of the Markdown body. */
  title: string;
  /** First paragraph after the first heading. */
  description: string;
  file: string;
  /** Has an Online Application: an "Apply Online" row in its table. */
  onlineApplication: boolean;
  /** Raw Markdown source. */
  content: string;
}

// ---------------------------------------------------------------------------
// Government Listing entries (structured data, not documents)
// ---------------------------------------------------------------------------

export const executiveOfficialSchema = z.strictObject({
  slug: optionalSlug,
  name: requiredString(),
  role: requiredString(),
  office: optionalString,
  address: optionalString,
  contact: contactSchema,
  website: optionalUrl,
  isElected: optionalBoolean,
  personId: optionalSlug,
  photo: optionalString,
  bio: optionalString,
});

export const legislativeOfficialSchema = z.strictObject({
  name: requiredString(),
  position: requiredString(),
  photo: optionalString,
  term: optionalString,
  contact: contactSchema,
  website: optionalUrl,
  personId: optionalSlug,
  sb_role: optionalString,
  committee_chair: optionalStringArray,
  committee_vice_chair: optionalStringArray,
  committee_member: optionalStringArray,
});

export const municipalOfficeSchema = z.strictObject({
  slug: slugSchema,
  office_name: requiredString(),
  icon: optionalIcon,
  address: optionalString,
  trunkline: OPTIONAL_NULLABLE(
    z.union([z.string().trim().min(1), z.array(z.string().trim().min(1))])
  ),
  website: optionalUrl,
  department_head: OPTIONAL_NULLABLE(
    z.object({ name: requiredString(), contact: optionalString })
  ),
});

export const barangayOfficialSchema = z.strictObject({
  role: requiredString(),
  name: optionalString,
  contact: optionalString,
  email: optionalEmail,
});

export const barangaySchema = z.strictObject({
  slug: slugSchema,
  barangay_name: requiredString(),
  address: optionalString,
  trunkline: OPTIONAL_NULLABLE(
    z.union([z.string().trim().min(1), z.array(z.string().trim().min(1))])
  ),
  website: optionalUrl,
  officials: OPTIONAL_NULLABLE(z.array(barangayOfficialSchema)),
});

export const hotlineSchema = z.strictObject({
  name: requiredString(),
  slug: slugSchema,
  icon: optionalIcon,
  number: requiredString(),
});

export const GOVERNMENT_KINDS = [
  'executive',
  'legislative',
  'municipal-office',
  'barangay',
  'hotline',
] as const;

export type GovernmentKind = (typeof GOVERNMENT_KINDS)[number];

export const governmentEntrySchemas: Record<
  GovernmentKind,
  z.ZodType<unknown>
> = {
  executive: executiveOfficialSchema,
  legislative: legislativeOfficialSchema,
  'municipal-office': municipalOfficeSchema,
  barangay: barangaySchema,
  hotline: hotlineSchema,
};

export type ExecutiveOfficial = z.infer<typeof executiveOfficialSchema>;
export type LegislativeOfficial = z.infer<typeof legislativeOfficialSchema>;
export type MunicipalOffice = z.infer<typeof municipalOfficeSchema>;
export type Barangay = z.infer<typeof barangaySchema>;
export type BarangayOfficial = z.infer<typeof barangayOfficialSchema>;
export type Hotline = z.infer<typeof hotlineSchema>;

export type GovernmentEntry =
  | ExecutiveOfficial
  | LegislativeOfficial
  | MunicipalOffice
  | Barangay
  | Hotline;

export interface GovernmentListing {
  kind: GovernmentKind;
  categorySlug: string;
  file: string;
  entries: GovernmentEntry[];
}
