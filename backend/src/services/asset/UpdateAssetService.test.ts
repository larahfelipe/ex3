import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { FixedIncomeSpec, Instrument } from '@/domain/models';
import { DomainError } from '@/errors';
import type {
  AssetRepository,
  InstrumentRepository,
  PortfolioRepository
} from '@/infra/database';

import { UpdateAssetService } from './UpdateAssetService';

const PORTFOLIO_ID = '11111111-1111-4111-8111-111111111111';
const USER_ID = '22222222-2222-4222-8222-222222222222';
const BOND_ID = '33333333-3333-4333-8333-333333333333';
const STOCK_ID = '44444444-4444-4444-8444-444444444444';

const BOND_SPEC: FixedIncomeSpec = {
  instrumentId: BOND_ID,
  indexer: 'CDI_PERCENT',
  rate: '110',
  issueDate: '2026-01-02',
  applicationDate: null,
  maturityDate: '2028-01-02',
  liquidity: 'D+0',
  isTaxExempt: false
};

const STOCK_INSTRUMENT: Instrument = {
  id: STOCK_ID,
  symbol: 'PETR4',
  name: 'Petrobras',
  type: 'STOCK',
  market: 'B3',
  currency: 'BRL',
  sector: null,
  country: 'BR',
  ownerId: null,
  fixedIncomeSpec: null,
  createdAt: new Date('2025-01-01T00:00:00.000Z'),
  updatedAt: new Date('2025-01-01T00:00:00.000Z')
};

const BOND_INSTRUMENT: Instrument = {
  id: BOND_ID,
  symbol: 'CDB01',
  name: 'CDB 110% CDI',
  type: 'BOND',
  market: null,
  currency: 'BRL',
  sector: null,
  country: 'BR',
  ownerId: USER_ID,
  fixedIncomeSpec: BOND_SPEC,
  createdAt: new Date('2026-01-02T00:00:00.000Z'),
  updatedAt: new Date('2026-01-02T00:00:00.000Z')
};

const makePortfolioRepository = () =>
  ({
    getById: async () => ({
      id: PORTFOLIO_ID,
      name: 'Main',
      baseCurrency: 'BRL',
      userId: USER_ID,
      positions: [],
      createdAt: new Date('2025-01-01T00:00:00.000Z'),
      updatedAt: new Date('2025-01-01T00:00:00.000Z')
    })
  }) as unknown as PortfolioRepository;

describe('UpdateAssetService', () => {
  it('refuses ticker migration when the source asset is fixed income', async () => {
    let updateCalled = false;
    const service = UpdateAssetService.create(
      {
        getBySymbol: async () => ({
          id: 'pos-1',
          instrumentId: BOND_ID,
          portfolioId: PORTFOLIO_ID,
          symbol: 'CDB01',
          quantity: '100',
          averageCost: '1',
          investedValue: '100'
        }),
        getFixedIncomeInstrument: async () => ({
          id: BOND_ID,
          ownerId: USER_ID,
          fixedIncomeSpec: BOND_SPEC
        }),
        update: async () => {
          updateCalled = true;

          return true;
        }
      } as unknown as AssetRepository,
      {
        getVisibleBySymbol: async () => STOCK_INSTRUMENT
      } as unknown as InstrumentRepository,
      makePortfolioRepository()
    );

    await assert.rejects(
      service.execute({
        userId: USER_ID,
        portfolioId: PORTFOLIO_ID,
        oldSymbol: 'CDB01',
        newSymbol: 'PETR4'
      }),
      new DomainError(
        'Fixed-income assets cannot migrate tickers; update fixed-income terms instead'
      )
    );
    assert.equal(updateCalled, false);
  });

  it('refuses ticker migration when the target instrument is fixed income', async () => {
    let updateCalled = false;
    const service = UpdateAssetService.create(
      {
        getBySymbol: async () => ({
          id: 'pos-2',
          instrumentId: STOCK_ID,
          portfolioId: PORTFOLIO_ID,
          symbol: 'PETR4',
          quantity: '10',
          averageCost: '30',
          investedValue: '300'
        }),
        getFixedIncomeInstrument: async () => ({
          id: STOCK_ID,
          ownerId: null,
          fixedIncomeSpec: null
        }),
        update: async () => {
          updateCalled = true;

          return true;
        }
      } as unknown as AssetRepository,
      {
        getVisibleBySymbol: async () => BOND_INSTRUMENT
      } as unknown as InstrumentRepository,
      makePortfolioRepository()
    );

    await assert.rejects(
      service.execute({
        userId: USER_ID,
        portfolioId: PORTFOLIO_ID,
        oldSymbol: 'PETR4',
        newSymbol: 'CDB01'
      }),
      new DomainError(
        'Fixed-income assets cannot migrate tickers; update fixed-income terms instead'
      )
    );
    assert.equal(updateCalled, false);
  });
});
