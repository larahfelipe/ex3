import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { TransactionImportMessages } from '@/config/Constants';
import { DomainError, ThrottledError } from '@/errors';
import { workbookEntriesOf, workbookOf, zipOf } from '@/test/WorkbookBuilder';

import { readImportFile } from './ImportFile';

const NOW = new Date('2026-03-01T12:00:00.000Z');
const READER = 'reader';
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

const UTF8_BOM = '﻿';
const SPREADSHEET_NS =
  'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const RELATIONSHIPS_NS =
  'http://schemas.openxmlformats.org/package/2006/relationships';
const OFFICE_RELATIONSHIP =
  'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const TRADES_HEADER = [
  'Data do Negócio',
  'Tipo de Movimentação',
  'Mercado',
  'Prazo/Vencimento',
  'Instituição',
  'Código de Negociação',
  'Quantidade',
  'Preço',
  'Valor'
];

type ExportedCell = Record<'text', string> | Record<'number', string>;

// The Negociação sheet as the B3 Investor Area exports it: BOM-prefixed
// package parts, a stale dimension, the sheet related after the shared strings
// and styles, dates as styled text and amounts as styled numbers.
const investorAreaTradesOf = (rows: Array<Array<ExportedCell>>) => {
  const strings: Array<string> = [];
  const stringIndexOf = (text: string) => {
    if (!strings.includes(text)) strings.push(text);

    return strings.indexOf(text);
  };
  const header = TRADES_HEADER.map(
    (text, column) =>
      `<c r="${String.fromCharCode(65 + column)}1" s="2" t="s"><v>${stringIndexOf(text)}</v></c>`
  ).join('');
  const body = rows
    .map((cells, index) => {
      const row = index + 2;
      const xml = cells
        .map((cell, column) => {
          const reference = `${String.fromCharCode(65 + column)}${row}`;

          if ('number' in cell)
            return `<c r="${reference}" s="${column === 6 ? 5 : 4}"><v>${cell.number}</v></c>`;

          const style = column === 0 || column === 3 ? ' s="3"' : '';

          return `<c r="${reference}"${style} t="s"><v>${stringIndexOf(cell.text)}</v></c>`;
        })
        .join('');

      return `<row r="${row}">${xml}</row>`;
    })
    .join('');
  const relationship = (id: string, type: string, target: string) =>
    `<Relationship Id="${id}" Type="${type}" Target="${target}" />`;
  const relationships = (...items: Array<string>) =>
    `${UTF8_BOM}<?xml version="1.0" encoding="utf-8"?><Relationships xmlns="${RELATIONSHIPS_NS}">${items.join('')}</Relationships>`;

  return zipOf([
    {
      name: '_rels/.rels',
      content: relationships(
        relationship(
          'rId1',
          `${OFFICE_RELATIONSHIP}/officeDocument`,
          'xl/workbook.xml'
        ),
        relationship(
          'rId2',
          `${OFFICE_RELATIONSHIP}/extended-properties`,
          'docProps/app.xml'
        )
      )
    },
    {
      name: '[Content_Types].xml',
      content: `${UTF8_BOM}<?xml version="1.0" encoding="utf-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml" /><Default Extension="xml" ContentType="application/xml" /></Types>`
    },
    {
      name: 'docProps/app.xml',
      content:
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Properties/>'
    },
    {
      name: 'xl/sharedStrings.xml',
      content: `${UTF8_BOM}<?xml version="1.0" encoding="UTF-8" standalone="yes" ?><sst xmlns="${SPREADSHEET_NS}" count="${strings.length}" uniqueCount="${strings.length}">${strings
        .map((text) => `<si><t xml:space="preserve">${text}</t></si>`)
        .join('')}</sst>`
    },
    {
      name: 'xl/styles.xml',
      content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="${SPREADSHEET_NS}"><numFmts count="2"><numFmt numFmtId="164" formatCode="dd/MM/yyyy"/><numFmt numFmtId="165" formatCode="_-R$* #,##0.00######_-;-R$* #,##0.00######_-;_ -;_-@_-"/></numFmts></styleSheet>`
    },
    {
      name: 'xl/workbook.xml',
      content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="${SPREADSHEET_NS}" xmlns:r="${OFFICE_RELATIONSHIP}"><workbookPr autoCompressPictures="1"/><sheets><sheet name="Negociação" sheetId="1" r:id="rId3"></sheet></sheets></workbook>`
    },
    {
      name: 'xl/_rels/workbook.xml.rels',
      content: relationships(
        relationship(
          'rId1',
          `${OFFICE_RELATIONSHIP}/sharedStrings`,
          'sharedStrings.xml'
        ),
        relationship('rId2', `${OFFICE_RELATIONSHIP}/styles`, 'styles.xml'),
        relationship(
          'rId3',
          `${OFFICE_RELATIONSHIP}/worksheet`,
          'worksheets/sheet1.xml'
        )
      )
    },
    {
      name: 'xl/worksheets/sheet1.xml',
      content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="${SPREADSHEET_NS}" xmlns:r="${OFFICE_RELATIONSHIP}"><dimension ref="A1"/><sheetViews><sheetView tabSelected="1" workbookViewId="0"></sheetView></sheetViews><sheetFormatPr baseColWidth="8" defaultRowHeight="15"/><cols><col min="1" max="1" width="21.76171875" bestFit="1" customWidth="1" collapsed="1"/></cols><sheetData><row r="1">${header}</row>${body}</sheetData><pageMargins left="0.7" right="0.7" top="0.75" bottom="0.75" header="0.3" footer="0.3"/></worksheet>`
    }
  ]);
};

const text = (value: string) => ({ text: value });
const number = (value: string) => ({ number: value });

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
      { name: 'ex3.csv', content: TEMPLATE, userId: READER },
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

  it('reads the trades of a Negociação sheet exported by the B3 Investor Area', async () => {
    const file = await readImportFile(
      {
        name: 'negociacao-2026-02-27-10-00-00.xlsx',
        userId: READER,
        content: investorAreaTradesOf([
          [
            text('09/01/2026'),
            text('Venda'),
            text('Mercado à Vista'),
            text('09/01/2026'),
            text('BANCO EXEMPLO S/A.'),
            text('ABCD3'),
            number('100'),
            number('12.5'),
            number('1250')
          ],
          [
            text('07/01/2026'),
            text('Compra'),
            text('Mercado Fracionário'),
            text('-'),
            text('BANCO EXEMPLO S/A'),
            text('ABCD3F'),
            number('3'),
            number('8.12345678'),
            number('24.37037034')
          ],
          [
            text('05/01/2026'),
            text('Compra'),
            text('Mercado Fracionário'),
            text('-'),
            text('BANCO EXEMPLO S/A'),
            text('WXYZ11'),
            number('7'),
            number('101.25'),
            number('708.75')
          ]
        ])
      },
      NOW
    );

    assert.deepEqual(file.formats, ['b3-trades']);
    assert.deepEqual(
      file.rows.map(({ source, mapped }) => ({
        row: `${source.sheet}:${source.rowNumber}`,
        entry: mapped.outcome === 'entry' && {
          ...mapped.entry,
          warnings: mapped.warnings,
          review: mapped.review
        }
      })),
      [
        {
          row: 'Negociação:2',
          entry: {
            symbol: 'ABCD3',
            type: 'SELL',
            tradeDate: '2026-01-09',
            quantity: '100',
            unitPrice: '12.5',
            fees: '0',
            taxes: '0',
            currency: 'BRL',
            broker: 'BANCO EXEMPLO S/A.',
            notes: null,
            warnings: [],
            review: null
          }
        },
        {
          row: 'Negociação:3',
          entry: {
            symbol: 'ABCD3',
            type: 'BUY',
            tradeDate: '2026-01-07',
            quantity: '3',
            unitPrice: '8.12345678',
            fees: '0',
            taxes: '0',
            currency: 'BRL',
            broker: 'BANCO EXEMPLO S/A',
            notes: null,
            warnings: [],
            review: null
          }
        },
        {
          row: 'Negociação:4',
          entry: {
            symbol: 'WXYZ11',
            type: 'BUY',
            tradeDate: '2026-01-05',
            quantity: '7',
            unitPrice: '101.25',
            fees: '0',
            taxes: '0',
            currency: 'BRL',
            broker: 'BANCO EXEMPLO S/A',
            notes: null,
            warnings: [],
            review: null
          }
        }
      ]
    );
  });

  it('refuses a file by its content first, then by its name, then by its layout', async () => {
    await assert.rejects(
      readImportFile(
        { name: 'old.xls', content: LEGACY_XLS, userId: READER },
        NOW
      ),
      refusedWith(TransactionImportMessages.FILE_LEGACY)
    );
    await assert.rejects(
      readImportFile(
        { name: 'ex3.xlsx', content: TEMPLATE, userId: READER },
        NOW
      ),
      refusedWith(TransactionImportMessages.FILE_UNSUPPORTED)
    );
    await assert.rejects(
      readImportFile(
        {
          name: 'other.xlsx',
          userId: READER,
          content: workbookOf([{ name: 'Other', rows: [['a', 'b']] }])
        },
        NOW
      ),
      refusedWith(TransactionImportMessages.FORMAT_UNRECOGNIZED)
    );
  });

  it('refuses a read while the same user has two waiting or running, not another user', async () => {
    const read = (userId: string) =>
      readImportFile({ name: 'ex3.csv', content: TEMPLATE, userId }, NOW);
    const held = [read(READER), read(READER)];

    await assert.rejects(
      read(READER),
      (error) =>
        error instanceof ThrottledError &&
        error.status === 429 &&
        error.message === TransactionImportMessages.READ_BUSY
    );
    assert.equal((await read('another reader')).rows.length, 1);
    await Promise.all(held);
    assert.equal((await read(READER)).rows.length, 1);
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
        readImportFile({ name: 'dense.xlsx', content, userId: READER }, NOW),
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
