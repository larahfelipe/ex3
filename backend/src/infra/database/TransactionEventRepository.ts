import type {
  Prisma,
  TransactionEvent as TransactionEventRow
} from '@prisma/client';

import type {
  TransactionChanges,
  TransactionEvent,
  TransactionSnapshot
} from '@/domain/models';
import type { Page } from '@/interfaces';

import { PrismaClient } from './PrismaClient';

const WITH_IMPORT = {
  import: { select: { id: true, fileName: true } }
} as const satisfies Prisma.TransactionEventInclude;

type StoredTransactionEvent = TransactionEventRow &
  Record<'import', Record<'id' | 'fileName', string> | null>;

export type TransactionEventQuery = Record<'portfolioId' | 'symbol', string> &
  Record<'page' | 'pageSize', number>;

const malformedEvent = (id: string) =>
  new Error(`Transaction event ${id} does not match its type`);

const toTransactionEvent = (row: StoredTransactionEvent): TransactionEvent => {
  const { id, type, createdAt } = row;

  if (type === 'IMPORTED' || type === 'IMPORT_UNDONE') {
    if (row.import === null || row.transactionCount === null)
      throw malformedEvent(id);

    return {
      id,
      type,
      import: row.import,
      transactionCount: row.transactionCount,
      createdAt
    };
  }

  if (row.transactionId === null || row.snapshot === null)
    throw malformedEvent(id);

  const recorded = {
    id,
    transactionId: row.transactionId,
    snapshot: row.snapshot as TransactionSnapshot,
    createdAt
  };

  if (type !== 'UPDATED') return { ...recorded, type };
  if (row.changes === null) throw malformedEvent(id);

  return { ...recorded, type, changes: row.changes as TransactionChanges };
};

export class TransactionEventRepository {
  private static INSTANCE: TransactionEventRepository;
  private prismaClient: PrismaClient;

  private constructor() {
    this.prismaClient = PrismaClient.getInstance();
  }

  static getInstance() {
    if (!TransactionEventRepository.INSTANCE)
      TransactionEventRepository.INSTANCE = new TransactionEventRepository();

    return TransactionEventRepository.INSTANCE;
  }

  async getAll(params: TransactionEventQuery): Promise<Page<TransactionEvent>> {
    const { portfolioId, symbol, page, pageSize } = params;
    const where = { portfolioId, instrument: { symbol } };

    const [total, rows] = await Promise.all([
      this.prismaClient.transactionEvent.count({ where }),
      this.prismaClient.transactionEvent.findMany({
        where,
        include: WITH_IMPORT,
        orderBy: { sequence: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize
      })
    ]);

    return {
      items: rows.map(toTransactionEvent),
      page,
      pageSize,
      total,
      totalPages: Math.ceil(total / pageSize)
    };
  }
}
