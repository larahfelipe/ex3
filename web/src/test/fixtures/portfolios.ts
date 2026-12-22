import type { PortfolioSettings } from '@/app/api/v1/portfolios';

export const DEFAULT_PORTFOLIO_SETTINGS: PortfolioSettings = {
  description: null,
  color: null,
  hideClosedPositions: false,
  includeInConsolidated: true
};
