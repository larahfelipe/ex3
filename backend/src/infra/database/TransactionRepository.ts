import type { Prisma, Transaction as TransactionRow } from '@prisma/client';

import type {
  Instrument,
  Transaction,
  TransactionEntry
} from '@/domain/models';
import {
  rebuildPosition,
  type LedgerRefusal,
  type RebuiltPosition
} from '@/domain/PositionLedger';
import type { Page } from '@/interfaces';

import { PrismaClient } from './PrismaClient';
import {
  changesBetween,
  recordTransactionEvents,
  snapshotOf
} from './TransactionEvents';

const TRANSACTION_OMITTED_COLUMNS = {
  sequence: true,
  importKey: true,
  importedRow: true,
  importId: true
} as const;

type SelectedTransactionRow = Omit<
  TransactionRow,
  keyof typeof TRANSACTION_OMITTED_COLUMNS
>;

const toTransaction = ({
  id,
  type,
  quantity,
  unitPrice,
  fees,
  taxes,
  currency,
  executedAt,
  broker,
  notes,
  portfolioId,
  instrumentId,
  createdAt,
  updatedAt
}: SelectedTransactionRow): Transaction => ({
  id,
  type,
  quantity: quantity.toFixed(),
  unitPrice: unitPrice.toFixed(),
  fees: fees.toFixed(),
  taxes: taxes.toFixed(),
  currency,
  executedAt,
  broker,
  notes,
  portfolioId,
  instrumentId,
  createdAt,
  updatedAt
});

const ledgerOf = (
  transactionClient: Prisma.TransactionClient,
  { portfolioId, instrumentId }: TransactionRepository.AssetScope
) =>
  transactionClient.transaction.findMany({
    where: { portfolioId, instrumentId },
    select: {
      id: true,
      sequence: true,
      type: true,
      quantity: true,
      unitPrice: true,
      fees: true,
      taxes: true,
      currency: true,
      executedAt: true
    }
  });

const storePosition = (
  transactionClient: Prisma.TransactionClient,
  { portfolioId, instrumentId }: TransactionRepository.AssetScope,
  { quantity, averageCost, investedValue }: RebuiltPosition
) =>
  transactionClient.position.update({
    where: { portfolioId_instrumentId: { portfolioId, instrumentId } },
    data: { quantity, averageCost, investedValue }
  });

export type TransactionListQuery = Pick<Transaction, 'portfolioId'> &
  Partial<
    Pick<Transaction, 'type'> &
      Record<'symbol' | 'broker', string> &
      Record<'dateFrom' | 'dateTo', Date>
  > &
  Record<'page' | 'pageSize', number>;

export type ListedTransaction = Transaction & Pick<Instrument, 'symbol'>;

export class TransactionRepository {
  private static INSTANCE: TransactionRepository;
  private prismaClient: PrismaClient;

  private constructor() {
    this.prismaClient = PrismaClient.getInstance();
  }

  static getInstance() {
    if (!TransactionRepository.INSTANCE)
      TransactionRepository.INSTANCE = new TransactionRepository();

    return TransactionRepository.INSTANCE;
  }

  async countByType(
    params: TransactionRepository.CountByTypeParams
  ): Promise<Array<TransactionRepository.TypeCount>> {
    const { portfolioId, instrumentIds } = params;

    const groups = await this.prismaClient.transaction.groupBy({
      by: ['instrumentId', 'type'],
      where: { portfolioId, instrumentId: { in: instrumentIds } },
      _count: { _all: true }
    });

    return groups.map(({ instrumentId, type, _count }) => ({
      instrumentId,
      type,
      count: _count._all
    }));
  }

  async getAll(params: TransactionListQuery): Promise<Page<ListedTransaction>> {
    const {
      portfolioId,
      symbol,
      type,
      broker,
      dateFrom,
      dateTo,
      page,
      pageSize
    } = params;

    const where: Prisma.TransactionWhereInput = {
      portfolioId,
      type,
      instrument: symbol === undefined ? undefined : { symbol },
      broker,
      executedAt: { gte: dateFrom, lte: dateTo }
    };

    const [total, rows] = await Promise.all([
      this.prismaClient.transaction.count({ where }),
      this.prismaClient.transaction.findMany({
        where,
        omit: TRANSACTION_OMITTED_COLUMNS,
        include: { instrument: { select: { symbol: true } } },
        orderBy: [{ executedAt: 'desc' }, { sequence: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize
      })
    ]);

    return {
      items: rows.map(({ instrument, ...row }) => ({
        ...toTransaction(row),
        symbol: instrument.symbol
      })),
      page,
      pageSize,
      total,
      totalPages: Math.ceil(total / pageSize)
    };
  }

  async getLedgerUpTo(
    params: Pick<Transaction, 'portfolioId'> &
      Partial<Pick<Transaction, 'instrumentId'>> &
      Partial<Record<'types', ReadonlyArray<Transaction['type']>>> &
      Record<'to', Date>
  ) {
    const { portfolioId, instrumentId, types, to } = params;

    return this.prismaClient.transaction.findMany({
      where: {
        portfolioId,
        ...(instrumentId !== undefined && { instrumentId }),
        ...(types !== undefined && { type: { in: [...types] } }),
        executedAt: { lt: to }
      },
      orderBy: [{ executedAt: 'asc' }, { sequence: 'asc' }],
      select: {
        instrumentId: true,
        sequence: true,
        type: true,
        quantity: true,
        unitPrice: true,
        fees: true,
        taxes: true,
        currency: true,
        executedAt: true
      }
    });
  }

  async getLedgerForPortfoliosUpTo(params: {
    portfolioIds: ReadonlyArray<string>;
    types?: ReadonlyArray<Transaction['type']>;
    to: Date;
  }) {
    const { portfolioIds, types, to } = params;

    if (portfolioIds.length === 0) return [];

    return this.prismaClient.transaction.findMany({
      where: {
        portfolioId: { in: [...portfolioIds] },
        ...(types !== undefined && { type: { in: [...types] } }),
        executedAt: { lt: to }
      },
      orderBy: [{ executedAt: 'asc' }, { sequence: 'asc' }],
      select: {
        portfolioId: true,
        instrumentId: true,
        sequence: true,
        type: true,
        quantity: true,
        unitPrice: true,
        fees: true,
        taxes: true,
        currency: true,
        executedAt: true
      }
    });
  }

  async getById(params: TransactionRepository.GetByIdParams) {
    const { id, userId } = params;

    const transaction = await this.prismaClient.transaction.findFirst({
      where: { id, portfolio: { userId } },
      omit: TRANSACTION_OMITTED_COLUMNS
    });

    return transaction && toTransaction(transaction);
  }

  async add(
    params: TransactionRepository.AddParams
  ): Promise<TransactionRepository.LedgerAddition> {
    const { assetSymbol, portfolioId, ...entry } = params;

    return this.prismaClient.runSerializable<TransactionRepository.LedgerAddition>(
      async (transactionClient) => {
        const position = await transactionClient.position.findFirst({
          where: { portfolioId, instrument: { symbol: assetSymbol } }
        });

        if (!position) return { outcome: 'not-found' };

        const ledger = await ledgerOf(transactionClient, position);
        const rebuild = rebuildPosition([...ledger, entry]);

        if (rebuild.outcome !== 'rebuilt') return rebuild;

        const transaction = await transactionClient.transaction.create({
          data: { ...entry, portfolioId, instrumentId: position.instrumentId },
          omit: TRANSACTION_OMITTED_COLUMNS
        });
        await storePosition(transactionClient, position, rebuild.position);
        await recordTransactionEvents(transactionClient, [
          {
            type: 'CREATED',
            portfolioId,
            instrumentId: position.instrumentId,
            transactionId: transaction.id,
            snapshot: snapshotOf(entry)
          }
        ]);

        return {
          outcome: 'recorded',
          transaction: toTransaction(transaction)
        };
      }
    );
  }

  async update(
    params: TransactionRepository.UpdateParams
  ): Promise<TransactionRepository.LedgerWrite> {
    const { id, userId, ...entry } = params;

    return this.prismaClient.runSerializable<TransactionRepository.LedgerWrite>(
      async (transactionClient) => {
        const previous = await transactionClient.transaction.findFirst({
          where: { id, portfolio: { userId } }
        });

        if (!previous) return { outcome: 'not-found' };

        const ledger = await ledgerOf(transactionClient, previous);
        const rebuild = rebuildPosition(
          ledger.map((row) => (row.id === id ? { ...row, ...entry } : row))
        );

        if (rebuild.outcome !== 'rebuilt') return rebuild;

        await transactionClient.transaction.update({
          where: { id },
          data: entry
        });
        await storePosition(transactionClient, previous, rebuild.position);

        const snapshot = snapshotOf(entry);
        const changes = changesBetween(snapshotOf(previous), snapshot);

        if (Object.keys(changes).length > 0)
          await recordTransactionEvents(transactionClient, [
            {
              type: 'UPDATED',
              portfolioId: previous.portfolioId,
              instrumentId: previous.instrumentId,
              transactionId: id,
              snapshot,
              changes
            }
          ]);

        return { outcome: 'recorded' };
      }
    );
  }

  async delete(
    params: TransactionRepository.GetByIdParams
  ): Promise<TransactionRepository.LedgerWrite> {
    const { id, userId } = params;

    return this.prismaClient.runSerializable<TransactionRepository.LedgerWrite>(
      async (transactionClient) => {
        const previous = await transactionClient.transaction.findFirst({
          where: { id, portfolio: { userId } }
        });

        if (!previous) return { outcome: 'not-found' };

        const ledger = await ledgerOf(transactionClient, previous);
        const rebuild = rebuildPosition(ledger.filter((row) => row.id !== id));

        if (rebuild.outcome !== 'rebuilt') return rebuild;

        await transactionClient.transaction.delete({ where: { id } });
        await storePosition(transactionClient, previous, rebuild.position);
        await recordTransactionEvents(transactionClient, [
          {
            type: 'DELETED',
            portfolioId: previous.portfolioId,
            instrumentId: previous.instrumentId,
            transactionId: id,
            snapshot: snapshotOf(previous)
          }
        ]);

        return { outcome: 'recorded' };
      }
    );
  }
}

namespace TransactionRepository {
  export type AssetScope = Pick<Transaction, 'instrumentId' | 'portfolioId'>;
  export type AddParams = TransactionEntry &
    Pick<Transaction, 'portfolioId'> &
    Record<'assetSymbol', string>;
  export type CountByTypeParams = Pick<Transaction, 'portfolioId'> &
    Record<'instrumentIds', Array<Transaction['instrumentId']>>;
  export type TypeCount = Pick<Transaction, 'instrumentId' | 'type'> &
    Record<'count', number>;
  export type GetByIdParams = Pick<Transaction, 'id'> &
    Record<'userId', string>;
  export type UpdateParams = TransactionEntry & GetByIdParams;
  export type LedgerRejection = { outcome: 'not-found' } | LedgerRefusal;
  export type LedgerWrite = { outcome: 'recorded' } | LedgerRejection;
  export type LedgerAddition =
    { outcome: 'recorded'; transaction: Transaction } | LedgerRejection;
}
