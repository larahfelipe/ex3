import { AssetMessages } from '@/config';
import { brazilianToday } from '@/domain/BrazilianCalendar';
import { addDays, parseCalendarDay } from '@/domain/CalendarDay';
import {
  buildFifoOpenLots,
  estimateFixedIncomeTaxByLots,
  type FixedIncomeTaxEstimate
} from '@/domain/FixedIncomeCurve';
import type { MarketDataProvider } from '@/domain/MarketDataProvider';
import {
  describePosition,
  holdsUnits,
  type PositionDetail
} from '@/domain/PortfolioValuation';
import {
  truncateToColumnScale,
  ValuationDecimal
} from '@/domain/PositionValuation';
import { startOfDayInUtc } from '@/domain/PriceHistory';
import { NotFoundError } from '@/errors';
import type {
  AssetRepository,
  InstrumentRepository,
  PortfolioRepository,
  TransactionRepository
} from '@/infra/database';
import type { GetEconomicSeriesService } from '@/services/market-data';

import { quoteHoldings, readPortfolioHoldings } from './QuotedHoldings';

export class GetPortfolioPositionService {
  private static INSTANCE: GetPortfolioPositionService;
  private readonly assetRepository: AssetRepository;
  private readonly portfolioRepository: PortfolioRepository;
  private readonly marketDataProvider: MarketDataProvider;
  private readonly instrumentRepository: InstrumentRepository;
  private readonly transactionRepository: TransactionRepository;
  private readonly getEconomicSeriesService: GetEconomicSeriesService;
  private readonly now: () => Date;

  private constructor(
    assetRepository: AssetRepository,
    portfolioRepository: PortfolioRepository,
    marketDataProvider: MarketDataProvider,
    instrumentRepository: InstrumentRepository,
    transactionRepository: TransactionRepository,
    getEconomicSeriesService: GetEconomicSeriesService,
    now: () => Date
  ) {
    this.assetRepository = assetRepository;
    this.portfolioRepository = portfolioRepository;
    this.marketDataProvider = marketDataProvider;
    this.instrumentRepository = instrumentRepository;
    this.transactionRepository = transactionRepository;
    this.getEconomicSeriesService = getEconomicSeriesService;
    this.now = now;
  }

  static getInstance(
    assetRepository: AssetRepository,
    portfolioRepository: PortfolioRepository,
    marketDataProvider: MarketDataProvider,
    instrumentRepository: InstrumentRepository,
    transactionRepository: TransactionRepository,
    getEconomicSeriesService: GetEconomicSeriesService,
    now: () => Date = () => new Date()
  ) {
    if (!GetPortfolioPositionService.INSTANCE)
      GetPortfolioPositionService.INSTANCE = new GetPortfolioPositionService(
        assetRepository,
        portfolioRepository,
        marketDataProvider,
        instrumentRepository,
        transactionRepository,
        getEconomicSeriesService,
        now
      );

    return GetPortfolioPositionService.INSTANCE;
  }

  static create(
    assetRepository: AssetRepository,
    portfolioRepository: PortfolioRepository,
    marketDataProvider: MarketDataProvider,
    instrumentRepository: InstrumentRepository,
    transactionRepository: TransactionRepository,
    getEconomicSeriesService: GetEconomicSeriesService,
    now: () => Date = () => new Date()
  ) {
    return new GetPortfolioPositionService(
      assetRepository,
      portfolioRepository,
      marketDataProvider,
      instrumentRepository,
      transactionRepository,
      getEconomicSeriesService,
      now
    );
  }

  async execute({
    userId,
    portfolioId,
    symbol
  }: GetPortfolioPositionService.DTO): Promise<GetPortfolioPositionService.Result> {
    const holdings = await readPortfolioHoldings(
      this.assetRepository,
      this.portfolioRepository,
      { userId, portfolioId }
    );
    const position = holdings.positions.find((held) => held.symbol === symbol);

    if (!position) throw new NotFoundError(AssetMessages.NOT_FOUND);

    const now = this.now();
    const marketToday = brazilianToday(now);
    const [quoted, aliases, ledger] = await Promise.all([
      quoteHoldings(this.marketDataProvider, holdings, {
        economicSeriesService: this.getEconomicSeriesService,
        now,
        valuedPositions: holdings.positions.filter(
          (held) => holdsUnits(held) || held === position
        )
      }),
      this.instrumentRepository.getAliasesForInstrument(
        position.instrumentId,
        userId
      ),
      position.fixedIncomeSpec && holdsUnits(position)
        ? this.transactionRepository.getLedgerUpTo({
            portfolioId,
            instrumentId: position.instrumentId,
            to: addDays(startOfDayInUtc(now), 1)
          })
        : Promise.resolve([])
    ]);

    const detail = describePosition(quoted, position);
    const spec = position.fixedIncomeSpec;
    const curveStatus = quoted.fixedIncomeCurveStatuses?.get(position.symbol);
    const fallbackSince = spec
      ? ((spec.applicationDate
          ? parseCalendarDay(spec.applicationDate)
          : null) ?? parseCalendarDay(spec.issueDate))
      : null;

    let taxEstimate: FixedIncomeTaxEstimate | undefined;

    if (
      spec &&
      fallbackSince &&
      detail.marketValue !== undefined &&
      holdsUnits(position)
    ) {
      const lots = buildFifoOpenLots(ledger);

      if (detail.quote && holdings.baseCurrency !== detail.quote.currency) {
        const rateLookup = quoted.exchangeRates.get(detail.quote.currency);

        if (rateLookup?.outcome === 'quoted') {
          const nativeMarketValue = truncateToColumnScale(
            new ValuationDecimal(position.quantity).mul(detail.quote.price)
          ).toFixed();
          const nativeEstimate = estimateFixedIncomeTaxByLots({
            lots,
            marketValue: nativeMarketValue,
            investedValue: position.investedValue,
            isTaxExempt: spec.isTaxExempt,
            fallbackSince,
            asOf: marketToday
          });
          const estimatedTax = truncateToColumnScale(
            new ValuationDecimal(nativeEstimate.estimatedTax).mul(
              rateLookup.quote.price
            )
          );

          taxEstimate = {
            taxRate: nativeEstimate.taxRate,
            estimatedTax: estimatedTax.toFixed(),
            netMarketValue: truncateToColumnScale(
              new ValuationDecimal(detail.marketValue).sub(estimatedTax)
            ).toFixed(),
            holdingDays: nativeEstimate.holdingDays
          };
        }
      } else {
        taxEstimate = estimateFixedIncomeTaxByLots({
          lots,
          marketValue: detail.marketValue,
          investedValue: position.investedValue,
          isTaxExempt: spec.isTaxExempt,
          fallbackSince,
          asOf: marketToday
        });
      }
    }

    return {
      ...detail,
      ...(curveStatus && { fixedIncomeCurveStatus: curveStatus }),
      ...(spec && {
        fixedIncome: {
          indexer: spec.indexer,
          rate: spec.rate,
          issueDate: spec.issueDate,
          applicationDate: spec.applicationDate,
          maturityDate: spec.maturityDate,
          liquidity: spec.liquidity,
          isTaxExempt: spec.isTaxExempt,
          ...(taxEstimate && { taxEstimate }),
          ...(curveStatus && { curveStatus })
        }
      }),
      ...(aliases.length > 0 && {
        aliases: aliases.map(({ oldSymbol, effectiveAt }) => ({
          oldSymbol,
          effectiveAt
        }))
      })
    };
  }
}

namespace GetPortfolioPositionService {
  export type DTO = Record<'userId' | 'portfolioId' | 'symbol', string>;
  export type Result = PositionDetail;
}
