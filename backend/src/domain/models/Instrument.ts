import type { FixedIncomeSpec } from './EconomicSeries';

export type InstrumentType =
  | 'STOCK'
  | 'ETF'
  | 'FUND'
  | 'REIT'
  | 'CRYPTO'
  | 'BOND'
  | 'TREASURY'
  | 'CASH'
  | 'OTHER';

export type InstrumentAlias = {
  id: string;
  oldSymbol: string;
  instrumentId: string;
  effectiveAt: Date;
};

export type Instrument = {
  id: string;
  symbol: string;
  name: string;
  type: InstrumentType;
  market: string | null;
  currency: string | null;
  sector: string | null;
  country: string | null;
  ownerId: string | null;
  fixedIncomeSpec?: FixedIncomeSpec | null;
  createdAt: Date;
  updatedAt: Date;
};

export type InstrumentRegistration = Pick<
  Instrument,
  'symbol' | 'name' | 'type'
> &
  Record<'market' | 'currency', string> &
  Partial<Record<'sector' | 'country', string>>;
