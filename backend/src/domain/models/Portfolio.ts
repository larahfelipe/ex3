import type { Instrument } from './Instrument';
import type { Position } from './Position';

export type Portfolio = {
  id: string;
  name: string;
  baseCurrency: string;
  positions: Array<Position>;
  userId: string;
  createdAt: Date;
  updatedAt: Date;
};

export type AllocationTarget = Pick<Instrument, 'type'> &
  Record<'share', string> &
  Partial<Record<'tolerance', string | null>>;

export type AssetAllocationTarget = Pick<Instrument, 'symbol'> &
  Record<'instrumentId' | 'share', string> &
  Partial<Record<'tolerance', string | null>>;

export type PortfolioGoalKind = 'NET_VALUE' | 'MONTHLY_INCOME';

export type PortfolioGoal = {
  id: string;
  portfolioId: string;
  name: string;
  kind: PortfolioGoalKind;
  targetAmount: string;
  currency: string;
  targetDate: string | null;
  expectedAnnualReturn: string | null;
  createdAt: Date;
  updatedAt: Date;
};
