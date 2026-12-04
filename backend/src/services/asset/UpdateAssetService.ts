import { AssetMessages, InstrumentMessages } from '@/config';
import type { FixedIncomeIndex, InstrumentType } from '@/domain/models';
import {
  ConflictError,
  DomainError,
  NotFoundError,
  ValidationError
} from '@/errors';
import type {
  AssetRepository,
  InstrumentRepository,
  PortfolioRepository
} from '@/infra/database';

import { requireOwnedPortfolio } from '../PortfolioAccess';

export class UpdateAssetService {
  private static INSTANCE: UpdateAssetService;
  private readonly assetRepository: AssetRepository;
  private readonly instrumentRepository: InstrumentRepository;
  private readonly portfolioRepository: PortfolioRepository;

  private constructor(
    assetRepository: AssetRepository,
    instrumentRepository: InstrumentRepository,
    portfolioRepository: PortfolioRepository
  ) {
    this.assetRepository = assetRepository;
    this.instrumentRepository = instrumentRepository;
    this.portfolioRepository = portfolioRepository;
  }

  static getInstance(
    assetRepository: AssetRepository,
    instrumentRepository: InstrumentRepository,
    portfolioRepository: PortfolioRepository
  ) {
    if (!UpdateAssetService.INSTANCE)
      UpdateAssetService.INSTANCE = new UpdateAssetService(
        assetRepository,
        instrumentRepository,
        portfolioRepository
      );

    return UpdateAssetService.INSTANCE;
  }

  static create(
    assetRepository: AssetRepository,
    instrumentRepository: InstrumentRepository,
    portfolioRepository: PortfolioRepository
  ) {
    return new UpdateAssetService(
      assetRepository,
      instrumentRepository,
      portfolioRepository
    );
  }

  async execute({
    userId,
    portfolioId,
    oldSymbol,
    newSymbol,
    fixedIncome
  }: UpdateAssetService.DTO): Promise<UpdateAssetService.Result> {
    const portfolio = await requireOwnedPortfolio(this.portfolioRepository, {
      userId,
      portfolioId
    });

    const assetExists = await this.assetRepository.getBySymbol({
      symbol: oldSymbol,
      portfolioId: portfolio.id
    });

    if (!assetExists) throw new NotFoundError(AssetMessages.NOT_FOUND);

    if (fixedIncome !== undefined)
      return this.updateFixedIncome(
        assetExists.instrumentId,
        userId,
        fixedIncome
      );

    if (newSymbol === undefined)
      throw new ValidationError(
        'Provide a new symbol or fixed-income fields to update'
      );

    const [sourceInstrument, instrumentExists] = await Promise.all([
      this.assetRepository.getFixedIncomeInstrument(assetExists.instrumentId),
      this.instrumentRepository.getVisibleBySymbol({
        symbol: newSymbol,
        userId
      })
    ]);

    if (sourceInstrument?.fixedIncomeSpec)
      throw new DomainError(
        'Fixed-income assets cannot migrate tickers; update fixed-income terms instead'
      );

    if (!instrumentExists)
      throw new NotFoundError(InstrumentMessages.NOT_FOUND);

    if (instrumentExists.fixedIncomeSpec)
      throw new DomainError(
        'Fixed-income assets cannot migrate tickers; update fixed-income terms instead'
      );

    const isMoved =
      instrumentExists.id !== assetExists.instrumentId &&
      (await this.assetRepository.update({
        oldInstrumentId: assetExists.instrumentId,
        newInstrumentId: instrumentExists.id,
        portfolioId: portfolio.id,
        oldSymbol,
        userId
      }));

    if (!isMoved) throw new ConflictError(AssetMessages.ALREADY_EXISTS);

    return {
      message: AssetMessages.UPDATED
    };
  }

  private async updateFixedIncome(
    instrumentId: string,
    userId: string,
    { name, type, ...specUpdate }: UpdateAssetService.FixedIncomeUpdate
  ): Promise<UpdateAssetService.Result> {
    const instrument =
      await this.assetRepository.getFixedIncomeInstrument(instrumentId);

    if (
      !instrument ||
      instrument.ownerId !== userId ||
      instrument.fixedIncomeSpec === null
    )
      throw new DomainError(
        'Only owned fixed-income assets can update fixed-income terms'
      );

    const existing = instrument.fixedIncomeSpec;
    const effectiveIssueDate = specUpdate.issueDate ?? existing.issueDate;
    const effectiveApplicationDate =
      specUpdate.applicationDate !== undefined
        ? specUpdate.applicationDate
        : existing.applicationDate;
    const effectiveMaturityDate =
      specUpdate.maturityDate !== undefined
        ? specUpdate.maturityDate
        : existing.maturityDate;

    if (
      effectiveMaturityDate !== null &&
      effectiveMaturityDate <= effectiveIssueDate
    )
      throw new ValidationError('Maturity date must be after issue date', [
        {
          path: 'fixedIncome.maturityDate',
          message: 'Maturity date must be after issue date'
        }
      ]);

    if (
      effectiveApplicationDate !== null &&
      effectiveApplicationDate < effectiveIssueDate
    )
      throw new ValidationError(
        'Application date must not be before issue date',
        [
          {
            path: 'fixedIncome.applicationDate',
            message: 'Application date must not be before issue date'
          }
        ]
      );

    if (
      effectiveApplicationDate !== null &&
      effectiveMaturityDate !== null &&
      effectiveApplicationDate >= effectiveMaturityDate
    )
      throw new ValidationError(
        'Application date must be before maturity date',
        [
          {
            path: 'fixedIncome.applicationDate',
            message: 'Application date must be before maturity date'
          }
        ]
      );

    await this.assetRepository.updateFixedIncome({
      instrumentId,
      ...(name !== undefined && { name }),
      ...(type !== undefined && { type }),
      fixedIncome: specUpdate
    });

    return {
      message: AssetMessages.UPDATED
    };
  }
}

namespace UpdateAssetService {
  export type FixedIncomeUpdate = {
    name?: string;
    type?: Extract<InstrumentType, 'BOND' | 'TREASURY' | 'CASH'>;
    indexer?: FixedIncomeIndex;
    rate?: string;
    issueDate?: string;
    applicationDate?: string | null;
    maturityDate?: string | null;
    liquidity?: string | null;
    isTaxExempt?: boolean;
  };
  export type DTO = {
    oldSymbol: string;
    newSymbol?: string;
    fixedIncome?: FixedIncomeUpdate;
    portfolioId: string;
    userId: string;
  };
  export type Result = {
    message: string;
  };
}
