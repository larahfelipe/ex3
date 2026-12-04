import type {
  FixedIncomeSpec as FixedIncomeSpecRow,
  Instrument as InstrumentRow,
  Prisma
} from '@prisma/client';

import { formatCalendarDay } from '@/domain/CalendarDay';
import type {
  FixedIncomeSpec,
  Instrument,
  InstrumentAlias,
  InstrumentRegistration
} from '@/domain/models';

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

const toInstrument = ({
  fixedIncomeSpec,
  ...row
}: InstrumentRow & {
  fixedIncomeSpec?: FixedIncomeSpecRow | null;
}): Instrument => ({
  ...row,
  ...(fixedIncomeSpec !== undefined && {
    fixedIncomeSpec: toFixedIncomeSpec(fixedIncomeSpec)
  })
});

export class InstrumentRepository {
  private static INSTANCE: InstrumentRepository;
  private prismaClient: PrismaClient;

  private constructor() {
    this.prismaClient = PrismaClient.getInstance();
  }

  static getInstance() {
    if (!InstrumentRepository.INSTANCE)
      InstrumentRepository.INSTANCE = new InstrumentRepository();

    return InstrumentRepository.INSTANCE;
  }

  async getAllVisible(params: InstrumentRepository.GetAllVisibleParams) {
    const { userId, page, limit, search } = params;

    const privateInstruments = await this.prismaClient.instrument.findMany({
      where: { ownerId: userId },
      select: { symbol: true }
    });

    const visible: Prisma.InstrumentWhereInput = {
      OR: [
        { ownerId: userId },
        {
          ownerId: null,
          symbol: { notIn: privateInstruments.map(({ symbol }) => symbol) }
        }
      ]
    };

    const where: Prisma.InstrumentWhereInput =
      search === undefined
        ? visible
        : {
            AND: [
              visible,
              {
                OR: [
                  { symbol: { startsWith: search.toUpperCase() } },
                  { name: { contains: search, mode: 'insensitive' } }
                ]
              }
            ]
          };

    const [total, docs] = await Promise.all([
      this.prismaClient.instrument.count({ where }),
      this.prismaClient.instrument.findMany({
        where,
        orderBy: { symbol: 'asc' },
        take: limit,
        skip: (page - 1) * limit
      })
    ]);

    return {
      docs,
      pagination: { page, total, limit, totalPages: Math.ceil(total / limit) }
    };
  }

  async getByIds(ids: ReadonlyArray<string>) {
    const rows = await this.prismaClient.instrument.findMany({
      where: { id: { in: [...ids] } },
      select: {
        id: true,
        symbol: true,
        currency: true,
        fixedIncomeSpec: true
      }
    });

    return rows.map(({ fixedIncomeSpec, ...row }) => ({
      ...row,
      fixedIncomeSpec: toFixedIncomeSpec(fixedIncomeSpec)
    }));
  }

  async getById(id: string) {
    const row = await this.prismaClient.instrument.findUnique({
      where: { id },
      include: { fixedIncomeSpec: true }
    });

    return row && toInstrument(row);
  }

  async getVisibleBySymbol(params: InstrumentRepository.GetVisibleParams) {
    const { symbol, userId } = params;

    const row = await this.prismaClient.instrument.findFirst({
      where: { symbol, OR: [{ ownerId: userId }, { ownerId: null }] },
      orderBy: { ownerId: { sort: 'asc', nulls: 'last' } },
      include: { fixedIncomeSpec: true }
    });

    return row && toInstrument(row);
  }

  async getAliasesForInstrument(
    instrumentId: string,
    userId: string
  ): Promise<Array<InstrumentAlias>> {
    const rows = await this.prismaClient.instrumentAlias.findMany({
      where: { instrumentId, OR: [{ userId }, { userId: null }] },
      orderBy: { effectiveAt: 'desc' },
      select: {
        id: true,
        oldSymbol: true,
        instrumentId: true,
        effectiveAt: true
      }
    });

    return rows;
  }

  async add(params: InstrumentRepository.AddParams) {
    try {
      return await this.prismaClient.instrument.create({ data: params });
    } catch (error) {
      if (PrismaClient.isUniqueConstraintViolation(error)) return null;

      throw error;
    }
  }

  async update(params: InstrumentRepository.UpdateParams) {
    const { id, ...attributes } = params;

    return this.prismaClient.instrument.update({
      where: { id },
      data: attributes
    });
  }
}

namespace InstrumentRepository {
  export type GetAllVisibleParams = Record<'userId', string> &
    Record<'page' | 'limit', number> &
    Partial<Record<'search', string>>;
  export type GetVisibleParams = Pick<Instrument, 'symbol'> &
    Record<'userId', string>;
  export type AddParams = InstrumentRegistration;
  export type UpdateParams = Pick<Instrument, 'id'> &
    Partial<Omit<InstrumentRegistration, 'symbol'>>;
}
