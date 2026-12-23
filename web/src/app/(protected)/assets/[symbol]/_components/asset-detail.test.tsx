import { SearchParamsContext } from 'next/dist/shared/lib/hooks-client-context.shared-runtime';

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { PositionDetail } from '@/app/api/v1/portfolio';
import type {
  GetPortfoliosResponseData,
  Portfolio
} from '@/app/api/v1/portfolios';
import { LISTED_PORTFOLIOS_PAGE } from '@/hooks/use-portfolio';
import type { Locale } from '@/i18n/config';
import { queryKeys } from '@/lib/react-query';
import { DEFAULT_PORTFOLIO_SETTINGS } from '@/test/fixtures/portfolios';
import { nbsp, renderWithIntl, textOf } from '@/test/intl';
import { withQueryData } from '@/test/queries';
import { withRouter } from '@/test/router';

import { AssetDetail } from './asset-detail';

const PORTFOLIO: Portfolio = {
  id: 'portfolio-1',
  name: 'Principal',
  baseCurrency: 'BRL',
  ...DEFAULT_PORTFOLIO_SETTINGS,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z'
};

const PORTFOLIOS_PAGE: GetPortfoliosResponseData = {
  portfolios: [PORTFOLIO],
  pagination: { page: 1, limit: 100, total: 1, totalPages: 1 }
};

const FIXED_INCOME_POSITION: PositionDetail = {
  symbol: 'CDB110',
  name: 'CDB Banco X 110% CDI',
  type: 'BOND',
  market: 'B3',
  currency: 'BRL',
  sector: null,
  baseCurrency: 'BRL',
  quantity: '1000',
  averageCost: '1',
  marketPrice: '1.1234',
  marketValue: '1123.40',
  allocation: '1',
  profitLoss: '123.40',
  profitLossPercent: '0.1234',
  quote: {
    price: '1.1234',
    previousClose: '1.1230',
    dayChange: '0.0004053',
    dayChangePercent: '0.0004',
    currency: 'BRL',
    timestamp: '2026-12-03T18:00:00.000Z'
  },
  fixedIncome: {
    indexer: 'CDI_PERCENT',
    rate: '110',
    issueDate: '2026-01-02',
    applicationDate: '2026-01-02',
    maturityDate: '2028-01-02',
    liquidity: 'Diária',
    isTaxExempt: false,
    taxEstimate: {
      taxRate: '0.2',
      estimatedTax: '24.68',
      netMarketValue: '1098.72',
      holdingDays: 335
    }
  }
};

const STOCK_POSITION: PositionDetail = {
  symbol: 'PETR4',
  name: 'Petrobras PN',
  type: 'STOCK',
  market: 'B3',
  currency: 'BRL',
  sector: 'Energy',
  baseCurrency: 'BRL',
  quantity: '100',
  averageCost: '35',
  marketPrice: '40',
  marketValue: '4000',
  allocation: '1',
  profitLoss: '500',
  profitLossPercent: '0.1429'
};

const renderAsset = (position: PositionDetail, locale: Locale = 'pt-BR') =>
  renderWithIntl(
    withRouter(
      <SearchParamsContext value={new URLSearchParams()}>
        {withQueryData(
          [
            [queryKeys.portfolioPage(LISTED_PORTFOLIOS_PAGE), PORTFOLIOS_PAGE],
            [queryKeys.position(PORTFOLIO.id, position.symbol), position]
          ],
          <AssetDetail symbol={position.symbol} />
        )}
      </SearchParamsContext>
    ),
    locale
  );

describe('AssetDetail', () => {
  it('shows applicable regressive tax rate, unit dayChange precision, and hides ticker migration for fixed income', () => {
    const ptMarkup = renderAsset(FIXED_INCOME_POSITION, 'pt-BR');
    const ptText = textOf(ptMarkup);

    assert.ok(ptText.includes('IR regressivo\u00a0· 20%'));
    assert.ok(ptText.includes(nbsp('+R$ 0,00041')));
    assert.doesNotMatch(ptText, /Migrar ticker/);

    const enText = textOf(renderAsset(FIXED_INCOME_POSITION, 'en-US'));

    assert.ok(enText.includes('Regressive income tax\u00a0· 20%'));
    assert.doesNotMatch(enText, /Migrate ticker/);
  });

  it('shows tax-exempt label for exempt fixed income and falls back to bracket range without taxEstimate', () => {
    const exemptText = textOf(
      renderAsset({
        ...FIXED_INCOME_POSITION,
        fixedIncome: {
          ...FIXED_INCOME_POSITION.fixedIncome!,
          isTaxExempt: true
        }
      })
    );

    assert.ok(exemptText.includes('Isento de IR'));

    const fallbackText = textOf(
      renderAsset({
        ...FIXED_INCOME_POSITION,
        fixedIncome: {
          ...FIXED_INCOME_POSITION.fixedIncome!,
          taxEstimate: undefined
        }
      })
    );

    assert.ok(fallbackText.includes('IR regressivo (22,5% a 15%)'));
  });

  it('shows ticker migration action for listed non-fixed-income assets', () => {
    const text = textOf(renderAsset(STOCK_POSITION, 'pt-BR'));

    assert.match(text, /Migrar ticker/);
  });
});
