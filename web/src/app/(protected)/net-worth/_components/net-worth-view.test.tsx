import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { NetWorthSnapshot } from '@/app/api/v1/net-worth';
import { calendarDayOf, currentInstant } from '@/lib/dates';
import { queryKeys } from '@/lib/react-query';
import { nbsp, renderWithIntl, textOf } from '@/test/intl';
import { withQueryData } from '@/test/queries';

import { NetWorthView } from './net-worth-view';

const SNAPSHOT: NetWorthSnapshot = {
  currency: 'BRL',
  netWorth: '95000',
  isComplete: true,
  assets: {
    total: '100000',
    invested: '80000',
    profitLoss: '20000',
    portfolioCount: 1,
    heldPositionCount: 3,
    missingQuoteCount: 0,
    byPortfolio: [
      {
        id: 'portfolio-1',
        name: 'Principal',
        baseCurrency: 'BRL',
        color: null,
        heldPositionCount: 3,
        totalValue: '100000',
        investedValue: '80000',
        profitLoss: '20000',
        profitLossPercent: '0.25',
        allocation: '1'
      }
    ],
    excludedPortfolios: []
  },
  liabilities: {
    total: '5000',
    count: 2,
    unpricedCount: 0,
    unpricedCurrencies: [],
    overdue: { count: 1, amount: '1200' },
    creditCards: { count: 1, amount: '3800' },
    byKind: {
      oneTime: { count: 1, amount: '1200' },
      installments: { count: 1, amount: '3800' },
      recurring: { count: 0, amount: '0' }
    }
  }
};

describe('NetWorthView', () => {
  it('renders Metric cards inside links without invalid dt/dd tags outside dl', () => {
    const today = calendarDayOf(currentInstant());
    const markup = renderWithIntl(
      withQueryData(
        [[queryKeys.netWorth(null, today), SNAPSHOT]],
        <NetWorthView />
      )
    );

    const anchorMatches = [...markup.matchAll(/<a\b[^>]*>[\s\S]*?<\/a>/g)];

    assert.ok(anchorMatches.length > 0);

    for (const [anchorHtml] of anchorMatches) {
      assert.doesNotMatch(anchorHtml, /<dt\b|<dd\b/);
    }
  });

  it('counts each kind of bill under its name below sm, and in its own column from sm', () => {
    const today = calendarDayOf(currentInstant());
    const markup = renderWithIntl(
      withQueryData(
        [[queryKeys.netWorth(null, today), SNAPSHOT]],
        <NetWorthView />
      )
    );
    const headersOf = (text: string) =>
      [...markup.matchAll(/<th[^>]*scope="row"[^>]*>(.*?)<\/th>/g)]
        .map(([, header]) => header)
        .filter((header) => header.startsWith(text));

    assert.deepEqual(
      ['Contas avulsas', 'Parcelamentos', 'Recorrentes'].map((kind) =>
        textOf(headersOf(kind)[0] ?? '')
      ),
      [
        'Contas avulsas1 conta',
        'Parcelamentos1 conta',
        'Recorrentes (até o mês atual)Nenhuma conta'
      ]
    );
    assert.match(
      markup,
      /<th[^>]*class="[^"]*max-sm:hidden[^"]*"[^>]*>Contas<\/th>/
    );
  });

  it('uses the API default currency without forcing BRL when no currency is explicitly requested', () => {
    const today = calendarDayOf(currentInstant());
    const usdSnapshot: NetWorthSnapshot = {
      ...SNAPSHOT,
      currency: 'USD',
      assets: {
        ...SNAPSHOT.assets,
        byPortfolio: [
          {
            ...SNAPSHOT.assets.byPortfolio[0],
            baseCurrency: 'USD'
          }
        ]
      }
    };
    const markup = renderWithIntl(
      withQueryData(
        [[queryKeys.netWorth(null, today), usdSnapshot]],
        <NetWorthView />
      )
    );
    const text = textOf(markup);

    assert.ok(text.includes(nbsp('US$ 95.000,00')));
    assert.doesNotMatch(text, /R\$/);
    assert.match(markup, /href="\/portfolios\/consolidated"/);
  });
});
