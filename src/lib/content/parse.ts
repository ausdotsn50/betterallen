/**
 * YAML parsing + schema validation for colocated content files.
 *
 * Parsers never swallow errors (the legacy loaders returned `[]` on
 * failure): YAML syntax errors and schema violations become a
 * ContentValidationError whose issues name the file and field.
 */
import { load as loadYamlDocument } from 'js-yaml';
import { z } from 'zod';
import { ContentValidationError, type ContentIssue } from './errors';
import {
  GOVERNMENT_KINDS,
  categoryMetadataSchema,
  governmentEntrySchemas,
  placeSchema,
  slugSchema,
  type Category,
  type GovernmentEntry,
  type GovernmentKind,
  type Place,
  type Section,
} from './schemas';

function loadYaml(raw: string, file: string): unknown {
  try {
    return loadYamlDocument(raw);
  } catch (error) {
    const detail =
      error instanceof Error ? error.message.split('\n')[0] : String(error);
    throw new ContentValidationError([
      { file, field: '(document)', message: `invalid YAML: ${detail}` },
    ]);
  }
}

function zodIssues(error: z.ZodError, file: string): ContentIssue[] {
  return error.issues.map(issue => {
    let field = issue.path.join('.') || '(document)';
    if (
      issue.code === 'unrecognized_keys' &&
      'keys' in issue &&
      Array.isArray(issue.keys) &&
      issue.keys[0]
    ) {
      field = String(issue.keys[0]);
    }
    const message =
      issue.code === 'unrecognized_keys' &&
      'keys' in issue &&
      Array.isArray(issue.keys)
        ? `unknown field(s): ${issue.keys.join(', ')}`
        : issue.message;
    return { file, field, message };
  });
}

function parseWith<T>(schema: z.ZodType<T>, value: unknown, file: string): T {
  const result = schema.safeParse(value);
  if (!result.success) {
    throw new ContentValidationError(zodIssues(result.error, file));
  }
  return result.data;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

// ---------------------------------------------------------------------------
// Category metadata
// ---------------------------------------------------------------------------

export interface CategoryLocation {
  section: Section;
  folderSlug: string;
}

export function parseCategoryMetadata(
  raw: string,
  file: string,
  location: CategoryLocation
): Category {
  const parsed = loadYaml(raw, file);
  const value: Record<string, unknown> = isRecord(parsed) ? { ...parsed } : {};

  // Legacy registry alias: `category` was the display name. Accept it
  // (and drop the registry `type`) so migration is a file move, while
  // the new schema itself stays strict.
  if (value.name === undefined && typeof value.category === 'string') {
    value.name = value.category;
  }
  delete value.category;
  delete value.type;

  const metadata = parseWith(categoryMetadataSchema, value, file);

  if (metadata.slug !== undefined && metadata.slug !== location.folderSlug) {
    throw new ContentValidationError([
      {
        file,
        field: 'slug',
        message: `slug "${metadata.slug}" does not match folder "${location.folderSlug}" (slug comes from the folder)`,
      },
    ]);
  }

  const folderCheck = slugSchema.safeParse(location.folderSlug);
  if (!folderCheck.success) {
    throw new ContentValidationError([
      {
        file,
        field: 'slug',
        message: `folder name "${location.folderSlug}" is not a valid slug`,
      },
    ]);
  }

  return { ...metadata, slug: location.folderSlug, section: location.section };
}

// ---------------------------------------------------------------------------
// Places
// ---------------------------------------------------------------------------

const placesFileSchema = z.object({
  places: z.preprocess(
    value => (value === null || value === undefined ? undefined : value),
    z.array(placeSchema).optional()
  ),
});

export function parsePlaces(raw: string, file: string): Place[] {
  const parsed = loadYaml(raw, file);
  const rawPlaces: unknown = Array.isArray(parsed)
    ? parsed
    : isRecord(parsed)
      ? parsed.places
      : parsed;

  // Strip legacy derived fields; category truth comes from the folder.
  const cleaned = Array.isArray(rawPlaces)
    ? rawPlaces.map(entry => {
        if (!isRecord(entry)) return entry;
        const copy = { ...entry };
        delete copy.category;
        delete copy.categoryColor;
        return copy;
      })
    : rawPlaces;

  const { places } = parseWith(placesFileSchema, { places: cleaned }, file);
  return places ?? [];
}

// ---------------------------------------------------------------------------
// Government listings
// ---------------------------------------------------------------------------

export interface ParsedGovernmentListing {
  kind: GovernmentKind;
  entries: GovernmentEntry[];
}

export function parseGovernmentListing(
  raw: string,
  file: string
): ParsedGovernmentListing {
  const parsed = loadYaml(raw, file);

  if (!isRecord(parsed)) {
    throw new ContentValidationError([
      {
        file,
        field: 'kind',
        message: `is required (expected kind: ${GOVERNMENT_KINDS.join('|')})`,
      },
    ]);
  }
  const kindValue: unknown = parsed.kind;
  if (!Array.isArray(parsed.entries)) {
    throw new ContentValidationError([
      { file, field: 'entries', message: 'is required (expected a list)' },
    ]);
  }
  const entries: unknown[] = parsed.entries;

  let kind: GovernmentKind;
  if (kindValue === undefined || kindValue === null || kindValue === '') {
    throw new ContentValidationError([
      {
        file,
        field: 'kind',
        message: `is required (expected kind: ${GOVERNMENT_KINDS.join('|')})`,
      },
    ]);
  } else if (
    typeof kindValue === 'string' &&
    (GOVERNMENT_KINDS as readonly string[]).includes(kindValue)
  ) {
    kind = kindValue as GovernmentKind;
  } else {
    throw new ContentValidationError([
      {
        file,
        field: 'kind',
        message: `unknown kind "${String(kindValue)}" (expected ${GOVERNMENT_KINDS.join('|')})`,
      },
    ]);
  }

  const entrySchema = governmentEntrySchemas[kind];
  const validated: GovernmentEntry[] = [];
  const issues: ContentIssue[] = [];
  entries.forEach((entry, index) => {
    const result = entrySchema.safeParse(entry);
    if (result.success) {
      validated.push(result.data as GovernmentEntry);
    } else {
      for (const issue of zodIssues(result.error, file)) {
        issues.push({
          ...issue,
          field:
            issue.field === '(document)'
              ? `entries[${index}]`
              : `entries[${index}].${issue.field}`,
        });
      }
    }
  });
  if (issues.length > 0) throw new ContentValidationError(issues);

  return { kind, entries: validated };
}

/** True when a YAML file is empty or comments-only (parses to null). */
export function isEmptyYaml(raw: string): boolean {
  if (raw.trim() === '') return true;
  try {
    return loadYamlDocument(raw) == null;
  } catch {
    return false;
  }
}
