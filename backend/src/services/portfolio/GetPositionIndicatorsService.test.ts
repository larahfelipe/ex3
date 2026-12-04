import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { FixedIncomeSpec } from '@/domain/models';
import type {
  AssetRepository,
  InstrumentRepository,
  MarketQuoteRepository,
  PortfolioRepository,
  TransactionRepository
} from '@/infra/database';
import {
  GetEconomicSeriesService,
  GetPriceHistoryService
} from '@/services/market-data';
import { FakeMarketDataProvider } from '@/test/FakeMarketDataProvider';

import { GetPositionIndicatorsService } from './GetPositionIndicatorsService';

const day = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

const PORTFOLIO_ID = '11111111-1111-4111-8111-111111111111';
const USER_ID = '22222222-2222-4222-8222-222222222222';
const BOND_ID = '33333333-3333-4333-8333-333333333333';
const LATE_NIGHT_BRT = new Date('2026-12-04T02:46:00.000Z');

describe('GetPositionIndicatorsService', () => {
  it('uses brazilianToday for fixed-income indicators while keeping ledger cutoff at now', async () => {
    const spec: FixedIncomeSpec = {
      instrumentId: BOND_ID,
      indexer: 'PREFIXED',
      rate: '12',
      issueDate: '2026-11-03',
      applicationDate: null,
      maturityDate: null,
      liquidity: null,
      isTaxExempt: false
    };
    const instrument = {
      id: BOND_ID,
      currency: 'BRL',
      fixedIncomeSpec: spec
    };
    const economicSeriesService = GetEconomicSeriesService.create(
      {
        getPoints: async () => [],
        recordPoints: async () => 0,
        getSync: async () => null,
        recordSync: async () => undefined
      },
      { getSeries: async () => ({ outcome: 'quoted', points: [] }) },
      () => LATE_NIGHT_BRT
    );
    const priceHistoryService = GetPriceHistoryService.create(
      {} as InstrumentRepository,
      {
        getDailyCloses: async () => [],
        recordDailyCloses: async () => 0
      } as unknown as MarketQuoteRepository,
      new FakeMarketDataProvider({}),
      economicSeriesService,
      () => LATE_NIGHT_BRT
    );

    const ledgerTos: Array<Date> = [];
    const service = GetPositionIndicatorsService.create(
      {
        getPositionWithSpec: async () => ({
          instrumentId: BOND_ID,
          investedValue: '1000',
          instrument
        })
      } as unknown as AssetRepository,
      {
        getById: async () => ({
          id: PORTFOLIO_ID,
          name: 'Main',
          baseCurrency: 'BRL',
          userId: USER_ID,
          positions: [],
          createdAt: day('2025-01-01'),
          updatedAt: day('2025-01-01')
        })
      } as unknown as PortfolioRepository,
      {
        getLedgerUpTo: async ({ to }: { to: Date }) => {
          ledgerTos.push(to);

          return [];
        }
      } as unknown as TransactionRepository,
      priceHistoryService,
      () => LATE_NIGHT_BRT
    );

    const indicators = await service.execute({
      userId: USER_ID,
      portfolioId: PORTFOLIO_ID,
      symbol: 'PRE2028'
    });

    assert.equal(ledgerTos[0].toISOString(), LATE_NIGHT_BRT.toISOString());
    assert.equal(
      indicators.prices?.closedOn.toISOString(),
      '2026-12-03T00:00:00.000Z'
    );
  });
});
