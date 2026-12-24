import type {
  FixedIncomeSpec as FixedIncomeSpecRow,
  Position as PositionRow
} from '@prisma/client';

import { formatCalendarDay, parseCalendarDay } from '@/domain/CalendarDay';
import type { PricedInstrument } from '@/domain/MarketDataProvider';
import type {
  FixedIncomeIndex,
  FixedIncomeSpec,
  InstrumentRegistration,
  InstrumentType,
  Position
} from '@/domain/models';
import type { AllocatedPosition } from '@/domain/PortfolioValuation';

import { PrismaClient } from './PrismaClient';

const toFixedIncomeSpec = (
  spec: FixedIncomeSpecRow | null | undefined
): FixedIncomeSpec | null =>
  spec
    ? {
        instrumentId: spec.instrumentId,
        indexer: spec.indexer,
        rate: spec.rate.toFixed(),
        issueDate: formatCalendarDay(spec.issueDate),
        applicationDate:
          spec.applicationDate === null
            ? null
            : formatCalendarDay(spec.applicationDate),
        maturityDate:
          spec.maturityDate === null
            ? null
            : formatCalendarDay(spec.maturityDate),
        liquidity: spec.liquidity,
        isTaxExempt: spec.isTaxExempt
      }
    : null;

const requireCalendarDay = (value: string): Date => {
  const parsed = parseCalendarDay(value);

  if (parsed === null) throw new Error(`Invalid calendar day: ${value}`);

  return parsed;
};

const INSTRUMENT_SYMBOL = { instrument: { select: { symbol: true } } } as const;

const toPosition = ({
  instrument,
  quantity,
  averageCost,
  investedValue,
  ...position
}: PositionRow & Record<'instrument', Pick<Position, 'symbol'>>): Position => ({
  ...position,
  quantity: quantity.toFixed(),
  averageCost: averageCost.toFixed(),
  investedValue: investedValue.toFixed(),
  symbol: instrument.symbol
});

export class AssetRepository {
  private static INSTANCE: AssetRepository;
  private prismaClient: PrismaClient;

  private constructor() {
    this.prismaClient = PrismaClient.getInstance();
  }

  static getInstance() {
    if (!AssetRepository.INSTANCE)
      AssetRepository.INSTANCE = new AssetRepository();

    return AssetRepository.INSTANCE;
  }

  async getBySymbol(params: AssetRepository.GetParams) {
    const { symbol, portfolioId } = params;

    const position = await this.prismaClient.position.findFirst({
      where: { portfolioId, instrument: { symbol } },
      include: INSTRUMENT_SYMBOL
    });

    return position && toPosition(position);
  }

  async getPositionWithSpec(params: AssetRepository.GetParams) {
    const { symbol, portfolioId } = params;

    const position = await this.prismaClient.position.findFirst({
      where: { portfolioId, instrument: { symbol } },
      select: {
        instrumentId: true,
        investedValue: true,
        instrument: {
          select: {
            id: true,
            currency: true,
            fixedIncomeSpec: true
          }
        }
      }
    });

    if (!position) return null;

    return {
      instrumentId: position.instrumentId,
      investedValue: position.investedValue.toFixed(),
      instrument: {
        id: position.instrument.id,
        currency: position.instrument.currency,
        fixedIncomeSpec: toFixedIncomeSpec(position.instrument.fixedIncomeSpec)
      }
    };
  }

  async getFixedIncomeInstrument(instrumentId: string) {
    const instrument = await this.prismaClient.instrument.findUnique({
      where: { id: instrumentId },
      select: {
        id: true,
        ownerId: true,
        fixedIncomeSpec: true
      }
    });

    if (!instrument) return null;

    return {
      id: instrument.id,
      ownerId: instrument.ownerId,
      fixedIncomeSpec: toFixedIncomeSpec(instrument.fixedIncomeSpec)
    };
  }

  async getPricedPositions(
    params: AssetRepository.GetPricedPositionsParams
  ): Promise<Array<AssetRepository.PricedPosition>> {
    const { portfolioId, symbols } = params;

    const inSymbols = {
      portfolioId,
      ...(symbols && { instrument: { symbol: { in: symbols } } })
    };

    const [positions, ledgerCurrencies] = await Promise.all([
      this.prismaClient.position.findMany({
        where: inSymbols,
        orderBy: { instrument: { symbol: 'asc' } },
        select: {
          instrumentId: true,
          quantity: true,
          averageCost: true,
          investedValue: true,
          instrument: {
            select: {
              symbol: true,
              name: true,
              type: true,
              market: true,
              currency: true,
              sector: true,
              fixedIncomeSpec: true
            }
          }
        }
      }),
      this.prismaClient.transaction.findMany({
        where: inSymbols,
        distinct: ['instrumentId'],
        select: { instrumentId: true, currency: true }
      })
    ]);

    const currencyByInstrument = new Map(
      ledgerCurrencies.map(({ instrumentId, currency }) => [
        instrumentId,
        currency
      ])
    );

    return positions.map(
      ({ instrumentId, quantity, averageCost, investedValue, instrument }) => {
        const { fixedIncomeSpec, ...instrumentFields } = instrument;

        return {
          ...instrumentFields,
          instrumentId,
          fixedIncomeSpec: toFixedIncomeSpec(fixedIncomeSpec),
          quantity: quantity.toFixed(),
          averageCost: averageCost.toFixed(),
          investedValue: investedValue.toFixed(),
          ledgerCurrency: currencyByInstrument.get(instrumentId) ?? null
        };
      }
    );
  }

  async getPricedPositionsForPortfolios(
    portfolioIds: ReadonlyArray<string>
  ): Promise<
    Array<AssetRepository.PricedPosition & Record<'portfolioId', string>>
  > {
    if (portfolioIds.length === 0) return [];

    const ids = [...portfolioIds];
    const [positions, ledgerCurrencies] = await Promise.all([
      this.prismaClient.position.findMany({
        where: { portfolioId: { in: ids } },
        orderBy: [{ instrument: { symbol: 'asc' } }, { portfolioId: 'asc' }],
        select: {
          portfolioId: true,
          instrumentId: true,
          quantity: true,
          averageCost: true,
          investedValue: true,
          instrument: {
            select: {
              symbol: true,
              name: true,
              type: true,
              market: true,
              currency: true,
              sector: true,
              fixedIncomeSpec: true
            }
          }
        }
      }),
      this.prismaClient.transaction.findMany({
        where: { portfolioId: { in: ids } },
        distinct: ['portfolioId', 'instrumentId'],
        select: { portfolioId: true, instrumentId: true, currency: true }
      })
    ]);

    const currencyByKey = new Map(
      ledgerCurrencies.map(({ portfolioId, instrumentId, currency }) => [
        `${portfolioId}:${instrumentId}`,
        currency
      ])
    );

    return positions.map(
      ({
        portfolioId,
        instrumentId,
        quantity,
        averageCost,
        investedValue,
        instrument
      }) => {
        const { fixedIncomeSpec, ...instrumentFields } = instrument;

        return {
          ...instrumentFields,
          portfolioId,
          instrumentId,
          fixedIncomeSpec: toFixedIncomeSpec(fixedIncomeSpec),
          quantity: quantity.toFixed(),
          averageCost: averageCost.toFixed(),
          investedValue: investedValue.toFixed(),
          ledgerCurrency:
            currencyByKey.get(`${portfolioId}:${instrumentId}`) ?? null
        };
      }
    );
  }

  async add(params: AssetRepository.AddParams) {
    try {
      const position = await this.prismaClient.position.create({
        data: params,
        include: INSTRUMENT_SYMBOL
      });

      return toPosition(position);
    } catch (error) {
      if (PrismaClient.isUniqueConstraintViolation(error)) return null;

      throw error;
    }
  }

  async addWithPrivateInstrument(
    params: AssetRepository.AddWithPrivateInstrumentParams
  ) {
    const { portfolioId, instrument } = params;

    try {
      const position = await this.prismaClient.runSerializable(
        async (transactionClient) => {
          const { id: instrumentId } =
            await transactionClient.instrument.create({
              data: instrument,
              select: { id: true }
            });

          return transactionClient.position.create({
            data: { instrumentId, portfolioId },
            include: INSTRUMENT_SYMBOL
          });
        }
      );

      return toPosition(position);
    } catch (error) {
      if (PrismaClient.isUniqueConstraintViolation(error)) return null;

      throw error;
    }
  }

  async addWithFixedIncome(params: AssetRepository.AddWithFixedIncomeParams) {
    const { portfolioId, instrument, fixedIncome } = params;

    try {
      const position = await this.prismaClient.runSerializable(
        async (transactionClient) => {
          const { id: instrumentId } =
            await transactionClient.instrument.create({
              data: instrument,
              select: { id: true }
            });

          await transactionClient.fixedIncomeSpec.create({
            data: {
              instrumentId,
              indexer: fixedIncome.indexer,
              rate: fixedIncome.rate,
              issueDate: requireCalendarDay(fixedIncome.issueDate),
              applicationDate:
                fixedIncome.applicationDate === null
                  ? null
                  : requireCalendarDay(fixedIncome.applicationDate),
              maturityDate:
                fixedIncome.maturityDate === null
                  ? null
                  : requireCalendarDay(fixedIncome.maturityDate),
              liquidity: fixedIncome.liquidity,
              isTaxExempt: fixedIncome.isTaxExempt
            }
          });

          return transactionClient.position.create({
            data: { instrumentId, portfolioId },
            include: INSTRUMENT_SYMBOL
          });
        }
      );

      return toPosition(position);
    } catch (error) {
      if (PrismaClient.isUniqueConstraintViolation(error)) return null;

      throw error;
    }
  }

  async updateFixedIncome(params: AssetRepository.UpdateFixedIncomeParams) {
    const { instrumentId, name, type, fixedIncome } = params;

    await this.prismaClient.runSerializable(async (transactionClient) => {
      if (name !== undefined || type !== undefined)
        await transactionClient.instrument.update({
          where: { id: instrumentId },
          data: {
            ...(name !== undefined && { name }),
            ...(type !== undefined && { type })
          }
        });

      const specData = {
        ...(fixedIncome.indexer !== undefined && {
          indexer: fixedIncome.indexer
        }),
        ...(fixedIncome.rate !== undefined && { rate: fixedIncome.rate }),
        ...(fixedIncome.issueDate !== undefined && {
          issueDate: requireCalendarDay(fixedIncome.issueDate)
        }),
        ...(fixedIncome.applicationDate !== undefined && {
          applicationDate:
            fixedIncome.applicationDate === null
              ? null
              : requireCalendarDay(fixedIncome.applicationDate)
        }),
        ...(fixedIncome.maturityDate !== undefined && {
          maturityDate:
            fixedIncome.maturityDate === null
              ? null
              : requireCalendarDay(fixedIncome.maturityDate)
        }),
        ...(fixedIncome.liquidity !== undefined && {
          liquidity: fixedIncome.liquidity
        }),
        ...(fixedIncome.isTaxExempt !== undefined && {
          isTaxExempt: fixedIncome.isTaxExempt
        })
      };

      if (Object.keys(specData).length > 0)
        await transactionClient.fixedIncomeSpec.update({
          where: { instrumentId },
          data: specData
        });
    });
  }

  async update(params: AssetRepository.UpdateParams) {
    const { oldInstrumentId, newInstrumentId, portfolioId, oldSymbol, userId } =
      params;

    const heldPosition = { portfolioId, instrumentId: oldInstrumentId };
    const movedPosition = { instrumentId: newInstrumentId };

    try {
      await this.prismaClient.runSerializable(async (transactionClient) => {
        await transactionClient.transaction.updateMany({
          where: heldPosition,
          data: movedPosition
        });
        await transactionClient.transactionEvent.updateMany({
          where: heldPosition,
          data: movedPosition
        });
        await transactionClient.position.updateMany({
          where: heldPosition,
          data: movedPosition
        });
        await transactionClient.assetAllocationTarget.updateMany({
          where: heldPosition,
          data: movedPosition
        });

        if (oldSymbol !== undefined && userId !== undefined)
          await transactionClient.instrumentAlias.createMany({
            data: [
              {
                oldSymbol,
                instrumentId: newInstrumentId,
                userId
              }
            ],
            skipDuplicates: true
          });
      });

      return true;
    } catch (error) {
      if (PrismaClient.isUniqueConstraintViolation(error)) return false;

      throw error;
    }
  }

  async delete(params: AssetRepository.DeleteParams) {
    const { instrumentId, portfolioId } = params;

    return this.prismaClient.runSerializable(async (transactionClient) => {
      await transactionClient.transactionEvent.deleteMany({
        where: { instrumentId, portfolioId }
      });
      await transactionClient.transaction.deleteMany({
        where: { instrumentId, portfolioId }
      });
      await transactionClient.assetAllocationTarget.deleteMany({
        where: { instrumentId, portfolioId }
      });

      return transactionClient.position.deleteMany({
        where: { instrumentId, portfolioId }
      });
    });
  }
}

namespace AssetRepository {
  export type GetParams = Pick<Position, 'symbol' | 'portfolioId'>;
  export type GetPricedPositionsParams = Pick<Position, 'portfolioId'> & {
    symbols?: Array<Position['symbol']>;
  };
  export type PricedPosition = PricedInstrument &
    AllocatedPosition &
    Record<'instrumentId', string> &
    Record<'fixedIncomeSpec', FixedIncomeSpec | null>;
  export type AddParams = Pick<Position, 'instrumentId' | 'portfolioId'>;
  export type AddWithPrivateInstrumentParams = Pick<Position, 'portfolioId'> &
    Record<'instrument', InstrumentRegistration & Record<'ownerId', string>>;
  export type FixedIncomeSpecInput = {
    indexer: FixedIncomeIndex;
    rate: string;
    issueDate: string;
    applicationDate: string | null;
    maturityDate: string | null;
    liquidity: string | null;
    isTaxExempt: boolean;
  };
  export type AddWithFixedIncomeParams = Pick<Position, 'portfolioId'> &
    Record<
      'instrument',
      Omit<InstrumentRegistration, 'market'> &
        Record<'market', string | null> &
        Record<'ownerId', string>
    > &
    Record<'fixedIncome', FixedIncomeSpecInput>;
  export type UpdateFixedIncomeParams = {
    instrumentId: string;
    name?: string;
    type?: Extract<InstrumentType, 'BOND' | 'TREASURY' | 'CASH'>;
    fixedIncome: Partial<FixedIncomeSpecInput>;
  };
  export type UpdateParams = Pick<Position, 'portfolioId'> &
    Record<'oldInstrumentId' | 'newInstrumentId', string> &
    Partial<Record<'oldSymbol' | 'userId', string>>;
  export type DeleteParams = Pick<Position, 'instrumentId' | 'portfolioId'>;
}
