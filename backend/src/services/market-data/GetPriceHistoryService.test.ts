import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { FixedIncomeSpec, Instrument } from '@/domain/models';
import type {
  InstrumentRepository,
  MarketQuoteRepository
} from '@/infra/database';
import { FakeMarketDataProvider } from '@/test/FakeMarketDataProvider';

import { GetEconomicSeriesService } from './GetEconomicSeriesService';
import { GetPriceHistoryService } from './GetPriceHistoryService';

const day = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

const LATE_NIGHT_BRT = new Date('2026-12-04T02:46:00.000Z');

describe('GetPriceHistoryService', () => {
  it('clamps fixed-income curve history end date to brazilianToday at 23:46 BRT', async () => {
    const spec: FixedIncomeSpec = {
      instrumentId: 'bond-pre',
      indexer: 'PREFIXED',
      rate: '12',
      issueDate: '2026-11-03',
      applicationDate: null,
      maturityDate: null,
      liquidity: null,
      isTaxExempt: false
    };
    const instrument: Instrument = {
      id: 'bond-pre',
      symbol: 'PRE2028',
      name: 'Prefixado 12%',
      type: 'BOND',
      market: null,
      currency: 'BRL',
      sector: null,
      country: 'BR',
      ownerId: 'user-1',
      fixedIncomeSpec: spec,
      createdAt: day('2026-11-03'),
      updatedAt: day('2026-11-03')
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
    const service = GetPriceHistoryService.create(
      { getById: async () => instrument } as unknown as InstrumentRepository,
      {
        getDailyCloses: async () => [],
        recordDailyCloses: async () => 0
      } as unknown as MarketQuoteRepository,
      new FakeMarketDataProvider({}),
      economicSeriesService,
      () => LATE_NIGHT_BRT
    );

    const closes = await service.execute({
      instrumentId: instrument.id,
      instrument,
      from: day('2026-12-01'),
      to: day('2026-12-04')
    });

    assert.deepEqual(
      closes.map(({ timestamp }) => timestamp.toISOString()),
      [
        '2026-12-01T00:00:00.000Z',
        '2026-12-02T00:00:00.000Z',
        '2026-12-03T00:00:00.000Z'
      ]
    );
  });
});
