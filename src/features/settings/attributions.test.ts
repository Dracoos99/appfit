import { asyncSqlite, copyOfBundledDb } from '@/db/testing/async-sqlite';

import { readAttributions } from './attributions';

describe('readAttributions', () => {
  it('reads the attribution of each source from the meta table of its file', async () => {
    const attributions = await readAttributions(
      asyncSqlite(copyOfBundledDb('catalog.db')),
      asyncSqlite(copyOfBundledDb('off.db')),
    );

    // The full citation of the TPCA, with its authors and ISBN.
    expect(attributions.tpca.text).toContain('Tablas Peruanas de Composición de Alimentos');
    expect(attributions.tpca.text).toContain('ISBN 978-612-310-178-7');
    expect(attributions.tpca.url).toBe('https://tablasperuanas.ins.gob.pe');

    expect(attributions.off.text).toContain('Open Database License');
    expect(attributions.off.license).toBe('ODbL 1.0');
    expect(attributions.off.snapshot).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });

  it('leaves out what a file does not have', async () => {
    const empty = copyOfBundledDb('off.db');
    empty.prepare("DELETE FROM meta WHERE key IN ('attribution', 'off_snapshot')").run();
    const attributions = await readAttributions(
      asyncSqlite(copyOfBundledDb('catalog.db')),
      asyncSqlite(empty),
    );
    expect(attributions.off.text).toBeNull();
    expect(attributions.off.snapshot).toBeNull();
  });
});
