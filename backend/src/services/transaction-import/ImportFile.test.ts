import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { TransactionImportMessages } from '@/config/Constants';
import { DomainError } from '@/errors';
import { workbookEntriesOf, workbookOf, zipOf } from '@/test/WorkbookBuilder';

import { readImportFile } from './ImportFile';

const NOW = new Date('2026-03-01T12:00:00.000Z');
const TEMPLATE = Buffer.from(
  [
    'Data;Tipo;Ativo;Quantidade;Preço;Taxas;Moeda',
    '05/01/2026;Compra;PETR4;100;30,00;;BRL'
  ].join('\n'),
  'utf8'
);
const LEGACY_XLS = Buffer.from([
  0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1
]);
const FREE_LOOP_MAX_LAG_MS = 200;
const DENSE_ROWS = 6000;
const DENSE_COLUMNS = 40;

const refusedWith = (message: string) => (error: unknown) =>
  error instanceof DomainError && error.message === message;

const denseWorkbook = () => {
  const row = `<row>${'<c><v>1</v></c>'.repeat(DENSE_COLUMNS)}</row>`;

  return zipOf(
    workbookEntriesOf([{ name: 'Dense', rows: [] }]).map((entry) =>
      entry.name.endsWith('worksheets/sheet1.xml')
        ? {
            ...entry,
            content: `<worksheet><sheetData>${row.repeat(DENSE_ROWS)}</sheetData></worksheet>`
          }
        : entry
    )
  );
};

describe('readImportFile', () => {
  it('reads the rows of a file in a worker, with its digest', async () => {
    const file = await readImportFile(
      { name: 'ex3.csv', content: TEMPLATE },
      NOW
    );

    assert.equal(file.name, 'ex3.csv');
    assert.match(file.digest, /^[0-9a-f]{64}$/);
    assert.equal(file.rows.length, 1);
    assert.deepEqual(
      file.rows[0].mapped.outcome === 'entry' && {
        symbol: file.rows[0].mapped.entry.symbol,
        quantity: file.rows[0].mapped.entry.quantity,
        tradeDate: file.rows[0].mapped.entry.tradeDate
      },
      { symbol: 'PETR4', quantity: '100', tradeDate: '2026-01-05' }
    );
  });

  it('refuses a file by its content first, then by its name, then by its layout', async () => {
    await assert.rejects(
      readImportFile({ name: 'old.xls', content: LEGACY_XLS }, NOW),
      refusedWith(TransactionImportMessages.FILE_LEGACY)
    );
    await assert.rejects(
      readImportFile({ name: 'ex3.xlsx', content: TEMPLATE }, NOW),
      refusedWith(TransactionImportMessages.FILE_UNSUPPORTED)
    );
    await assert.rejects(
      readImportFile(
        {
          name: 'other.xlsx',
          content: workbookOf([{ name: 'Other', rows: [['a', 'b']] }])
        },
        NOW
      ),
      refusedWith(TransactionImportMessages.FORMAT_UNRECOGNIZED)
    );
  });

  it('keeps the event loop free while a dense workbook is read', async () => {
    const content = denseWorkbook();
    let maxLagMs = 0;
    let last = performance.now();
    const ticker = setInterval(() => {
      const now = performance.now();

      maxLagMs = Math.max(maxLagMs, now - last);
      last = now;
    }, 5);

    try {
      await assert.rejects(
        readImportFile({ name: 'dense.xlsx', content }, NOW),
        refusedWith(TransactionImportMessages.FORMAT_UNRECOGNIZED)
      );
    } finally {
      maxLagMs = Math.max(maxLagMs, performance.now() - last);
      clearInterval(ticker);
    }

    assert.ok(
      maxLagMs < FREE_LOOP_MAX_LAG_MS,
      `the event loop stalled for ${Math.round(maxLagMs)} ms`
    );
  });
});
