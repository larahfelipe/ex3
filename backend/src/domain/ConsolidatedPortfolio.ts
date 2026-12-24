import type { Prisma } from '@prisma/client';

import type { QuoteLookup } from './MarketDataProvider';
import type { Portfolio } from './models';
import {
  allocatePortfolio,
  describeMarketData,
  holdsUnits,
  summarizePortfolio,
  type AllocatedPosition,
  type MarketDataStatus,
  type PortfolioAllocation,
  type PortfolioOverview
} from './PortfolioValuation';
import { truncateToColumnScale, ValuationDecimal } from './PositionValuation';

export type PortfolioHoldingGroup = Pick<
  Portfolio,
  'id' | 'name' | 'baseCurrency' | 'color'
> &
  Record<'positions', ReadonlyArray<AllocatedPosition>>;

export type ConsolidatedPortfolioSlice = Pick<
  Portfolio,
  'id' | 'name' | 'baseCurrency' | 'color'
> & {
  heldPositionCount: number;
  totalValue?: string;
  investedValue?: string;
  profitLoss?: string;
  profitLossPercent?: string;
  allocation?: string;
};

export type PortfolioConcentration = {
  largestPosition?: {
    symbol: string;
    name: string;
    allocation: string;
  };
  topFiveShare?: string;
  hhi?: string;
  positionCount: number;
};

export type ConsolidatedPortfolioSummary = Pick<
  ConsolidatedPortfolioResult,
  'overview' | 'marketData' | 'byPortfolio'
>;

export type ConsolidatedPortfolioResult = {
  overview: PortfolioOverview & Record<'portfolioCount', number>;
  marketData: MarketDataStatus;
  allocation: PortfolioAllocation;
  concentration: PortfolioConcentration;
  byPortfolio: Array<ConsolidatedPortfolioSlice>;
};

const DEFAULT_BASE_CURRENCY = 'BRL';
const TOP_CONCENTRATION_LIMIT = 5;

const sumDecimals = (values: ReadonlyArray<Prisma.Decimal>) =>
  values.reduce((sum, value) => sum.add(value), new ValuationDecimal(0));

export const resolveDefaultBaseCurrency = (
  portfolios: ReadonlyArray<Pick<Portfolio, 'baseCurrency'>>
): string => {
  if (portfolios.length === 0) return DEFAULT_BASE_CURRENCY;

  const grouped = Map.groupBy(portfolios, ({ baseCurrency }) => baseCurrency);
  const [mostFrequent] = [...grouped].toSorted(
    ([currencyA, groupA], [currencyB, groupB]) =>
      groupB.length - groupA.length || (currencyA < currencyB ? -1 : 1)
  );

  return mostFrequent[0];
};

const computeConcentration = (
  byAsset: PortfolioAllocation['byAsset']
): PortfolioConcentration => {
  const positionCount = byAsset.length;

  if (positionCount === 0) return { positionCount: 0 };

  const allocated = byAsset.flatMap(({ symbol, name, allocation }) =>
    allocation === undefined
      ? []
      : [{ symbol, name, allocation, share: new ValuationDecimal(allocation) }]
  );

  if (allocated.length !== positionCount) return { positionCount };

  const ranked = allocated.toSorted(
    (a, b) =>
      b.share.cmp(a.share) ||
      (a.symbol < b.symbol ? -1 : a.symbol > b.symbol ? 1 : 0)
  );
  const largest = ranked[0];
  const topFiveShare = truncateToColumnScale(
    sumDecimals(
      ranked.slice(0, TOP_CONCENTRATION_LIMIT).map(({ share }) => share)
    )
  ).toFixed();
  const hhi = truncateToColumnScale(
    sumDecimals(ranked.map(({ share }) => share.mul(share)))
  ).toFixed();

  return {
    largestPosition: {
      symbol: largest.symbol,
      name: largest.name,
      allocation: largest.allocation
    },
    topFiveShare,
    hhi,
    positionCount
  };
};

const mergeByAsset = (
  byAsset: PortfolioAllocation['byAsset']
): PortfolioAllocation['byAsset'] => {
  const groups = Map.groupBy(byAsset, ({ symbol }) => symbol);

  return [...groups]
    .toSorted(([a], [b]) => (a < b ? -1 : 1))
    .map(([symbol, members]) => {
      const marketValues = members.flatMap(({ marketValue }) =>
        marketValue === undefined ? [] : [new ValuationDecimal(marketValue)]
      );
      const allocations = members.flatMap(({ allocation }) =>
        allocation === undefined ? [] : [new ValuationDecimal(allocation)]
      );

      return {
        symbol,
        name: members[0].name,
        type: members[0].type,
        ...(marketValues.length === members.length && {
          marketValue: truncateToColumnScale(
            sumDecimals(marketValues)
          ).toFixed()
        }),
        ...(allocations.length === members.length && {
          allocation: truncateToColumnScale(sumDecimals(allocations)).toFixed()
        })
      };
    });
};

export const consolidatePortfoliosSummary = (params: {
  currency: string;
  portfolios: ReadonlyArray<PortfolioHoldingGroup>;
  quotes: ReadonlyMap<string, QuoteLookup>;
  exchangeRates: ReadonlyMap<string, QuoteLookup>;
  now: Date;
}): ConsolidatedPortfolioSummary => {
  const { currency, portfolios, quotes, exchangeRates, now } = params;
  const allPositions = portfolios.flatMap(({ positions }) => positions);
  const holdings = {
    baseCurrency: currency,
    positions: allPositions,
    quotes,
    exchangeRates
  };

  const overview = summarizePortfolio(holdings);
  const marketData = describeMarketData(holdings, overview.quotedAt, now);
  const totalValue =
    overview.totalValue === undefined
      ? null
      : new ValuationDecimal(overview.totalValue);

  const byPortfolio: Array<ConsolidatedPortfolioSlice> = portfolios.map(
    ({ id, name, baseCurrency, color, positions }) => {
      const slice = summarizePortfolio({
        baseCurrency: currency,
        positions,
        quotes,
        exchangeRates
      });
      const sliceAllocation =
        slice.totalValue !== undefined &&
        totalValue !== null &&
        !totalValue.isZero()
          ? truncateToColumnScale(
              new ValuationDecimal(slice.totalValue).div(totalValue)
            ).toFixed()
          : undefined;

      return {
        id,
        name,
        baseCurrency,
        color,
        heldPositionCount: positions.filter(holdsUnits).length,
        ...(slice.totalValue !== undefined && { totalValue: slice.totalValue }),
        ...(slice.investedValue !== undefined && {
          investedValue: slice.investedValue
        }),
        ...(slice.profitLoss !== undefined && { profitLoss: slice.profitLoss }),
        ...(slice.profitLossPercent !== undefined && {
          profitLossPercent: slice.profitLossPercent
        }),
        ...(sliceAllocation !== undefined && { allocation: sliceAllocation })
      };
    }
  );

  return {
    overview: {
      ...overview,
      portfolioCount: portfolios.length
    },
    marketData,
    byPortfolio
  };
};

export const consolidatePortfolios = (params: {
  currency: string;
  portfolios: ReadonlyArray<PortfolioHoldingGroup>;
  quotes: ReadonlyMap<string, QuoteLookup>;
  exchangeRates: ReadonlyMap<string, QuoteLookup>;
  now: Date;
}): ConsolidatedPortfolioResult => {
  const summary = consolidatePortfoliosSummary(params);
  const allPositions = params.portfolios.flatMap(({ positions }) => positions);
  const rawAllocation = allocatePortfolio({
    baseCurrency: params.currency,
    positions: allPositions,
    quotes: params.quotes,
    exchangeRates: params.exchangeRates
  });
  const allocation: PortfolioAllocation = {
    ...rawAllocation,
    byAsset: mergeByAsset(rawAllocation.byAsset)
  };
  const concentration = computeConcentration(allocation.byAsset);

  return {
    ...summary,
    allocation,
    concentration
  };
};
