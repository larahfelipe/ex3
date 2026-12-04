import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { FixedIncomeSpec } from '@/domain/models';
import type {
  AssetRepository,
  InstrumentRepository,
  PortfolioRepository,
  TransactionRepository
} from '@/infra/database';
import { GetEconomicSeriesService } from '@/services/market-data';
import { FakeMarketDataProvider } from '@/test/FakeMarketDataProvider';

import { GetPortfolioPositionService } from './GetPortfolioPositionService';
import type { PricedPosition } from './QuotedHoldings';

const day = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

const PORTFOLIO_ID = '11111111-1111-4111-8111-111111111111';
const USER_ID = '22222222-2222-4222-8222-222222222222';
const BOND_ID = '33333333-3333-4333-8333-333333333333';
const LATE_NIGHT_BRT = new Date('2026-12-04T02:46:00.000Z');

const createService = (baseCurrency: string, ledgerToCapture: Array<Date>) => {
  const spec: FixedIncomeSpec = {
    instrumentId: BOND_ID,
    indexer: 'PREFIXED',
    rate: '12',
    issueDate: '2026-11-03',
    applicationDate: null,
    maturityDate: '2027-11-03',
    liquidity: 'D+0',
    isTaxExempt: false
  };
  const position: PricedPosition = {
    instrumentId: BOND_ID,
    symbol: 'PRE2027',
    name: 'Prefixado 12%',
    type: 'BOND',
    market: null,
    currency: 'BRL',
    sector: null,
    fixedIncomeSpec: spec,
    quantity: '1000',
    averageCost: '1',
    investedValue: '1000',
    ledgerCurrency: 'BRL'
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

  return GetPortfolioPositionService.create(
    {
      getPricedPositions: async () => [position]
    } as unknown as AssetRepository,
    {
      getById: async () => ({
        id: PORTFOLIO_ID,
        name: 'Main',
        baseCurrency,
        userId: USER_ID,
        positions: [],
        createdAt: day('2025-01-01'),
        updatedAt: day('2025-01-01')
      })
    } as unknown as PortfolioRepository,
    new FakeMarketDataProvider({
      BRLUSD: [{ price: '0.2', currency: 'USD', timestamp: LATE_NIGHT_BRT }]
    }),
    {
      getAliasesForInstrument: async () => []
    } as unknown as InstrumentRepository,
    {
      getLedgerUpTo: async ({ to }: { to: Date }) => {
        ledgerToCapture.push(to);

        return [
          {
            instrumentId: BOND_ID,
            sequence: 1n,
            type: 'BUY',
            quantity: '1000',
            unitPrice: '1',
            fees: '0',
            taxes: '0',
            currency: 'BRL',
            executedAt: new Date('2026-11-03T12:00:00.000Z')
          }
        ];
      }
    } as unknown as TransactionRepository,
    economicSeriesService,
    () => LATE_NIGHT_BRT
  );
};

describe('GetPortfolioPositionService', () => {
  it('computes 30 holdingDays and Dec 3 mark-to-curve at 23:46 BRT for both base and foreign currencies', async () => {
    const baseLedgerTos: Array<Date> = [];
    const baseService = createService('BRL', baseLedgerTos);
    const baseDetail = await baseService.execute({
      userId: USER_ID,
      portfolioId: PORTFOLIO_ID,
      symbol: 'PRE2027'
    });

    assert.equal(
      baseDetail.quote?.timestamp.toISOString(),
      '2026-12-03T00:00:00.000Z'
    );
    assert.equal(baseDetail.fixedIncome?.taxEstimate?.holdingDays, 30);
    assert.equal(baseLedgerTos[0].toISOString(), '2026-12-05T00:00:00.000Z');

    const foreignLedgerTos: Array<Date> = [];
    const foreignService = createService('USD', foreignLedgerTos);
    const foreignDetail = await foreignService.execute({
      userId: USER_ID,
      portfolioId: PORTFOLIO_ID,
      symbol: 'PRE2027'
    });

    assert.equal(
      foreignDetail.quote?.timestamp.toISOString(),
      '2026-12-03T00:00:00.000Z'
    );
    assert.equal(foreignDetail.fixedIncome?.taxEstimate?.holdingDays, 30);
  });
});
