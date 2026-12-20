/**
 * Colocated content layer (ADR-0005). See README.md in this folder for
 * the file layout, slug rules, and required/optional field tiers.
 */
export { ContentValidationError, formatIssues } from './errors';
export type { ContentIssue } from './errors';
export { ALLOWED_ICONS, ICON_ALLOWLIST, isAllowedIcon } from './icons';
export { parseMarkdownDocument, parseServiceDocument } from './markdown';
export type { ParsedMarkdown, ServiceDocumentLocation } from './markdown';
export {
  isEmptyYaml,
  parseCategoryMetadata,
  parseGovernmentListing,
  parsePlaces,
} from './parse';
export type { CategoryLocation, ParsedGovernmentListing } from './parse';
export { discoverContent } from './discover';
export type { DiscoveredContent } from './discover';
export {
  GOVERNMENT_KINDS,
  SLUG_PATTERN,
  barangayOfficialSchema,
  barangaySchema,
  categoryMetadataSchema,
  contactSchema,
  executiveOfficialSchema,
  governmentEntrySchemas,
  hotlineSchema,
  iconSchema,
  isHttpUrl,
  legislativeOfficialSchema,
  municipalOfficeSchema,
  placeSchema,
  slugSchema,
} from './schemas';
export type {
  Barangay,
  BarangayOfficial,
  Category,
  CategoryMetadata,
  DiscoveredPlace,
  ExecutiveOfficial,
  GovernmentEntry,
  GovernmentKind,
  GovernmentListing,
  Hotline,
  LegislativeOfficial,
  MunicipalOffice,
  Place,
  Section,
  ServiceDocument,
} from './schemas';
