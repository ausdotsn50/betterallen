/**
 * Remark-based Markdown parsing for Service Documents.
 *
 * Extraction rules (preserved from the legacy `markdownLoader` intent):
 * title = first heading, description = first paragraph after it.
 * The legacy regex for description never actually matched (its `$`
 * lacked the multiline flag), so descriptions were always undefined;
 * walking the remark AST implements the intended rule for every
 * well-formed document, including blockquote first paragraphs.
 */
import remarkGfm from 'remark-gfm';
import remarkParse from 'remark-parse';
import { unified } from 'unified';
import { readApplyOnline } from '../apply-online';
import { ContentValidationError } from './errors';
import type { Section, ServiceDocument } from './schemas';

interface MdNode {
  type: string;
  depth?: number;
  value?: string;
  alt?: string;
  children?: MdNode[];
}

const processor = unified().use(remarkParse).use(remarkGfm);

function nodeText(node: MdNode): string {
  if (typeof node.value === 'string') return node.value;
  if (node.type === 'break') return ' ';
  if (node.type === 'image' || node.type === 'imageReference') {
    return node.alt ?? '';
  }
  if (node.children) return node.children.map(nodeText).join('');
  return '';
}

/** Flatten the tree in document order so "first X after Y" is stable. */
function flatten(node: MdNode, out: MdNode[]): MdNode[] {
  out.push(node);
  for (const child of node.children ?? []) flatten(child, out);
  return out;
}

export interface ParsedMarkdown {
  title?: string;
  description?: string;
}

export function parseMarkdownDocument(markdown: string): ParsedMarkdown {
  const tree = processor.parse(markdown) as unknown as MdNode;
  const nodes = flatten(tree, []);

  const headingIndex = nodes.findIndex(
    node => node.type === 'heading' && node.depth === 1
  );
  if (headingIndex === -1) return {};

  const title = nodeText(nodes[headingIndex] as MdNode)
    .replace(/\s+/g, ' ')
    .trim();

  const paragraph = nodes
    .slice(headingIndex + 1)
    .find(node => node.type === 'paragraph');
  const description = paragraph
    ? nodeText(paragraph).replace(/^>\s*/, '').replace(/\s+/g, ' ').trim()
    : '';

  return {
    ...(title ? { title } : {}),
    ...(description ? { description } : {}),
  };
}

/** Value of the "Apply Online" row in the table of a Service Document. */
const applyOnlineRow = (markdown: string) =>
  markdown.match(/^\|\s*\*\*Apply Online\*\*\s*\|\s*(.*?)\s*\|\s*$/im)?.[1];

export interface ServiceDocumentLocation {
  file: string;
  slug: string;
  categorySlug: string;
  section: Section;
}

/**
 * Parse and validate a Service Document. Fails with a
 * ContentValidationError naming the file and field when the first
 * heading (title) or first paragraph (description) is missing.
 */
export function parseServiceDocument(
  markdown: string,
  location: ServiceDocumentLocation
): ServiceDocument {
  const { title, description } = parseMarkdownDocument(markdown);
  const issues = [];
  if (!title) {
    issues.push({
      file: location.file,
      field: 'title',
      message: 'is required (first heading missing)',
    });
  }
  if (!description) {
    issues.push({
      file: location.file,
      field: 'description',
      message: 'is required (first paragraph after the heading missing)',
    });
  }
  const applyOnline = applyOnlineRow(markdown);
  if (applyOnline !== undefined && !readApplyOnline(applyOnline)) {
    issues.push({
      file: location.file,
      field: 'Apply Online',
      message: 'must be "Yes" or "Yes. <reminder>" (or remove the row)',
    });
  }
  if (issues.length > 0) throw new ContentValidationError(issues);

  return {
    slug: location.slug,
    categorySlug: location.categorySlug,
    section: location.section,
    title: title as string,
    description: description as string,
    file: location.file,
    onlineApplication: applyOnline !== undefined,
    content: markdown,
  };
}
