import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { fixedIncomeQuoteWithStatusOf } from '@/domain/FixedIncomeCurve';
import type {
  EconomicIndex,
  EconomicSeriesPoint,
  FixedIncomeSpec,
  Instrument
} from '@/domain/models';
import type {
  AssetRepository,
  InstrumentRepository,
  MarketQuoteRepository,
  PortfolioRepository,
  TransactionRepository
} from '@/infra/database';
import {
  GetEconomicSeriesService,
  GetPriceHistoryService,
  type GetExchangeRateHistoryService
} from '@/services/market-data';
import { FakeMarketDataProvider } from '@/test/FakeMarketDataProvider';

import { GetPortfolioPerformanceService } from './GetPortfolioPerformanceService';

const day = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

const PORTFOLIO_ID = '11111111-1111-4111-8111-111111111111';
const USER_ID = '22222222-2222-4222-8222-222222222222';
const BOND_ID = '33333333-3333-4333-8333-333333333333';
const HOMONYM_CDI_ID = '44444444-4444-4444-8444-444444444444';

describe('GetPortfolioPerformanceService', () => {
  it('prefers homonymous catalog instruments for bare CDI while series:CDI forces economic series', async () => {
    const now = new Date('2026-01-07T15:00:00.000Z');
    const cdiInstrument: Instrument = {
      id: HOMONYM_CDI_ID,
      symbol: 'CDI',
      name: 'Catalog CDI ETF',
      type: 'ETF',
      market: 'B3',
      currency: 'BRL',
      sector: null,
      country: 'BR',
      ownerId: null,
      fixedIncomeSpec: null,
      createdAt: day('2025-01-01'),
      updatedAt: day('2025-01-01')
    };
    const bondSpec: FixedIncomeSpec = {
      instrumentId: BOND_ID,
      indexer: 'PREFIXED',
      rate: '12',
      issueDate: '2026-01-05',
      applicationDate: null,
      maturityDate: null,
      liquidity: null,
      isTaxExempt: false
    };
    const bondInstrument: Instrument = {
      id: BOND_ID,
      symbol: 'CDBPRE12',
      name: 'CDB Pré 12%',
      type: 'BOND',
      market: null,
      currency: 'BRL',
      sector: null,
      country: 'BR',
      ownerId: USER_ID,
      fixedIncomeSpec: bondSpec,
      createdAt: day('2026-01-05'),
      updatedAt: day('2026-01-05')
    };

    let catalogHasCdi = true;
    const economicPoints: Array<EconomicSeriesPoint> = [
      {
        id: 'cdi-1',
        series: 'CDI',
        date: day('2026-01-05'),
        value: '0.05',
        source: 'fake',
        createdAt: day('2026-01-05')
      },
      {
        id: 'cdi-2',
        series: 'CDI',
        date: day('2026-01-06'),
        value: '0.05',
        source: 'fake',
        createdAt: day('2026-01-06')
      }
    ];
    const economicService = GetEconomicSeriesService.create(
      {
        getPoints: async ({ series }: { series: EconomicIndex }) =>
          series === 'CDI' ? economicPoints : [],
        recordPoints: async () => 0,
        getSync: async () => null,
        recordSync: async () => undefined
      },
      {
        getSeries: async () => ({ outcome: 'quoted', points: [] })
      },
      () => now
    );

    const instrumentRepository = {
      getByIds: async () => [bondInstrument],
      getById: async (id: string) =>
        id === BOND_ID
          ? bondInstrument
          : id === HOMONYM_CDI_ID
            ? cdiInstrument
            : null,
      getVisibleBySymbol: async ({ symbol }: { symbol: string }) =>
        symbol === 'CDI' && catalogHasCdi ? cdiInstrument : null
    } as unknown as InstrumentRepository;

    const marketQuoteRepository = {
      getDailyCloses: async ({ instrumentId }: { instrumentId: string }) =>
        instrumentId === HOMONYM_CDI_ID
          ? [
              {
                id: 'q1',
                instrumentId: HOMONYM_CDI_ID,
                price: '50',
                currency: 'BRL',
                source: 'fake',
                timestamp: day('2026-01-05'),
                createdAt: day('2026-01-05')
              },
              {
                id: 'q2',
                instrumentId: HOMONYM_CDI_ID,
                price: '55',
                currency: 'BRL',
                source: 'fake',
                timestamp: day('2026-01-06'),
                createdAt: day('2026-01-06')
              }
            ]
          : [],
      recordDailyCloses: async () => 0
    } as unknown as MarketQuoteRepository;

    const priceHistoryService = GetPriceHistoryService.create(
      instrumentRepository,
      marketQuoteRepository,
      new FakeMarketDataProvider({}),
      economicService,
      () => now
    );

    const service = GetPortfolioPerformanceService.create(
      {} as AssetRepository,
      instrumentRepository,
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
        getLedgerUpTo: async () => [
          {
            instrumentId: BOND_ID,
            sequence: 1n,
            type: 'BUY',
            quantity: '1000',
            unitPrice: '1',
            fees: '0',
            taxes: '0',
            currency: 'BRL',
            executedAt: day('2026-01-05')
          }
        ]
      } as unknown as TransactionRepository,
      priceHistoryService,
      {
        execute: async () => new Map()
      } as unknown as GetExchangeRateHistoryService,
      economicService,
      () => now
    );

    // 1. Bare 'CDI' resolves homonymous catalog instrument when one exists.
    const withHomonym = await service.execute({
      userId: USER_ID,
      portfolioId: PORTFOLIO_ID,
      range: '1W',
      benchmark: 'CDI'
    });

    assert.equal(withHomonym.benchmark?.name, 'Catalog CDI ETF');
    assert.equal(withHomonym.benchmark?.series[0].close, '50');

    // 2. Explicit 'series:CDI' always resolves the economic series, even with a homonym in catalog.
    const explicitSeries = await service.execute({
      userId: USER_ID,
      portfolioId: PORTFOLIO_ID,
      range: '1W',
      benchmark: 'series:CDI'
    });

    assert.equal(explicitSeries.benchmark?.name, 'CDI');
    assert.equal(explicitSeries.benchmark?.series[0].close, '100');

    // 3. Bare 'CDI' falls back to economic series when no homonymous instrument exists.
    catalogHasCdi = false;
    const fallbackSeries = await service.execute({
      userId: USER_ID,
      portfolioId: PORTFOLIO_ID,
      range: '1W',
      benchmark: 'CDI'
    });

    assert.equal(fallbackSeries.benchmark?.name, 'CDI');

    // 4. Chart final point on today matches mark-to-curve quote price from FixedIncomeCurve.
    const expectedQuote = fixedIncomeQuoteWithStatusOf(
      bondSpec,
      'BRL',
      now,
      {}
    );
    const lastChartPoint = explicitSeries.series.at(-1);

    assert.ok(expectedQuote.quote);
    assert.ok(lastChartPoint);
    assert.equal(lastChartPoint.date.toISOString(), '2026-01-07T00:00:00.000Z');
    assert.ok(
      Math.abs(
        Number(lastChartPoint.value) - Number(expectedQuote.quote.price) * 1000
      ) < 1e-9
    );
  });

  it('fetches prior IPCA months so 1W real return computes estimated real return when current month is unpublished', async () => {
    const now = new Date('2026-11-10T15:00:00.000Z');
    const bondSpec: FixedIncomeSpec = {
      instrumentId: BOND_ID,
      indexer: 'PREFIXED',
      rate: '12',
      issueDate: '2026-11-01',
      applicationDate: null,
      maturityDate: null,
      liquidity: null,
      isTaxExempt: false
    };
    const bondInstrument: Instrument = {
      id: BOND_ID,
      symbol: 'CDBPRE12',
      name: 'CDB Pré 12%',
      type: 'BOND',
      market: null,
      currency: 'BRL',
      sector: null,
      country: 'BR',
      ownerId: USER_ID,
      fixedIncomeSpec: bondSpec,
      createdAt: day('2026-11-01'),
      updatedAt: day('2026-11-01')
    };
    const requestedRanges: Array<{ from: Date; to: Date }> = [];
    const economicService = GetEconomicSeriesService.create(
      {
        getPoints: async ({ series, from, to }) => {
          if (series === 'IPCA') requestedRanges.push({ from, to });

          return series === 'IPCA' &&
            from.getTime() <= day('2026-10-01').getTime()
            ? [
                {
                  id: 'ipca-oct',
                  series: 'IPCA',
                  date: day('2026-10-01'),
                  value: '0.5',
                  source: 'fake',
                  createdAt: day('2026-10-01')
                }
              ]
            : [];
        },
        recordPoints: async () => 0,
        getSync: async () => null,
        recordSync: async () => undefined
      },
      {
        getSeries: async () => ({ outcome: 'quoted', points: [] })
      },
      () => now
    );
    const instrumentRepository = {
      getByIds: async () => [bondInstrument],
      getById: async () => bondInstrument
    } as unknown as InstrumentRepository;
    const priceHistoryService = GetPriceHistoryService.create(
      instrumentRepository,
      {
        getDailyCloses: async () => [],
        recordDailyCloses: async () => 0
      } as unknown as MarketQuoteRepository,
      new FakeMarketDataProvider({}),
      economicService,
      () => now
    );
    const service = GetPortfolioPerformanceService.create(
      {} as AssetRepository,
      instrumentRepository,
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
        getLedgerUpTo: async () => [
          {
            instrumentId: BOND_ID,
            sequence: 1n,
            type: 'BUY',
            quantity: '1000',
            unitPrice: '1',
            fees: '0',
            taxes: '0',
            currency: 'BRL',
            executedAt: day('2026-11-01')
          }
        ]
      } as unknown as TransactionRepository,
      priceHistoryService,
      {
        execute: async () => new Map()
      } as unknown as GetExchangeRateHistoryService,
      economicService,
      () => now
    );

    const result = await service.execute({
      userId: USER_ID,
      portfolioId: PORTFOLIO_ID,
      range: '1W',
      realReturn: true
    });

    assert.equal(requestedRanges.length, 1);
    assert.equal(
      requestedRanges[0].from.toISOString(),
      '2026-08-01T00:00:00.000Z'
    );
    assert.equal(result.realReturn, true);
    assert.equal(result.inflationAvailable, true);
    assert.equal(result.inflationAvailableThrough, '2026-10');
    assert.equal(result.inflationEstimated, true);
  });
});
