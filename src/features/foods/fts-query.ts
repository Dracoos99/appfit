// Letters, combining marks and digits. Everything else (spaces, quotes, *, ^, :,
// hyphens, parentheses) separates words, so no FTS5 syntax reaches MATCH.
const WORD = /[\p{L}\p{M}\p{N}]+/gu;
const MAX_WORDS = 8;

/**
 * Turns what the user typed into an FTS5 MATCH expression.
 *
 * Each word becomes a quoted prefix query ("aji"*) and the words are combined with AND.
 * The quotes make OR, NOT and NEAR plain words instead of operators. NFC composes a
 * decomposed accent, so "plátano" typed as "a" + U+0301 stays one word. Accents and case
 * are left as typed: the index tokenizer (unicode61 remove_diacritics 2) folds both.
 *
 * Returns null when no word is left, so the caller can skip the query.
 */
export function toFtsQuery(input: string): string | null {
  const words = input.normalize('NFC').match(WORD)?.slice(0, MAX_WORDS) ?? [];
  if (words.length === 0) {
    return null;
  }
  return words.map((word) => `"${word}"*`).join(' AND ');
}
