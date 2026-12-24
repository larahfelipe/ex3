import type { Instrument } from './Instrument';
import type { Position } from './Position';

export const PORTFOLIO_COLORS = [
  'orange',
  'sky',
  'emerald',
  'violet',
  'amber',
  'rose',
  'teal',
  'indigo',
  'lime',
  'fuchsia'
] as const;

export type PortfolioColor = (typeof PORTFOLIO_COLORS)[number];

export const PORTFOLIO_DESCRIPTION_MAX_LENGTH = 280;

export type PortfolioSettings = {
  description: string | null;
  color: string | null;
  hideClosedPositions: boolean;
  includeInConsolidated: boolean;
  benchmark: string | null;
};

export type Portfolio = PortfolioSettings & {
  id: string;
  name: string;
  baseCurrency: string;
  isMain: boolean;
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
