import { AssetMessages } from '@/config';
import { brazilianToday } from '@/domain/BrazilianCalendar';
import type { Portfolio } from '@/domain/models';
import {
  describePositionIndicators,
  indicatorClosesRangeOf,
  type PositionIndicators
} from '@/domain/PositionIndicators';
import { NotFoundError } from '@/errors';
import type {
  AssetRepository,
  PortfolioRepository,
  TransactionRepository
} from '@/infra/database';
import type { GetPriceHistoryService } from '@/services/market-data';

import { requireOwnedPortfolio } from '../PortfolioAccess';

export class GetPositionIndicatorsService {
  private static INSTANCE: GetPositionIndicatorsService;
  private readonly assetRepository: AssetRepository;
  private readonly portfolioRepository: PortfolioRepository;
  private readonly transactionRepository: TransactionRepository;
  private readonly getPriceHistoryService: GetPriceHistoryService;
  private readonly now: () => Date;

  private constructor(
    assetRepository: AssetRepository,
    portfolioRepository: PortfolioRepository,
    transactionRepository: TransactionRepository,
    getPriceHistoryService: GetPriceHistoryService,
    now: () => Date
  ) {
    this.assetRepository = assetRepository;
    this.portfolioRepository = portfolioRepository;
    this.transactionRepository = transactionRepository;
    this.getPriceHistoryService = getPriceHistoryService;
    this.now = now;
  }

  static getInstance(
    assetRepository: AssetRepository,
    portfolioRepository: PortfolioRepository,
    transactionRepository: TransactionRepository,
    getPriceHistoryService: GetPriceHistoryService,
    now: () => Date = () => new Date()
  ) {
    if (!GetPositionIndicatorsService.INSTANCE)
      GetPositionIndicatorsService.INSTANCE = new GetPositionIndicatorsService(
        assetRepository,
        portfolioRepository,
        transactionRepository,
        getPriceHistoryService,
        now
      );

    return GetPositionIndicatorsService.INSTANCE;
  }

  static create(
    assetRepository: AssetRepository,
    portfolioRepository: PortfolioRepository,
    transactionRepository: TransactionRepository,
    getPriceHistoryService: GetPriceHistoryService,
    now: () => Date = () => new Date()
  ) {
    return new GetPositionIndicatorsService(
      assetRepository,
      portfolioRepository,
      transactionRepository,
      getPriceHistoryService,
      now
    );
  }

  async execute({
    userId,
    portfolioId,
    symbol
  }: GetPositionIndicatorsService.DTO): Promise<GetPositionIndicatorsService.Result> {
    await requireOwnedPortfolio(this.portfolioRepository, {
      userId,
      portfolioId
    });

    const position = await this.assetRepository.getPositionWithSpec({
      symbol,
      portfolioId
    });

    if (!position) throw new NotFoundError(AssetMessages.NOT_FOUND);

    const now = this.now();
    const { instrumentId, investedValue, instrument } = position;
    const indicatorNow =
      instrument.fixedIncomeSpec !== null ? brazilianToday(now) : now;

    const [ledger, closes] = await Promise.all([
      this.transactionRepository.getLedgerUpTo({
        portfolioId,
        instrumentId,
        to: now
      }),
      this.getPriceHistoryService.execute({
        instrumentId,
        instrument,
        ...indicatorClosesRangeOf(indicatorNow)
      })
    ]);

    return describePositionIndicators({
      now: indicatorNow,
      closes,
      ledger,
      investedValue
    });
  }
}

namespace GetPositionIndicatorsService {
  export type DTO = Record<'userId' | 'symbol', string> &
    Record<'portfolioId', Portfolio['id']>;
  export type Result = PositionIndicators;
}
