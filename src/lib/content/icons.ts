/**
 * Icon allowlist, generated from the installed `lucide-react` exports.
 *
 * Build-time only: importing this module pulls in the full icon set, so
 * never import it from a React Island or browser bundle. Content schemas
 * use it to reject unknown icon names at build time instead of the
 * old silent icon fallback the SPA used.
 */
import { icons } from 'lucide-react';

/** Canonical Lucide icon names (keys of the `icons` record). */
export const ALLOWED_ICONS: ReadonlySet<string> = new Set(Object.keys(icons));

/** Alias kept for readability at call sites that talk about allowlists. */
export const ICON_ALLOWLIST: ReadonlySet<string> = ALLOWED_ICONS;

export function isAllowedIcon(name: unknown): name is string {
  return typeof name === 'string' && ALLOWED_ICONS.has(name);
}
