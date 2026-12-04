import { brazilianToday } from '@/domain/BrazilianCalendar';
import {
  addDays,
  addMonths,
  parseCalendarDay,
  startOfMonth
} from '@/domain/CalendarDay';
import {
  fixedIncomeQuoteWithStatusOf,
  requiredEconomicIndexOf,
  type FixedIncomeCurveResult,
  type FixedIncomeSeriesInput
} from '@/domain/FixedIncomeCurve';
import type {
  MarketDataProvider,
  QuoteLookup
} from '@/domain/MarketDataProvider';
import type {
  EconomicIndex,
  FixedIncomeCurveStatus,
  Portfolio
} from '@/domain/models';
import {
  foreignCurrenciesOf,
  holdsUnits,
  type PortfolioHoldings
} from '@/domain/PortfolioValuation';
import { startOfDayInUtc } from '@/domain/PriceHistory';
import type { AssetRepository, PortfolioRepository } from '@/infra/database';
import type { GetEconomicSeriesService } from '@/services/market-data';

import { requireOwnedPortfolio, type PortfolioScope } from '../PortfolioAccess';

export type PricedPosition = Awaited<
  ReturnType<AssetRepository['getPricedPositions']>
>[number];

export type PricedHoldings = {
  baseCurrency: Portfolio['baseCurrency'];
  positions: Array<PricedPosition>;
};

export type QuoteHoldingsOptions = {
  economicSeriesService: GetEconomicSeriesService;
  now: Date;
  valuedPositions?: ReadonlyArray<PricedPosition>;
};

export type QuotedHoldings = PricedHoldings &
  Pick<PortfolioHoldings, 'quotes' | 'exchangeRates'> & {
    fixedIncomeCurveStatuses?: ReadonlyMap<string, FixedIncomeCurveStatus>;
  };

export const readPortfolioHoldings = async (
  assetRepository: AssetRepository,
  portfolioRepository: PortfolioRepository,
  { userId, portfolioId }: PortfolioScope
): Promise<PricedHoldings> => {
  const portfolio = await requireOwnedPortfolio(portfolioRepository, {
    userId,
    portfolioId
  });

  return {
    baseCurrency: portfolio.baseCurrency,
    positions: await assetRepository.getPricedPositions({
      portfolioId: portfolio.id
    })
  };
};

const economicSeriesFor = async (
  positions: ReadonlyArray<PricedPosition>,
  asOf: Date,
  getEconomicSeriesService: GetEconomicSeriesService
): Promise<FixedIncomeSeriesInput> => {
  const earliestBySeries = new Map<EconomicIndex, Date>();

  for (const position of positions) {
    const spec = position.fixedIncomeSpec;

    if (!spec) continue;

    const index = requiredEconomicIndexOf(spec.indexer);

    if (index === null) continue;

    const issue = parseCalendarDay(spec.issueDate);

    if (issue === null) continue;

    const existing = earliestBySeries.get(index);

    if (existing === undefined || issue.getTime() < existing.getTime())
      earliestBySeries.set(index, issue);
  }

  if (earliestBySeries.size === 0) return {};

  const to = addDays(startOfDayInUtc(asOf), 1);
  const entries = await Promise.all(
    [...earliestBySeries].map(async ([series, from]) => {
      const fetchFrom =
        series === 'IPCA' ? addMonths(startOfMonth(from), -3) : from;
      const points = await getEconomicSeriesService.execute({
        series,
        from: fetchFrom,
        to
      });

      return [series, points] as const;
    })
  );

  return Object.fromEntries(entries);
};

export const quoteFixedIncomePositions = async (
  positions: ReadonlyArray<PricedPosition>,
  asOf: Date,
  getEconomicSeriesService: GetEconomicSeriesService
): Promise<{
  quotes: Map<string, QuoteLookup>;
  statuses: Map<string, FixedIncomeCurveStatus>;
}> => {
  const fixedPositions = positions.filter(
    ({ fixedIncomeSpec }) => fixedIncomeSpec !== null
  );

  if (fixedPositions.length === 0)
    return { quotes: new Map(), statuses: new Map() };

  const marketAsOf = brazilianToday(asOf);
  const seriesInput = await economicSeriesFor(
    fixedPositions,
    marketAsOf,
    getEconomicSeriesService
  );
  const quotes = new Map<string, QuoteLookup>();
  const statuses = new Map<string, FixedIncomeCurveStatus>();
  const memoizedCurves = new Map<string, FixedIncomeCurveResult>();

  for (const position of fixedPositions) {
    const spec = position.fixedIncomeSpec;

    if (!spec) continue;

    const currency = position.currency ?? 'BRL';
    const curveKey = `${spec.indexer}:${spec.rate}:${spec.issueDate}:${spec.maturityDate ?? ''}:${currency}`;
    let evaluated = memoizedCurves.get(curveKey);

    if (evaluated === undefined) {
      evaluated = fixedIncomeQuoteWithStatusOf(
        spec,
        currency,
        marketAsOf,
        seriesInput
      );
      memoizedCurves.set(curveKey, evaluated);
    }

    quotes.set(
      position.symbol,
      evaluated.quote === null
        ? { outcome: 'not-found' }
        : { outcome: 'quoted', quote: evaluated.quote }
    );
    statuses.set(position.symbol, evaluated.status);
  }

  return { quotes, statuses };
};

export const quoteHoldings = async (
  marketDataProvider: MarketDataProvider,
  holdings: PricedHoldings,
  options: QuoteHoldingsOptions
): Promise<QuotedHoldings> => {
  const { baseCurrency } = holdings;
  const valuedPositions =
    options.valuedPositions ?? holdings.positions.filter(holdsUnits);
  const marketPositions = valuedPositions.filter(
    ({ fixedIncomeSpec }) => fixedIncomeSpec === null
  );

  const [marketQuotes, fixedResult, exchangeRates] = await Promise.all([
    marketDataProvider.getQuotes(marketPositions),
    quoteFixedIncomePositions(
      valuedPositions,
      options.now,
      options.economicSeriesService
    ),
    marketDataProvider.getExchangeRates(
      foreignCurrenciesOf(valuedPositions, baseCurrency),
      baseCurrency
    )
  ]);

  const quotes = new Map<string, QuoteLookup>(marketQuotes);

  for (const [symbol, lookup] of fixedResult.quotes) quotes.set(symbol, lookup);

  return {
    ...holdings,
    quotes,
    exchangeRates,
    ...(fixedResult.statuses.size > 0 && {
      fixedIncomeCurveStatuses: fixedResult.statuses
    })
  };
};
