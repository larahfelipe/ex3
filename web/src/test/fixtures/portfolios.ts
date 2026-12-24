import type { Portfolio, PortfolioSettings } from '@/app/api/v1/portfolios';

export const PORTFOLIO_DEFAULTS: PortfolioSettings & Pick<Portfolio, 'isMain'> =
  {
    description: null,
    color: null,
    hideClosedPositions: false,
    includeInConsolidated: true,
    benchmark: null,
    isMain: false
  };
