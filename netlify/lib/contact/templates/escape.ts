/**
 * Output encoding for user-submitted text in emails.
 *
 * Besides the usual HTML escaping, curly braces are encoded too: Brevo's transactional
 * API supports a template language (`{{ ... }}`, `{% ... %}`), and submitted text must
 * never be interpreted as template syntax. Entities render as the same characters.
 */
const HTML_ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
  '{': '&#123;',
  '}': '&#125;',
};

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"'{}]/g, (char) => HTML_ESCAPES[char] ?? char);
}

/** Escaped multi-line text with line breaks preserved. Never adds links. */
export function escapeMultiline(value: string): string {
  return escapeHtml(value).replace(/\r\n?|\n/g, '<br>\n');
}

/**
 * Plain-text bodies cannot use entities. A zero-width space between template
 * delimiters (`{{` becomes `{`, U+200B, `{`) keeps the text visually identical but inert.
 */
export function neutralizeTemplateSyntax(value: string): string {
  return value.replace(/\{(?=[{%#])/g, '{\u200b').replace(/([}%#])(?=\})/g, '$1\u200b');
}
