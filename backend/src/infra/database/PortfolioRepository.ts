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

import { violatedConstraintOf } from './DatabaseErrors';
import { PrismaClient } from './PrismaClient';

const INTERNAL_COLUMNS = { nameKey: true, displayOrder: true } as const;

const NAME_KEY_INDEX = 'portfolios_userId_nameKey_key';

const LISTING_ORDER = [
  { isMain: 'desc' },
  { displayOrder: 'asc' },
  { createdAt: 'asc' },
  { id: 'asc' }
] as const satisfies Array<Prisma.PortfolioOrderByWithRelationInput>;

const isNameTaken = (error: unknown) =>
  PrismaClient.isUniqueConstraintViolation(error) &&
  violatedConstraintOf(error) === NAME_KEY_INDEX;

const releaseMain = (
  transactionClient: Prisma.TransactionClient,
  userId: string
) =>
  transactionClient.portfolio.updateMany({
    where: { userId, isMain: true },
    data: { isMain: false }
  });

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
        omit: INTERNAL_COLUMNS,
        orderBy: LISTING_ORDER,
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
      omit: INTERNAL_COLUMNS,
      orderBy: LISTING_ORDER
    });
  }

  async getById(params: PortfolioRepository.GetByIdParams) {
    const { id, userId } = params;

    return this.prismaClient.portfolio.findFirst({
      where: { id, userId },
      omit: INTERNAL_COLUMNS
    });
  }

  async add(
    params: PortfolioRepository.AddParams
  ): Promise<PortfolioRepository.AddOutcome> {
    try {
      return await this.addOwned(params);
    } catch (error) {
      if (isNameTaken(error)) return { outcome: 'name-taken' };

      throw error;
    }
  }

  private async addOwned({
    isMain: takesMain = false,
    ...attributes
  }: PortfolioRepository.AddParams): Promise<PortfolioRepository.AddOutcome> {
    const { userId } = attributes;

    return this.prismaClient.runSerializable(async (transactionClient) => {
      const hasMain =
        (await transactionClient.portfolio.count({
          where: { userId, isMain: true }
        })) > 0;
      const {
        _max: { displayOrder: lastPlace }
      } = await transactionClient.portfolio.aggregate({
        where: { userId },
        _max: { displayOrder: true }
      });

      if (takesMain && hasMain) await releaseMain(transactionClient, userId);

      return {
        outcome: 'created',
        portfolio: await transactionClient.portfolio.create({
          data: {
            ...attributes,
            isMain: takesMain || !hasMain,
            displayOrder: lastPlace === null ? 0 : lastPlace + 1,
            nameKey: portfolioNameKey(attributes.name)
          },
          omit: INTERNAL_COLUMNS
        })
      };
    });
  }

  async update(
    params: PortfolioRepository.UpdateParams
  ): Promise<PortfolioRepository.UpdateOutcome> {
    try {
      return await this.updateOwned(params);
    } catch (error) {
      if (isNameTaken(error)) return { outcome: 'name-taken' };

      throw error;
    }
  }

  private async updateOwned({
    id,
    userId,
    name,
    baseCurrency,
    isMain,
    ...settings
  }: PortfolioRepository.UpdateParams): Promise<PortfolioRepository.UpdateOutcome> {
    return this.prismaClient.runSerializable(async (transactionClient) => {
      const portfolio = await transactionClient.portfolio.findFirst({
        where: { id, userId }
      });

      if (!portfolio) return { outcome: 'not-found' };

      const takesMain = isMain === true && !portfolio.isMain;

      const changesBaseCurrency =
        baseCurrency !== undefined && baseCurrency !== portfolio.baseCurrency;

      if (
        changesBaseCurrency &&
        (await transactionClient.transaction.count({
          where: { portfolioId: id }
        })) > 0
      )
        return { outcome: 'base-currency-locked' };

      if (takesMain) await releaseMain(transactionClient, userId);

      return {
        outcome: 'updated',
        portfolio: await transactionClient.portfolio.update({
          where: { id },
          data: {
            ...settings,
            ...(takesMain && { isMain: true }),
            name,
            nameKey: name === undefined ? undefined : portfolioNameKey(name),
            baseCurrency
          },
          omit: INTERNAL_COLUMNS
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

      if (!portfolio.isMain) return { outcome: 'deleted', newMain: null };

      const successor = await transactionClient.portfolio.findFirstOrThrow({
        where: { userId },
        orderBy: LISTING_ORDER,
        select: { id: true }
      });

      return {
        outcome: 'deleted',
        newMain: await transactionClient.portfolio.update({
          where: { id: successor.id },
          data: { isMain: true },
          select: { id: true, name: true }
        })
      };
    });
  }

  async reorder({
    userId,
    portfolioIds
  }: PortfolioRepository.ReorderParams): Promise<PortfolioRepository.ReorderOutcome> {
    return this.prismaClient.runSerializable(async (transactionClient) => {
      const owned = await transactionClient.portfolio.findMany({
        where: { userId },
        select: { id: true, displayOrder: true }
      });
      const placeOf = new Map(portfolioIds.map((id, place) => [id, place]));

      if (
        owned.length !== portfolioIds.length ||
        owned.some(({ id }) => !placeOf.has(id))
      )
        return { outcome: 'mismatch' };

      for (const { id, displayOrder } of owned) {
        const place = placeOf.get(id);

        if (place !== displayOrder)
          await transactionClient.portfolio.update({
            where: { id },
            data: { displayOrder: place }
          });
      }

      return { outcome: 'reordered' };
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
    Partial<PortfolioSettings & Pick<Portfolio, 'isMain'>>;
  export type AddOutcome =
    | { outcome: 'created'; portfolio: Omit<Portfolio, 'positions'> }
    | { outcome: 'name-taken' };
  export type UpdateParams = GetByIdParams &
    Partial<
      Pick<Portfolio, 'name' | 'baseCurrency'> &
        PortfolioSettings &
        Record<'isMain', true>
    >;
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
    | {
        outcome: 'deleted';
        newMain: Pick<Portfolio, 'id' | 'name'> | null;
      }
    | { outcome: 'not-found' }
    | { outcome: 'last-portfolio' };
  export type ReorderParams = Pick<Portfolio, 'userId'> &
    Record<'portfolioIds', ReadonlyArray<string>>;
  export type ReorderOutcome =
    { outcome: 'reordered' } | { outcome: 'mismatch' };
}
