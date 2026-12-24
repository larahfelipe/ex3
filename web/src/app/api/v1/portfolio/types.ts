import type { DecimalString, Maybe, Page, PageParams } from '@/types';

import type { FixedIncomeCurveStatus, FixedIncomeDetails } from '../assets';
import type { Portfolio } from '../portfolios';
import type { TransactionType } from '../transactions';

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

export type PortfolioScopeParams = Record<'portfolioId', Portfolio['id']>;

type WithBaseCurrency = Pick<Portfolio, 'baseCurrency'>;

export type PortfolioOverview = WithBaseCurrency &
  Record<'heldPositionCount', number> &
  Partial<
    Record<
      | 'totalValue'
      | 'investedValue'
      | 'profitLoss'
      | 'profitLossPercent'
      | 'dayChange'
      | 'dayChangePercent',
      DecimalString
    >
  > &
  Partial<Record<'quotedAt', string>>;

export type MarketDataGapReason = 'unavailable' | 'not-found';

type MarketDataGap = Record<'reason', MarketDataGapReason>;

export type MarketDataStatus = Record<'valuedPositionCount', number> &
  Record<'missingQuotes', Array<Record<'symbol', string> & MarketDataGap>> &
  Record<'missingRates', Array<Record<'currency', string> & MarketDataGap>> &
  Record<'isFallback' | 'isStale', boolean>;

export type PortfolioPosition = WithBaseCurrency &
  Record<'symbol' | 'name', string> &
  Record<'quantity', DecimalString> &
  Partial<
    Record<
      | 'averageCost'
      | 'marketPrice'
      | 'marketValue'
      | 'allocation'
      | 'profitLoss'
      | 'profitLossPercent',
      DecimalString
    >
  > &
  Partial<Record<'fixedIncomeCurveStatus', FixedIncomeCurveStatus>>;

type AllocationShare = Pick<PortfolioPosition, 'marketValue' | 'allocation'>;

export type AllocationTarget = Record<'type', InstrumentType> &
  Record<'share', DecimalString> &
  Partial<Record<'tolerance', Maybe<DecimalString>>>;

export type AssetAllocationTarget = Record<'symbol', string> &
  Record<'share', DecimalString> &
  Partial<Record<'tolerance', Maybe<DecimalString>>>;

export type TargetComparison = Record<'type', InstrumentType> &
  Record<'target', DecimalString> &
  AllocationShare &
  Partial<Record<'tolerance' | 'gap' | 'gapValue', DecimalString>> &
  Partial<Record<'isOutsideBand', boolean>>;

/**
 * An asset's target is its share of its class: `classAllocation`, `gap`,
 * `gapValue` and `tolerance` are measured against the class's value, and
 * `allocation` is its share of the whole portfolio.
 */
export type AssetTargetComparison = Record<'symbol' | 'name', string> &
  Record<'type', InstrumentType> &
  Record<'target', DecimalString> &
  AllocationShare &
  Partial<
    Record<
      'tolerance' | 'classAllocation' | 'gap' | 'gapValue' | 'portfolioTarget',
      DecimalString
    >
  > &
  Partial<Record<'isOutsideBand', boolean>>;

export type AssetTargetClass = Record<'type', InstrumentType> &
  Record<'targetSum', DecimalString> &
  Record<'addsUpToWhole', boolean>;

export type PortfolioAllocation = WithBaseCurrency &
  Pick<PortfolioOverview, 'totalValue'> & {
    byAsset: Array<
      Pick<PortfolioPosition, 'symbol' | 'name'> &
        Record<'type', InstrumentType> &
        AllocationShare
    >;
    byType: Array<Record<'type', InstrumentType> & AllocationShare>;
    bySector: Array<Record<'sector', Maybe<string>> & AllocationShare>;
    byCurrency: Array<Record<'currency', Maybe<string>> & AllocationShare>;
    targets?: Array<TargetComparison>;
    assetTargets?: Array<AssetTargetComparison>;
    assetTargetClasses?: Array<AssetTargetClass>;
  };

export type UpdateAllocationTargetsRequestPayload = PortfolioScopeParams &
  Record<'targets', Array<AllocationTarget>>;

export type UpdateAllocationTargetsResponseData = Record<
  'targets',
  Array<AllocationTarget>
> &
  Record<'message', string>;

export type UpdateAssetAllocationTargetsRequestPayload = PortfolioScopeParams &
  Record<'targets', Array<AssetAllocationTarget>>;

export type UpdateAssetAllocationTargetsResponseData = Record<
  'targets',
  Array<AssetAllocationTarget>
> &
  Record<'message', string>;

export type ContributionScope = 'type' | 'asset';

export type GetAllocationContributionRequestParams = PortfolioScopeParams &
  Record<'amount', DecimalString> &
  Partial<Record<'scope', ContributionScope>>;

export type ContributionShare = Record<'type', InstrumentType> &
  Record<'target', DecimalString> &
  Partial<
    Record<
      'marketValue' | 'contribution' | 'marketValueAfter' | 'allocationAfter',
      DecimalString
    >
  >;

export type AssetContributionShare = Record<'symbol' | 'name', string> &
  Record<'type', InstrumentType> &
  Record<'target', DecimalString> &
  Partial<
    Record<
      | 'marketValue'
      | 'contribution'
      | 'marketValueAfter'
      | 'allocationAfter'
      | 'classAllocationAfter',
      DecimalString
    >
  >;

export type GetAllocationContributionResponseData = WithBaseCurrency &
  Record<'amount', DecimalString> &
  Partial<Record<'totalValue' | 'totalValueAfter', DecimalString>> &
  Record<'byType', Array<ContributionShare>> &
  Partial<Record<'byAsset', Array<AssetContributionShare>>>;

export type GetPortfolioOverviewResponseData = PortfolioOverview &
  Record<'marketData', MarketDataStatus>;

export type PositionSortField = keyof Pick<
  PortfolioPosition,
  | 'symbol'
  | 'quantity'
  | 'averageCost'
  | 'marketPrice'
  | 'marketValue'
  | 'allocation'
  | 'profitLoss'
  | 'profitLossPercent'
>;

export type SortOrder = 'asc' | 'desc';

export type PositionStatus = 'open' | 'closed';

export type PositionListingParams = PageParams &
  Partial<{
    sortBy: PositionSortField;
    sortOrder: SortOrder;
    search: string;
    type: InstrumentType;
    status: PositionStatus;
  }>;

export type GetPortfolioPositionsRequestParams = PortfolioScopeParams &
  PositionListingParams;

export type GetPortfolioPositionsResponseData = Page<PortfolioPosition> &
  Record<'statusCounts', Record<PositionStatus, number>>;

export type PositionQuote = Record<'price', DecimalString> &
  Record<'currency' | 'timestamp', string> &
  Partial<
    Record<'previousClose' | 'dayChange' | 'dayChangePercent', DecimalString>
  >;

export type PositionAlias = Record<'oldSymbol' | 'effectiveAt', string>;

export type PositionDetail = PortfolioPosition &
  Record<'type', InstrumentType> &
  Record<'market' | 'currency' | 'sector', Maybe<string>> &
  Partial<Record<'quote', PositionQuote>> &
  Partial<Record<'fixedIncome', FixedIncomeDetails>> &
  Partial<Record<'aliases', Array<PositionAlias>>>;

export type GetPortfolioPositionResponseData = PositionDetail;

export type GetPortfolioAllocationResponseData = PortfolioAllocation;

export type PerformanceRange = '1W' | '1M' | '3M' | '6M' | '1Y' | 'YTD' | 'MAX';

export type PerformancePoint = Record<'date', string> &
  Record<'value' | 'investedValue' | 'netContribution' | 'twr', DecimalString>;

export type PerformanceSummary = Record<
  'valueChange' | 'netContribution' | 'investmentGain' | 'twr',
  DecimalString
> &
  Partial<Record<'valueChangePercent', DecimalString>>;

export type PerformanceDrawdown = Record<'max' | 'current', DecimalString> &
  Partial<Record<'peakOn' | 'troughOn' | 'recoveredOn', string>>;

export type PerformanceSpan = Record<'since', string> & Record<'days', number>;

export type PerformanceAnnualizedReturn = PerformanceSpan &
  Record<'annualized', DecimalString>;

export type PerformanceMoneyWeightedReturn = PerformanceSpan &
  Record<'periodReturn', DecimalString> &
  Partial<Record<'annualized', DecimalString>>;

export type PerformanceVolatility = Record<'annualized', DecimalString> &
  Record<'observations', number>;

export type PerformanceStatistics = Record<'drawdown', PerformanceDrawdown> &
  Partial<Record<'annualizedTwr', PerformanceAnnualizedReturn>> &
  Partial<Record<'moneyWeighted', PerformanceMoneyWeightedReturn>> &
  Partial<Record<'volatility', PerformanceVolatility>>;

export type BenchmarkPoint = Record<'date', string> &
  Record<'close' | 'twr', DecimalString>;

export type PerformanceBenchmark = Record<'symbol' | 'name', string> &
  Record<'currency', Maybe<string>> &
  Record<'series', Array<BenchmarkPoint>>;

export type PortfolioPerformance = WithBaseCurrency &
  Record<'from' | 'to', string> &
  Record<'series', Array<PerformancePoint>> &
  Partial<Record<'summary', PerformanceSummary>> &
  Partial<Record<'benchmark', PerformanceBenchmark>> &
  Partial<Record<'statistics', PerformanceStatistics>> &
  Partial<
    Record<'realReturn' | 'inflationAvailable' | 'inflationEstimated', boolean>
  > &
  Partial<Record<'inflationAvailableThrough', Maybe<string>>>;

export type PerformanceParams = Record<'range', PerformanceRange> &
  Partial<Record<'symbol' | 'benchmark', string>> &
  Partial<Record<'realReturn', 'true' | 'false'>>;

export type GetPortfolioPerformanceRequestParams = PortfolioScopeParams &
  PerformanceParams;

export type GetPortfolioPerformanceResponseData = PortfolioPerformance;

export type PriceChangeRange = Extract<
  PerformanceRange,
  '1M' | '3M' | '6M' | 'YTD' | '1Y'
>;

export type PriceChange = Record<'range', PriceChangeRange> &
  (
    | Partial<Record<'change' | 'openedOn', never>>
    | (Record<'change', DecimalString> & Record<'openedOn', string>)
  );

export type PriceClose = Record<'close', DecimalString> &
  Record<'closedOn', string>;

export type PriceIndicators = Record<'currency' | 'closedOn', string> &
  Record<'close' | 'yearLow' | 'yearHigh', DecimalString> &
  Record<'changes', Array<PriceChange>> &
  Record<'closes', Array<PriceClose>>;

export type ReturnIndicators = Record<'currency' | 'since', string> &
  Record<'realizedProfitLoss' | 'income' | 'trailingIncome', DecimalString> &
  Partial<Record<'yieldOnCost', DecimalString>>;

export type PositionIndicators = Partial<{
  prices: PriceIndicators;
  returns: ReturnIndicators;
}>;

export type GetPositionIndicatorsResponseData = PositionIndicators;

export type IncomeType = Extract<
  TransactionType,
  'DIVIDEND' | 'JCP' | 'INTEREST'
>;

export type IncomeTotals = Record<'total' | 'trailingTotal', DecimalString>;

export type CurrencyIncome = Record<'currency', string> &
  IncomeTotals &
  Record<'byType', Array<Record<'type', IncomeType> & IncomeTotals>>;

export type PortfolioIncome = Record<'trailingFrom', string> &
  Record<'byCurrency', Array<CurrencyIncome>>;

export type GetPortfolioIncomeResponseData = PortfolioIncome;

export type FundamentalRatio =
  | 'priceToEarnings'
  | 'dividendYield'
  | 'returnOnEquity'
  | 'profitMargin'
  | 'debtToEquity'
  | 'revenueGrowth'
  | 'earningsGrowth';

export type FundamentalFigure =
  | (Record<'metric', FundamentalRatio> &
      Partial<Record<'value', DecimalString>>)
  | (Record<'metric', 'freeCashFlow'> &
      (
        | Partial<Record<'value' | 'currency', never>>
        | (Record<'value', DecimalString> & Record<'currency', string>)
      ));

export type ReportedFundamentals = Record<'outcome', 'reported'> &
  Record<'source', string> &
  Record<'figures', Array<FundamentalFigure>>;

export type PositionFundamentals =
  | Record<'outcome', 'not-applicable' | 'not-found' | 'unavailable'>
  | ReportedFundamentals;

export type GetPositionFundamentalsResponseData = PositionFundamentals;

export type PortfolioGoalKind = 'NET_VALUE' | 'MONTHLY_INCOME';

export type PortfolioGoal = {
  id: string;
  portfolioId: string;
  name: string;
  kind: PortfolioGoalKind;
  targetAmount: DecimalString;
  currency: string;
  targetDate: Maybe<string>;
  expectedAnnualReturn: Maybe<DecimalString>;
  currentAmount?: DecimalString;
  remainingAmount?: DecimalString;
  progress?: DecimalString;
  isAchieved?: boolean;
  monthsRemaining?: number;
  requiredMonthlyContribution?: DecimalString;
  createdAt: string;
  updatedAt: string;
};

export type GetPortfolioGoalsResponseData = Record<
  'goals',
  Array<PortfolioGoal>
>;

export type CreatePortfolioGoalRequestPayload = PortfolioScopeParams & {
  name: string;
  kind: PortfolioGoalKind;
  targetAmount: DecimalString;
  currency: string;
  targetDate?: Maybe<string>;
  expectedAnnualReturn?: Maybe<DecimalString>;
};

export type UpdatePortfolioGoalRequestPayload = {
  id: string;
  name?: string;
  kind?: PortfolioGoalKind;
  targetAmount?: DecimalString;
  currency?: string;
  targetDate?: Maybe<string>;
  expectedAnnualReturn?: Maybe<DecimalString>;
};

export type SimulatePortfolioGoalRequestPayload = {
  goalId?: string;
  monthlyContribution: DecimalString;
  expectedAnnualReturn?: DecimalString;
  currentAmount?: DecimalString;
  targetAmount?: DecimalString;
};

export type SimulatePortfolioGoalResponseData = {
  achievable: boolean;
  monthsToGoal: Maybe<number>;
  projectedAmount: DecimalString;
  totalContributed: DecimalString;
  totalGrowth: DecimalString;
  expectedAnnualReturn: DecimalString;
};

export type PortfolioGoalResponseData = {
  goal: PortfolioGoal;
  message: string;
};

export type ExcludedPortfolio = Pick<Portfolio, 'id' | 'name'>;

export type ConsolidatedPortfolioSlice = Pick<
  Portfolio,
  'id' | 'name' | 'baseCurrency' | 'color'
> & {
  heldPositionCount: number;
  totalValue?: DecimalString;
  investedValue?: DecimalString;
  profitLoss?: DecimalString;
  profitLossPercent?: DecimalString;
  allocation?: DecimalString;
};

export type PortfolioConcentration = {
  largestPosition?: {
    symbol: string;
    name: string;
    allocation: DecimalString;
  };
  topFiveShare?: DecimalString;
  hhi?: DecimalString;
  positionCount: number;
};

export type GetConsolidatedPortfolioResponseData = {
  overview: PortfolioOverview & Record<'portfolioCount', number>;
  marketData: MarketDataStatus;
  allocation: PortfolioAllocation;
  concentration: PortfolioConcentration;
  byPortfolio: Array<ConsolidatedPortfolioSlice>;
  excludedPortfolios: Array<ExcludedPortfolio>;
  income: PortfolioIncome;
};
