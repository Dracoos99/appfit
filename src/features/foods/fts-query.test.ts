import { toFtsQuery } from './fts-query';

// The outputs below are the same query strings that data-pipeline/tests/test_search_demo.py
// runs against the real FTS5 index, so both tests together cover input → rows.
describe('toFtsQuery', () => {
  it('turns a word into a quoted prefix query', () => {
    expect(toFtsQuery('aji')).toBe('"aji"*');
    expect(toFtsQuery('platano')).toBe('"platano"*');
    expect(toFtsQuery('pina')).toBe('"pina"*');
    expect(toFtsQuery('plat')).toBe('"plat"*');
  });

  it('keeps accents and ñ, which the index folds', () => {
    expect(toFtsQuery('ají')).toBe('"ají"*');
    expect(toFtsQuery('piña')).toBe('"piña"*');
  });

  it('keeps the case, which the index ignores', () => {
    expect(toFtsQuery('AJÍ')).toBe('"AJÍ"*');
  });

  it('combines several words with AND and ignores extra spaces', () => {
    expect(toFtsQuery('ají amar')).toBe('"ají"* AND "amar"*');
    expect(toFtsQuery('  aji    amar  ')).toBe('"aji"* AND "amar"*');
    expect(toFtsQuery('aji\tamar\n')).toBe('"aji"* AND "amar"*');
  });

  it('splits on hyphens and punctuation', () => {
    expect(toFtsQuery('ají-amarillo')).toBe('"ají"* AND "amarillo"*');
    expect(toFtsQuery('aji, amar.')).toBe('"aji"* AND "amar"*');
  });

  it('drops quotes, asterisks and other FTS5 syntax', () => {
    expect(toFtsQuery('"aji"')).toBe('"aji"*');
    expect(toFtsQuery('aji*')).toBe('"aji"*');
    expect(toFtsQuery('^aji')).toBe('"aji"*');
    expect(toFtsQuery('name:aji')).toBe('"name"* AND "aji"*');
    expect(toFtsQuery('(aji + amar)')).toBe('"aji"* AND "amar"*');
  });

  it('treats OR, NOT, AND and NEAR as plain words', () => {
    expect(toFtsQuery('aji OR platano')).toBe('"aji"* AND "OR"* AND "platano"*');
    expect(toFtsQuery('NOT aji')).toBe('"NOT"* AND "aji"*');
    expect(toFtsQuery('aji AND')).toBe('"aji"* AND "AND"*');
    expect(toFtsQuery('NEAR(aji amar)')).toBe('"NEAR"* AND "aji"* AND "amar"*');
  });

  it('keeps digits', () => {
    expect(toFtsQuery('leche 2%')).toBe('"leche"* AND "2"*');
  });

  it('composes a decomposed accent (NFD) instead of splitting the word', () => {
    const nfd = 'plátano';
    expect(nfd).not.toBe('plátano');
    expect(toFtsQuery(nfd)).toBe('"plátano"*');
  });

  it('returns null when nothing searchable is left', () => {
    expect(toFtsQuery('')).toBeNull();
    expect(toFtsQuery('   ')).toBeNull();
    expect(toFtsQuery('"*-')).toBeNull();
    expect(toFtsQuery('() : ^')).toBeNull();
  });

  it('uses at most 8 words', () => {
    expect(toFtsQuery('a b c d e f g h i j')).toBe(
      '"a"* AND "b"* AND "c"* AND "d"* AND "e"* AND "f"* AND "g"* AND "h"*',
    );
  });
});
