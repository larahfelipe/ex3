import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Portfolio } from '@/app/api/v1/portfolios';
import type {
  GetTransactionEventsResponseData,
  TransactionEvent,
  TransactionSnapshot
} from '@/app/api/v1/transaction-events';
import type { Locale } from '@/i18n/config';
import { formatOf } from '@/i18n/format';
import { translatorOf } from '@/i18n/translator';
import { queryKeys } from '@/lib/react-query';
import { PrivacyProvider, PRIVATE_MASK } from '@/providers/privacy-provider';
import { DEFAULT_PORTFOLIO_SETTINGS } from '@/test/fixtures/portfolios';
import { nbsp, renderWithIntl, textOf } from '@/test/intl';
import { withQueryData } from '@/test/queries';
import { withRouter } from '@/test/router';

import { AssetHistory, transactionChangesOf } from './asset-history';

const PORTFOLIO: Portfolio = {
  id: 'portfolio-1',
  name: 'Principal',
  baseCurrency: 'BRL',
  ...DEFAULT_PORTFOLIO_SETTINGS,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z'
};

const SYMBOL = 'PETR4';

const BUY: TransactionSnapshot = {
  type: 'BUY',
  quantity: '10',
  unitPrice: '25',
  fees: '4.9',
  taxes: '0.1',
  currency: 'BRL',
  executedAt: '2026-11-02T13:00:00.000Z',
  broker: 'XP',
  notes: null
};

const EVENTS: Array<TransactionEvent> = [
  {
    id: 'event-5',
    type: 'IMPORT_UNDONE',
    import: { id: 'import-1', fileName: 'notas-b3.csv' },
    transactionCount: 1,
    createdAt: '2026-12-20T13:00:00.000Z'
  },
  {
    id: 'event-4',
    type: 'IMPORTED',
    import: { id: 'import-1', fileName: 'notas-b3.csv' },
    transactionCount: 2,
    createdAt: '2026-12-19T13:00:00.000Z'
  },
  {
    id: 'event-3',
    type: 'DELETED',
    transactionId: 'transaction-2',
    snapshot: {
      ...BUY,
      type: 'SELL',
      quantity: '5',
      unitPrice: '30.1',
      fees: '0',
      taxes: '0',
      executedAt: '2026-11-10T13:00:00.000Z',
      broker: null
    },
    createdAt: '2026-12-12T13:00:00.000Z'
  },
  {
    id: 'event-2',
    type: 'UPDATED',
    transactionId: 'transaction-1',
    snapshot: {
      ...BUY,
      unitPrice: '25.5',
      executedAt: '2026-11-03T13:00:00.000Z',
      notes: 'Aporte mensal'
    },
    changes: {
      notes: { from: null, to: 'Aporte mensal' },
      unitPrice: { from: '25', to: '25.5' },
      executedAt: {
        from: '2026-11-02T13:00:00.000Z',
        to: '2026-11-03T13:00:00.000Z'
      }
    },
    createdAt: '2026-12-11T13:00:00.000Z'
  },
  {
    id: 'event-1',
    type: 'CREATED',
    transactionId: 'transaction-1',
    snapshot: BUY,
    createdAt: '2026-12-10T13:00:00.000Z'
  }
];

const pageOf = (
  items: Array<TransactionEvent>,
  totalPages = 1
): GetTransactionEventsResponseData => ({
  items,
  page: 1,
  pageSize: 10,
  total: totalPages === 1 ? items.length : totalPages * 10,
  totalPages
});

const renderHistory = (
  page: GetTransactionEventsResponseData,
  {
    locale = 'pt-BR',
    isPrivate = false
  }: Partial<{
    locale: Locale;
    isPrivate: boolean;
  }> = {}
) =>
  renderWithIntl(
    withRouter(
      <PrivacyProvider initialPrivate={isPrivate}>
        {withQueryData(
          [
            [
              queryKeys.transactionEvents(PORTFOLIO.id, {
                symbol: SYMBOL,
                page: 1,
                pageSize: 10
              }),
              page
            ]
          ],
          <AssetHistory portfolio={PORTFOLIO} symbol={SYMBOL} />
        )}
      </PrivacyProvider>
    ),
    locale
  );

const t = translatorOf('pt-BR', 'transactions');
const format = formatOf('pt-BR');
const TEXT = { none: 'nenhuma', isPrivate: false };

describe('asset change history', () => {
  it('lists every recorded change newest first, under its own title', () => {
    const markup = renderHistory(pageOf(EVENTS));
    const titles = [
      'Importação desfeita',
      'Arquivo importado',
      'Transação excluída',
      'Transação editada',
      'Transação adicionada'
    ].map((title) => markup.indexOf(`>${title}<`));

    assert.ok(titles.every((index) => index >= 0));
    assert.deepEqual(
      titles,
      titles.toSorted((a, b) => a - b)
    );
    assert.equal(markup.match(/<li /g)?.length, EVENTS.length);
    assert.match(
      markup,
      /<time dateTime="2026-12-20T13:00:00.000Z"[^>]*>20\/12\/2026</
    );
    assert.match(
      textOf(markup),
      /Transações registradas antes da criação deste histórico não aparecem/
    );
  });

  it('words an import and its undo with the count and the file', () => {
    const text = textOf(renderHistory(pageOf(EVENTS)));

    assert.match(text, /2 transações importadas de notas-b3\.csv/);
    assert.match(text, /1 transação de notas-b3\.csv removida/);

    const english = textOf(renderHistory(pageOf(EVENTS), { locale: 'en-US' }));

    assert.match(english, /2 transactions imported from notas-b3\.csv/);
    assert.match(english, /1 transaction from notas-b3\.csv removed/);
  });

  it('keeps what an added or deleted transaction was', () => {
    const markup = renderHistory(pageOf(EVENTS));
    const text = textOf(markup);

    assert.ok(
      text.includes(`Compra em 02/11/2026\u00a0· 10 × ${nbsp('R$ 25,00')}`)
    );
    assert.ok(
      text.includes(`Venda em 10/11/2026\u00a0· 5 × ${nbsp('R$ 30,10')}`)
    );
    assert.match(markup, /<dt>Taxas<\/dt><dd[^>]*>R\$\s4,90<\/dd>/);
    assert.match(markup, /<dt>Impostos<\/dt><dd[^>]*>R\$\s0,10<\/dd>/);
    assert.match(markup, /<dt>Corretora<\/dt><dd[^>]*>XP<\/dd>/);
    assert.equal(markup.match(/<dt>Taxas<\/dt>/g)?.length, 1);
  });

  it('lists an edit’s changed fields in the form’s order, whatever order they were stored in', () => {
    const markup = renderHistory(pageOf(EVENTS));
    const labels = [...markup.matchAll(/<dt class="[^"]*">([^<]+)<\/dt>/g)].map(
      ([, label]) => label
    );

    assert.deepEqual(labels, ['Data', 'Preço unitário', 'Observações']);
    assert.ok(
      textOf(markup).includes(
        `${nbsp('R$ 25,00')} passou para ${nbsp('R$ 25,50')}`
      )
    );
    assert.match(textOf(markup), /02\/11\/2026 passou para 03\/11\/2026/);
    assert.match(textOf(markup), /nenhuma passou para Aporte mensal/);
  });

  it('hides every amount in privacy mode', () => {
    const text = textOf(renderHistory(pageOf(EVENTS), { isPrivate: true }));

    assert.doesNotMatch(text, /R\$/);
    assert.ok(text.includes(`${PRIVATE_MASK} passou para ${PRIVATE_MASK}`));
    assert.match(text, /10 × ••••/);
  });

  it('says why the history can be empty', () => {
    const text = textOf(renderHistory(pageOf([])));

    assert.match(text, /Ainda não há alterações registradas neste ativo/);
    assert.match(
      text,
      /transações registradas antes da criação deste histórico não aparecem/
    );
  });

  it('offers the other pages when there are more changes', () => {
    assert.match(
      renderHistory(pageOf(EVENTS, 2)),
      /aria-label="Páginas do histórico de alterações"/
    );
    assert.doesNotMatch(
      renderHistory(pageOf(EVENTS)),
      /Páginas do histórico de alterações/
    );
  });
});

describe('transaction edit changes', () => {
  it('names a split’s quantity as its factor and the price after the type', () => {
    const split = {
      ...BUY,
      type: 'SPLIT',
      quantity: '3',
      unitPrice: '0'
    } as const;

    assert.deepEqual(
      transactionChangesOf(
        split,
        { quantity: { from: '2', to: '3' } },
        t,
        format,
        TEXT
      ),
      [{ field: 'quantity', label: 'Fator', from: '2', to: '3' }]
    );

    const dividend = { ...BUY, type: 'DIVIDEND', unitPrice: '0.35' } as const;

    assert.equal(
      transactionChangesOf(
        dividend,
        { unitPrice: { from: '0.3', to: '0.35' } },
        t,
        format,
        TEXT
      )[0]?.label,
      'Valor por unidade'
    );

    assert.deepEqual(
      transactionChangesOf(
        { ...BUY, type: 'SELL' },
        {
          type: { from: 'BUY', to: 'SELL' },
          unitPrice: { from: '24', to: '25' }
        },
        t,
        format,
        TEXT
      ).map(({ label, from, to }) => [label, from, to]),
      [
        ['Tipo', 'Compra', 'Venda'],
        ['Preço unitário', nbsp('R$ 24,00'), nbsp('R$ 25,00')]
      ]
    );
  });

  it('words each side of a change in its own currency', () => {
    const changes = transactionChangesOf(
      { ...BUY, currency: 'BRL', unitPrice: '50' },
      {
        unitPrice: { from: '10', to: '50' },
        currency: { from: 'USD', to: 'BRL' }
      },
      t,
      format,
      TEXT
    );

    assert.deepEqual(
      changes.map(({ field, from, to }) => [field, from, to]),
      [
        ['unitPrice', nbsp('US$ 10,00'), nbsp('R$ 50,00')],
        ['currency', 'USD', 'BRL']
      ]
    );
  });

  it('masks a unit price in privacy mode', () => {
    assert.deepEqual(
      transactionChangesOf(
        BUY,
        { unitPrice: { from: '24', to: '25' } },
        t,
        format,
        { ...TEXT, isPrivate: true }
      )[0],
      {
        field: 'unitPrice',
        label: 'Preço unitário',
        from: PRIVATE_MASK,
        to: PRIVATE_MASK
      }
    );
  });
});
