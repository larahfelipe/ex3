import type {
  ConsolidatedPortfolioSlice,
  ExcludedPortfolio
} from '@/app/api/v1/portfolio';
import type { DecimalString, Maybe } from '@/types';

export type LiabilityBucket = {
  amount: DecimalString;
  count: number;
};

export type NetWorthSnapshot = {
  currency: string;
  netWorth: Maybe<DecimalString>;
  isComplete: boolean;
  assets: {
    total: Maybe<DecimalString>;
    invested: Maybe<DecimalString>;
    profitLoss: Maybe<DecimalString>;
    heldPositionCount: number;
    portfolioCount: number;
    missingQuoteCount: number;
    byPortfolio: Array<ConsolidatedPortfolioSlice>;
    excludedPortfolios: Array<ExcludedPortfolio>;
  };
  liabilities: {
    total: DecimalString;
    count: number;
    unpricedCount: number;
    unpricedCurrencies: Array<string>;
    overdue: LiabilityBucket;
    creditCards: LiabilityBucket;
    byKind: {
      oneTime: LiabilityBucket;
      installments: LiabilityBucket;
      recurring: LiabilityBucket;
    };
  };
};
