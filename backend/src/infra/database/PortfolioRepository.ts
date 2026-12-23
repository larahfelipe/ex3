import type { Prisma } from '@prisma/client';

import {
  sumAssetTargetsByClass,
  type AssetTargetClass
} from '@/domain/AllocationTargets';
import type {
  AllocationTarget,
  AssetAllocationTarget,
  Instrument,
  Portfolio,
  PortfolioSettings
} from '@/domain/models';
import { portfolioNameKey } from '@/domain/PortfolioName';

import { PrismaClient } from './PrismaClient';

const NAME_KEY_COLUMN = { nameKey: true } as const;

const TARGET_COLUMNS = { type: true, share: true, tolerance: true } as const;

const byTypeCode = (a: AllocationTarget, b: AllocationTarget) =>
  a.type < b.type ? -1 : 1;

const allocationTargetsOf = (
  rows: ReadonlyArray<{
    type: AllocationTarget['type'];
    share: Prisma.Decimal;
    tolerance: Prisma.Decimal | null;
  }>
): Array<AllocationTarget> =>
  rows
    .map(({ type, share, tolerance }) => ({
      type,
      share: share.toFixed(),
      ...(tolerance !== null && { tolerance: tolerance.toFixed() })
    }))
    .toSorted(byTypeCode);

const ASSET_TARGET_COLUMNS = {
  instrumentId: true,
  share: true,
  tolerance: true,
  instrument: { select: { symbol: true, name: true, type: true } }
} as const;

const assetAllocationTargetsOf = (
  rows: ReadonlyArray<{
    instrumentId: string;
    share: Prisma.Decimal;
    tolerance: Prisma.Decimal | null;
    instrument: Pick<Instrument, 'symbol' | 'name' | 'type'>;
  }>
): Array<PortfolioRepository.NamedAssetAllocationTarget> =>
  rows
    .map(({ instrumentId, share, tolerance, instrument }) => ({
      instrumentId,
      symbol: instrument.symbol,
      name: instrument.name,
      type: instrument.type,
      share: share.toFixed(),
      ...(tolerance !== null && { tolerance: tolerance.toFixed() })
    }))
    .toSorted((a, b) =>
      a.type === b.type
        ? a.symbol < b.symbol
          ? -1
          : 1
        : a.type < b.type
          ? -1
          : 1
    );

export class PortfolioRepository {
  private static INSTANCE: PortfolioRepository;
  private prismaClient: PrismaClient;

  private constructor() {
    this.prismaClient = PrismaClient.getInstance();
  }

  static getInstance() {
    if (!PortfolioRepository.INSTANCE)
      PortfolioRepository.INSTANCE = new PortfolioRepository();

    return PortfolioRepository.INSTANCE;
  }

  async getAll(params: PortfolioRepository.GetAllParams) {
    const { userId, page, limit } = params;

    const [total, docs] = await Promise.all([
      this.prismaClient.portfolio.count({ where: { userId } }),
      this.prismaClient.portfolio.findMany({
        where: { userId },
        omit: NAME_KEY_COLUMN,
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        take: limit,
        skip: (page - 1) * limit
      })
    ]);

    return {
      docs,
      pagination: { page, total, limit, totalPages: Math.ceil(total / limit) }
    };
  }

  async getAllByUser(userId: string) {
    return this.prismaClient.portfolio.findMany({
      where: { userId },
      omit: NAME_KEY_COLUMN,
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }]
    });
  }

  async getById(params: PortfolioRepository.GetByIdParams) {
    const { id, userId } = params;

    return this.prismaClient.portfolio.findFirst({
      where: { id, userId },
      omit: NAME_KEY_COLUMN
    });
  }

  async add(
    params: PortfolioRepository.AddParams
  ): Promise<PortfolioRepository.AddOutcome> {
    try {
      return {
        outcome: 'created',
        portfolio: await this.prismaClient.portfolio.create({
          data: { ...params, nameKey: portfolioNameKey(params.name) },
          omit: NAME_KEY_COLUMN
        })
      };
    } catch (error) {
      if (PrismaClient.isUniqueConstraintViolation(error))
        return { outcome: 'name-taken' };

      throw error;
    }
  }

  async update(
    params: PortfolioRepository.UpdateParams
  ): Promise<PortfolioRepository.UpdateOutcome> {
    try {
      return await this.updateOwned(params);
    } catch (error) {
      if (PrismaClient.isUniqueConstraintViolation(error))
        return { outcome: 'name-taken' };

      throw error;
    }
  }

  private async updateOwned({
    id,
    userId,
    name,
    baseCurrency,
    ...settings
  }: PortfolioRepository.UpdateParams): Promise<PortfolioRepository.UpdateOutcome> {
    return this.prismaClient.runSerializable(async (transactionClient) => {
      const portfolio = await transactionClient.portfolio.findFirst({
        where: { id, userId }
      });

      if (!portfolio) return { outcome: 'not-found' };

      const changesBaseCurrency =
        baseCurrency !== undefined && baseCurrency !== portfolio.baseCurrency;

      if (
        changesBaseCurrency &&
        (await transactionClient.transaction.count({
          where: { portfolioId: id }
        })) > 0
      )
        return { outcome: 'base-currency-locked' };

      return {
        outcome: 'updated',
        portfolio: await transactionClient.portfolio.update({
          where: { id },
          data: {
            ...settings,
            name,
            nameKey: name === undefined ? undefined : portfolioNameKey(name),
            baseCurrency
          },
          omit: NAME_KEY_COLUMN
        })
      };
    });
  }

  async delete(
    params: PortfolioRepository.DeleteParams
  ): Promise<PortfolioRepository.DeleteOutcome> {
    const { id, userId } = params;

    return this.prismaClient.runSerializable(async (transactionClient) => {
      const portfolio = await transactionClient.portfolio.findFirst({
        where: { id, userId }
      });

      if (!portfolio) return { outcome: 'not-found' };

      const ownedPortfolios = await transactionClient.portfolio.count({
        where: { userId }
      });

      if (ownedPortfolios === 1) return { outcome: 'last-portfolio' };

      await transactionClient.transactionEvent.deleteMany({
        where: { portfolioId: id }
      });
      await transactionClient.transaction.deleteMany({
        where: { portfolioId: id }
      });
      await transactionClient.position.deleteMany({
        where: { portfolioId: id }
      });
      await transactionClient.transactionImport.deleteMany({
        where: { portfolioId: id }
      });
      await transactionClient.allocationTarget.deleteMany({
        where: { portfolioId: id }
      });
      await transactionClient.assetAllocationTarget.deleteMany({
        where: { portfolioId: id }
      });
      await transactionClient.portfolioGoal.deleteMany({
        where: { portfolioId: id }
      });
      await transactionClient.portfolio.delete({ where: { id } });

      return { outcome: 'deleted' };
    });
  }

  async getAllocationTargets({
    portfolioId
  }: PortfolioRepository.GetAllocationTargetsParams) {
    return allocationTargetsOf(
      await this.prismaClient.allocationTarget.findMany({
        where: { portfolioId },
        select: TARGET_COLUMNS
      })
    );
  }

  async replaceAllocationTargets({
    id,
    userId,
    targets
  }: PortfolioRepository.ReplaceAllocationTargetsParams): Promise<PortfolioRepository.ReplaceAllocationTargetsOutcome> {
    return this.prismaClient.runSerializable(async (transactionClient) => {
      const portfolio = await transactionClient.portfolio.findFirst({
        where: { id, userId },
        select: { id: true }
      });

      if (!portfolio) return { outcome: 'not-found' };

      await transactionClient.allocationTarget.deleteMany({
        where: { portfolioId: id }
      });
      await transactionClient.allocationTarget.createMany({
        data: targets.map(({ type, share, tolerance }) => ({
          portfolioId: id,
          type,
          share,
          tolerance: tolerance ?? null
        }))
      });

      return {
        outcome: 'replaced',
        targets: allocationTargetsOf(
          await transactionClient.allocationTarget.findMany({
            where: { portfolioId: id },
            select: TARGET_COLUMNS
          })
        )
      };
    });
  }

  async getAssetAllocationTargets({
    portfolioId
  }: PortfolioRepository.GetAllocationTargetsParams) {
    return assetAllocationTargetsOf(
      await this.prismaClient.assetAllocationTarget.findMany({
        where: { portfolioId },
        select: ASSET_TARGET_COLUMNS
      })
    );
  }

  async replaceAssetAllocationTargets({
    id,
    userId,
    targets
  }: PortfolioRepository.ReplaceAssetAllocationTargetsParams): Promise<PortfolioRepository.ReplaceAssetAllocationTargetsOutcome> {
    return this.prismaClient.runSerializable(async (transactionClient) => {
      const portfolio = await transactionClient.portfolio.findFirst({
        where: { id, userId },
        select: { id: true }
      });

      if (!portfolio) return { outcome: 'not-found' };

      const symbols = targets.map(({ symbol }) => symbol);
      const positions =
        symbols.length === 0
          ? []
          : await transactionClient.position.findMany({
              where: {
                portfolioId: id,
                instrument: { symbol: { in: symbols } }
              },
              select: {
                instrumentId: true,
                instrument: { select: { symbol: true, type: true } }
              }
            });
      const instrumentBySymbol = new Map(
        positions.map(({ instrumentId, instrument: { symbol, type } }) => [
          symbol,
          { instrumentId, type }
        ])
      );

      for (const { symbol } of targets)
        if (!instrumentBySymbol.has(symbol))
          return { outcome: 'asset-not-found', symbol };

      const classesNotWhole = sumAssetTargetsByClass(
        targets.map(({ symbol, share }) => ({
          type: (instrumentBySymbol.get(symbol) as { type: Instrument['type'] })
            .type,
          share
        }))
      ).filter(({ addsUpToWhole }) => !addsUpToWhole);

      if (classesNotWhole.length > 0)
        return { outcome: 'class-not-whole', classes: classesNotWhole };

      await transactionClient.assetAllocationTarget.deleteMany({
        where: { portfolioId: id }
      });
      if (targets.length > 0)
        await transactionClient.assetAllocationTarget.createMany({
          data: targets.map(({ symbol, share, tolerance }) => ({
            portfolioId: id,
            instrumentId: (
              instrumentBySymbol.get(symbol) as { instrumentId: string }
            ).instrumentId,
            share,
            tolerance: tolerance ?? null
          }))
        });

      return {
        outcome: 'replaced',
        targets: assetAllocationTargetsOf(
          await transactionClient.assetAllocationTarget.findMany({
            where: { portfolioId: id },
            select: ASSET_TARGET_COLUMNS
          })
        )
      };
    });
  }
}

namespace PortfolioRepository {
  export type GetAllParams = Pick<Portfolio, 'userId'> &
    Record<'page' | 'limit', number>;
  export type GetByIdParams = Pick<Portfolio, 'id' | 'userId'>;
  export type AddParams = Pick<Portfolio, 'userId' | 'name' | 'baseCurrency'> &
    Partial<PortfolioSettings>;
  export type AddOutcome =
    | { outcome: 'created'; portfolio: Omit<Portfolio, 'positions'> }
    | { outcome: 'name-taken' };
  export type UpdateParams = GetByIdParams &
    Partial<Pick<Portfolio, 'name' | 'baseCurrency'> & PortfolioSettings>;
  export type UpdateOutcome =
    | { outcome: 'updated'; portfolio: Omit<Portfolio, 'positions'> }
    | { outcome: 'not-found' }
    | { outcome: 'base-currency-locked' }
    | { outcome: 'name-taken' };
  export type DeleteParams = GetByIdParams;
  export type GetAllocationTargetsParams = Record<'portfolioId', string>;
  export type ReplaceAllocationTargetsParams = GetByIdParams &
    Record<'targets', ReadonlyArray<AllocationTarget>>;
  export type ReplaceAllocationTargetsOutcome =
    | { outcome: 'replaced'; targets: Array<AllocationTarget> }
    | { outcome: 'not-found' };
  export type ReplaceAssetAllocationTargetsParams = GetByIdParams &
    Record<
      'targets',
      ReadonlyArray<
        Record<'symbol' | 'share', string> &
          Partial<Record<'tolerance', string | null>>
      >
    >;
  export type NamedAssetAllocationTarget = AssetAllocationTarget &
    Pick<Instrument, 'name' | 'type'>;
  export type ReplaceAssetAllocationTargetsOutcome =
    | { outcome: 'replaced'; targets: Array<NamedAssetAllocationTarget> }
    | { outcome: 'not-found' }
    | { outcome: 'asset-not-found'; symbol: string }
    | { outcome: 'class-not-whole'; classes: Array<AssetTargetClass> };
  export type DeleteOutcome =
    | { outcome: 'deleted' }
    | { outcome: 'not-found' }
    | { outcome: 'last-portfolio' };
}
