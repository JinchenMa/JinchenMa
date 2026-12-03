export type InlineToken =
  | { kind: "text"; value: string }
  | { kind: "strong"; value: string }
  | { kind: "em"; value: string }
  | { kind: "code"; value: string };

// Order matters: **bold** before *italic*. Italic must not start with whitespace, so "5 * 3" stays text.
const PATTERN = /\*\*(.+?)\*\*|`([^`]+)`|\*([^*\s][^*]*?)\*/g;

/** Tokenize the tiny markup used in src/content: **bold**, *italic*, `code`. No nesting. */
export function tokenizeInline(input: string): InlineToken[] {
  const tokens: InlineToken[] = [];
  let last = 0;
  for (const match of input.matchAll(PATTERN)) {
    const index = match.index ?? 0;
    if (index > last) tokens.push({ kind: "text", value: input.slice(last, index) });
    if (match[1] !== undefined) tokens.push({ kind: "strong", value: match[1] });
    else if (match[2] !== undefined) tokens.push({ kind: "code", value: match[2] });
    else if (match[3] !== undefined) tokens.push({ kind: "em", value: match[3] });
    last = index + match[0].length;
  }
  if (last < input.length) tokens.push({ kind: "text", value: input.slice(last) });
  return tokens;
}

/** Plain-text version for metadata and Open Graph. */
export function stripInline(input: string): string {
  return tokenizeInline(input)
    .map((t) => t.value)
    .join("");
}
