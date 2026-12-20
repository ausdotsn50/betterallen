type LegacyDocument = Omit<Document, 'execCommand'> & {
  execCommand(command: 'copy'): boolean;
};

/** Copy `text`. `host` takes the fallback's temporary text field. */
export async function copyText(
  text: string,
  host: HTMLElement
): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // No permission, or a page without HTTPS.
  }
  const doc = host.ownerDocument;
  const focused = doc.activeElement;
  const field = doc.createElement('textarea');
  field.value = text;
  field.readOnly = true;
  field.style.cssText = 'position:fixed;top:0;opacity:0';
  host.append(field);
  field.select();
  try {
    // Deprecated, but the only way to copy without the Clipboard API.
    return (doc as LegacyDocument).execCommand('copy');
  } catch {
    return false;
  } finally {
    field.remove();
    if (focused instanceof HTMLElement) focused.focus({ preventScroll: true });
  }
}
