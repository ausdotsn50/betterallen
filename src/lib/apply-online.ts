/**
 * Reads the value of an "Apply Online" row: "Yes", or "Yes. <reminder>".
 * Any other value gives `undefined`. The content layer uses this to
 * refuse a wrong value, and the page uses it to show the reminder.
 */
export function readApplyOnline(
  value: string
): { reminder?: string } | undefined {
  const match = value.trim().match(/^Yes(?:\. (\S.*))?$/s);
  if (!match) return undefined;
  return match[1] ? { reminder: match[1] } : {};
}
