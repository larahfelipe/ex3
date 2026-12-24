import {
  Prisma,
  type IncomeEntry as IncomeEntryRow,
  type IncomeReceipt as IncomeReceiptRow,
  type RecurringIncome as RecurringIncomeRow
} from '@prisma/client';

import {
  addDays,
  formatCalendarDay,
  maxDay,
  minDay
} from '@/domain/CalendarDay';
import {
  incomeOutstandingOf,
  incomeStatusOf,
  settleIncomeReceipts,
  type CashFlowExpenseRow,
  type CashFlowIncomeRow,
  type CashFlowPaymentRow,
  type CashFlowReceiptRow
} from '@/domain/FinanceIncome';
import { decimalOf, monthlyEquivalentOf } from '@/domain/FinanceMoney';
import type {
  IncomeCategory,
  IncomeEntry,
  IncomeKind,
  IncomeReceipt,
  IncomeStatusFilter,
  RecurrenceFrequency,
  RecurringIncome,
  RecurringIncomeStatus
} from '@/domain/models';
import {
  nextOccurrence,
  occurrencesBetween,
  recurringExpenseStatusOf
} from '@/domain/Recurrence';
import type { Page } from '@/interfaces';

import {
  changesOf,
  deleteHistoryOf,
  impreciseFieldOf,
  recordFinanceEvent
} from './FinanceRecords';
import { PrismaClient } from './PrismaClient';

const calendarDayOrNull = (day: Date | null) =>
  day === null ? null : formatCalendarDay(day);

const RECEIPT_ORDER = [
  { receivedOn: 'asc' },
  { createdAt: 'asc' },
  { id: 'asc' }
] as const satisfies Array<Prisma.IncomeReceiptOrderByWithRelationInput>;

const ACTIVE_RECEIPTS_INCLUDE = {
  receipts: {
    where: { voidedAt: null },
    orderBy: RECEIPT_ORDER
  }
} as const satisfies Prisma.IncomeEntryInclude;

type IncomeEntryWithReceipts = IncomeEntryRow &
  Record<'receipts', Array<IncomeReceiptRow>>;

const toIncomeReceipt = (row: IncomeReceiptRow): IncomeReceipt => ({
  id: row.id,
  incomeEntryId: row.incomeEntryId,
  amount: row.amount.toFixed(),
  receivedOn: formatCalendarDay(row.receivedOn),
  notes: row.notes,
  voidedAt: row.voidedAt,
  createdAt: row.createdAt,
  updatedAt: row.updatedAt
});

const toIncomeEntry = (
  row: IncomeEntryWithReceipts,
  today: Date
): IncomeEntry => {
  const amount = row.amount.toFixed();
  const receivedAmount = row.receivedAmount.toFixed();

  return {
    id: row.id,
    description: row.description,
    category: row.category,
    subcategory: row.subcategory,
    amount,
    currency: row.currency,
    expectedDate: formatCalendarDay(row.expectedDate),
    receivedAmount,
    outstandingAmount: incomeOutstandingOf(amount, receivedAmount),
    receivedOn: calendarDayOrNull(row.receivedOn),
    account: row.account,
    notes: row.notes,
    cancelledAt: row.cancelledAt,
    kind: row.recurringIncomeId === null ? 'ONE_TIME' : 'RECURRING',
    status: incomeStatusOf(
      {
        amount,
        receivedAmount,
        expectedDate: row.expectedDate,
        receivedOn: row.receivedOn,
        cancelledAt: row.cancelledAt
      },
      today
    ),
    recurringIncomeId: row.recurringIncomeId,
    occurrenceDate: calendarDayOrNull(row.occurrenceDate),
    isCustomized: row.isCustomized,
    receipts: row.receipts.map(toIncomeReceipt),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt
  };
};

const recurringStatusWhere = (
  status: RecurringIncomeStatus | undefined,
  today: Date
): Prisma.RecurringIncomeWhereInput => {
  if (status === 'CANCELLED') return { cancelledAt: { not: null } };
  if (status === 'ENDED') return { cancelledAt: null, endDate: { lt: today } };
  if (status === 'ACTIVE')
    return {
      cancelledAt: null,
      OR: [{ endDate: null }, { endDate: { gte: today } }]
    };

  return {};
};

const incomeKindWhere = (
  kind: IncomeKind | undefined
): Prisma.IncomeEntryWhereInput => {
  if (kind === 'ONE_TIME') return { recurringIncomeId: null };
  if (kind === 'RECURRING') return { recurringIncomeId: { not: null } };

  return {};
};

const incomeStatusWhere = (
  status: IncomeStatusFilter | undefined,
  today: Date,
  client: PrismaClient
): Prisma.IncomeEntryWhereInput => {
  if (status === 'CANCELLED') return { cancelledAt: { not: null } };
  if (status === 'RECEIVED')
    return {
      cancelledAt: null,
      receivedAmount: { gte: client.incomeEntry.fields.amount }
    };
  if (status === 'OPEN')
    return {
      cancelledAt: null,
      receivedAmount: { lt: client.incomeEntry.fields.amount }
    };
  if (status === 'OVERDUE')
    return {
      cancelledAt: null,
      receivedAmount: { lt: client.incomeEntry.fields.amount },
      expectedDate: { lt: today }
    };
  if (status === 'EXPECTED')
    return {
      cancelledAt: null,
      receivedAmount: { lt: client.incomeEntry.fields.amount },
      expectedDate: { gte: today }
    };

  return {};
};

const toRecurringIncome = (
  row: RecurringIncomeRow,
  today: Date,
  earliestExpected: ReadonlyMap<string, Date>
): RecurringIncome => {
  const status = recurringExpenseStatusOf(row, today);
  const next =
    status === 'ACTIVE'
      ? (earliestExpected.get(row.id) ?? nextOccurrence(row, today))
      : null;

  return {
    id: row.id,
    description: row.description,
    category: row.category,
    subcategory: row.subcategory,
    amount: row.amount.toFixed(),
    isVariable: row.isVariable,
    currency: row.currency,
    frequency: row.frequency,
    startDate: formatCalendarDay(row.startDate),
    endDate: calendarDayOrNull(row.endDate),
    account: row.account,
    notes: row.notes,
    cancelledAt: row.cancelledAt,
    status,
    monthlyEquivalent: monthlyEquivalentOf(
      row.amount,
      row.frequency,
      row.currency
    ),
    nextExpectedDate: calendarDayOrNull(next),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt
  };
};

const generateIncomeOccurrences = async (
  transactionClient: Prisma.TransactionClient,
  row: RecurringIncomeRow,
  through: Date
) => {
  const last = row.endDate === null ? through : minDay(row.endDate, through);

  if (last.getTime() <= row.generatedThrough.getTime())
    return row.generatedThrough;

  const days = occurrencesBetween(row, addDays(row.generatedThrough, 1), last);

  if (days.length > 0)
    await transactionClient.incomeEntry.createMany({
      data: days.map((day) => ({
        description: row.description,
        category: row.category,
        subcategory: row.subcategory,
        amount: row.amount,
        currency: row.currency,
        expectedDate: day,
        account: row.account,
        notes: row.notes,
        occurrenceDate: day,
        recurringIncomeId: row.id,
        userId: row.userId
      })),
      skipDuplicates: true
    });

  await transactionClient.recurringIncome.update({
    where: { id: row.id },
    data: { generatedThrough: last }
  });

  return last;
};

const earliestExpectedOf = async (
  client: Prisma.TransactionClient,
  seriesIds: Array<string>,
  today: Date
) => {
  if (seriesIds.length === 0) return new Map<string, Date>();

  const groups = await client.incomeEntry.groupBy({
    by: ['recurringIncomeId'],
    where: {
      recurringIncomeId: { in: seriesIds },
      cancelledAt: null,
      expectedDate: { gte: today }
    },
    _min: { expectedDate: true }
  });

  return new Map(
    groups.flatMap(({ recurringIncomeId, _min }) =>
      recurringIncomeId === null || _min.expectedDate === null
        ? []
        : [[recurringIncomeId, _min.expectedDate] as const]
    )
  );
};

export class FinanceIncomeRepository {
  private static INSTANCE: FinanceIncomeRepository;
  private prismaClient: PrismaClient;

  private constructor() {
    this.prismaClient = PrismaClient.getInstance();
  }

  static getInstance() {
    if (!FinanceIncomeRepository.INSTANCE)
      FinanceIncomeRepository.INSTANCE = new FinanceIncomeRepository();

    return FinanceIncomeRepository.INSTANCE;
  }

  private pendingWhere(
    userId: string,
    through: Date
  ): Prisma.RecurringIncomeWhereInput {
    return {
      userId,
      cancelledAt: null,
      generatedThrough: { lt: through },
      OR: [
        { endDate: null },
        {
          endDate: {
            gt: this.prismaClient.recurringIncome.fields.generatedThrough
          }
        }
      ]
    };
  }

  async generateDue(
    params: Record<'userId', string> & Record<'through', Date>
  ) {
    const { userId, through } = params;

    const pending = await this.prismaClient.recurringIncome.count({
      where: this.pendingWhere(userId, through)
    });

    if (pending === 0) return;

    await this.prismaClient.runSerializable(async (transactionClient) => {
      const series = await transactionClient.recurringIncome.findMany({
        where: this.pendingWhere(userId, through)
      });

      for (const row of series)
        await generateIncomeOccurrences(transactionClient, row, through);
    });
  }

  async getAllIncomes(
    params: FinanceIncomeRepository.IncomeListQuery
  ): Promise<Page<IncomeEntry>> {
    const {
      userId,
      today,
      page,
      pageSize,
      status,
      kind,
      category,
      currency,
      expectedFrom,
      expectedTo,
      search
    } = params;

    const expectedDate: Prisma.DateTimeFilter = {
      ...(expectedFrom !== undefined && { gte: expectedFrom }),
      ...(expectedTo !== undefined && { lte: expectedTo })
    };

    const where: Prisma.IncomeEntryWhereInput = {
      AND: [
        {
          userId,
          ...(category !== undefined && { category }),
          ...(currency !== undefined && { currency }),
          ...(Object.keys(expectedDate).length > 0 && { expectedDate }),
          ...(search !== undefined && {
            OR: [
              { description: { contains: search, mode: 'insensitive' } },
              { subcategory: { contains: search, mode: 'insensitive' } },
              { account: { contains: search, mode: 'insensitive' } }
            ]
          })
        },
        incomeKindWhere(kind),
        incomeStatusWhere(status, today, this.prismaClient)
      ]
    };

    const [total, rows] = await Promise.all([
      this.prismaClient.incomeEntry.count({ where }),
      this.prismaClient.incomeEntry.findMany({
        where,
        include: ACTIVE_RECEIPTS_INCLUDE,
        orderBy: [
          { expectedDate: 'asc' },
          { createdAt: 'desc' },
          { id: 'asc' }
        ],
        skip: (page - 1) * pageSize,
        take: pageSize
      })
    ]);

    return {
      items: rows.map((row) => toIncomeEntry(row, today)),
      page,
      pageSize,
      total,
      totalPages: Math.ceil(total / pageSize)
    };
  }

  async getIncomeById(
    params: Record<'id' | 'userId', string> & Record<'today', Date>
  ): Promise<IncomeEntry | null> {
    const row = await this.prismaClient.incomeEntry.findFirst({
      where: { id: params.id, userId: params.userId },
      include: ACTIVE_RECEIPTS_INCLUDE
    });

    return row === null ? null : toIncomeEntry(row, params.today);
  }

  async addIncome(params: FinanceIncomeRepository.AddIncomeParams) {
    const { userId, ...income } = params;

    return this.prismaClient.runSerializable<string>(
      async (transactionClient) => {
        const row = await transactionClient.incomeEntry.create({
          data: { ...income, userId }
        });

        await recordFinanceEvent(transactionClient, {
          userId,
          recordType: 'INCOME_ENTRY',
          recordId: row.id,
          type: 'CREATED',
          changes: income
        });

        return row.id;
      }
    );
  }

  async updateIncome(
    params: FinanceIncomeRepository.UpdateIncomeParams
  ): Promise<FinanceIncomeRepository.IncomeWrite> {
    const { id, userId, cancelled, ...patch } = params;

    return this.prismaClient.runSerializable<FinanceIncomeRepository.IncomeWrite>(
      async (transactionClient) => {
        const current = await transactionClient.incomeEntry.findFirst({
          where: { id, userId },
          include: { recurringIncome: { select: { cancelledAt: true } } }
        });

        if (!current) return { outcome: 'not-found' };

        const impreciseField = impreciseFieldOf(
          { amount: patch.amount },
          current.currency
        );

        if (impreciseField !== null)
          return { outcome: 'imprecise-amount', field: impreciseField };

        if (
          patch.amount !== undefined &&
          decimalOf(patch.amount).lt(current.receivedAmount)
        )
          return { outcome: 'amount-below-received' };

        const isCancelling = cancelled === true && current.cancelledAt === null;
        const isRestoring = cancelled === false && current.cancelledAt !== null;

        if (isCancelling && current.receivedAmount.gt(0))
          return { outcome: 'has-receipt' };

        if (isRestoring && current.recurringIncome?.cancelledAt)
          return { outcome: 'origin-cancelled' };

        const changes = changesOf(current, patch);

        await transactionClient.incomeEntry.update({
          where: { id },
          data: {
            ...patch,
            ...(isCancelling && { cancelledAt: new Date() }),
            ...(isRestoring && { cancelledAt: null }),
            ...(current.recurringIncomeId !== null &&
              Object.keys(changes).length > 0 && { isCustomized: true })
          }
        });

        if (Object.keys(changes).length > 0)
          await recordFinanceEvent(transactionClient, {
            userId,
            recordType: 'INCOME_ENTRY',
            recordId: id,
            type: 'UPDATED',
            changes
          });

        if (isCancelling || isRestoring)
          await recordFinanceEvent(transactionClient, {
            userId,
            recordType: 'INCOME_ENTRY',
            recordId: id,
            type: isCancelling ? 'CANCELLED' : 'RESTORED',
            changes: {}
          });

        return { outcome: 'written' };
      }
    );
  }

  async receiveIncome(
    params: FinanceIncomeRepository.ReceiveIncomeParams
  ): Promise<FinanceIncomeRepository.ReceiveWrite> {
    const { id, userId, amount, receivedOn, notes, today } = params;

    return this.prismaClient.runSerializable<FinanceIncomeRepository.ReceiveWrite>(
      async (transactionClient) => {
        const current = await transactionClient.incomeEntry.findFirst({
          where: { id, userId },
          include: ACTIVE_RECEIPTS_INCLUDE
        });

        if (!current) return { outcome: 'not-found' };
        if (current.cancelledAt !== null) return { outcome: 'cancelled' };

        if (current.receivedAmount.gte(current.amount))
          return { outcome: 'already-received' };

        const effectiveAmount =
          amount ?? current.amount.minus(current.receivedAmount).toFixed();
        const impreciseField = impreciseFieldOf(
          { amount: effectiveAmount },
          current.currency
        );

        if (impreciseField !== null)
          return { outcome: 'imprecise-amount', field: impreciseField };

        const settlement = settleIncomeReceipts(current.amount, [
          ...current.receipts,
          { amount: effectiveAmount, receivedOn, voidedAt: null }
        ]);

        if (settlement.outcome === 'over-received')
          return { outcome: 'exceeds-outstanding' };

        const receipt = await transactionClient.incomeReceipt.create({
          data: {
            amount: effectiveAmount,
            receivedOn,
            notes: notes ?? null,
            incomeEntryId: id,
            userId
          }
        });

        const updated = await transactionClient.incomeEntry.update({
          where: { id },
          data: {
            receivedAmount: settlement.receivedAmount,
            receivedOn: settlement.receivedOn
          },
          include: ACTIVE_RECEIPTS_INCLUDE
        });

        await recordFinanceEvent(transactionClient, {
          userId,
          recordType: 'INCOME_ENTRY',
          recordId: id,
          type: 'RECEIPT_RECORDED',
          changes: {
            receiptId: receipt.id,
            amount: effectiveAmount,
            receivedOn,
            notes: notes ?? null
          }
        });

        return { outcome: 'written', income: toIncomeEntry(updated, today) };
      }
    );
  }

  async voidReceipt(
    params: FinanceIncomeRepository.VoidReceiptParams
  ): Promise<FinanceIncomeRepository.VoidReceiptWrite> {
    const { userId, incomeId, receiptId, today } = params;

    return this.prismaClient.runSerializable<FinanceIncomeRepository.VoidReceiptWrite>(
      async (transactionClient) => {
        const current = await transactionClient.incomeEntry.findFirst({
          where: { id: incomeId, userId },
          include: ACTIVE_RECEIPTS_INCLUDE
        });
        const target = current?.receipts.find(({ id }) => id === receiptId);

        if (!current || !target) return { outcome: 'not-found' };

        const settlement = settleIncomeReceipts(
          current.amount,
          current.receipts.filter(({ id }) => id !== receiptId)
        );

        if (settlement.outcome === 'over-received')
          throw new Error(
            'Voiding a receipt cannot over-receive an income entry'
          );

        await transactionClient.incomeReceipt.update({
          where: { id: receiptId },
          data: { voidedAt: new Date() }
        });

        const updated = await transactionClient.incomeEntry.update({
          where: { id: incomeId },
          data: {
            receivedAmount: settlement.receivedAmount,
            receivedOn: settlement.receivedOn
          },
          include: ACTIVE_RECEIPTS_INCLUDE
        });

        await recordFinanceEvent(transactionClient, {
          userId,
          recordType: 'INCOME_ENTRY',
          recordId: incomeId,
          type: 'RECEIPT_VOIDED',
          changes: {
            receiptId,
            amount: target.amount,
            receivedOn: target.receivedOn,
            notes: target.notes
          }
        });

        return { outcome: 'written', income: toIncomeEntry(updated, today) };
      }
    );
  }

  async deleteIncome(
    params: Record<'id' | 'userId', string>
  ): Promise<FinanceIncomeRepository.IncomeWrite> {
    const { id, userId } = params;

    return this.prismaClient.runSerializable<FinanceIncomeRepository.IncomeWrite>(
      async (transactionClient) => {
        const current = await transactionClient.incomeEntry.findFirst({
          where: { id, userId }
        });

        if (!current) return { outcome: 'not-found' };
        if (current.recurringIncomeId !== null)
          return { outcome: 'managed-by-origin' };
        if (current.receivedAmount.gt(0)) return { outcome: 'has-receipt' };

        await transactionClient.incomeReceipt.deleteMany({
          where: { incomeEntryId: id }
        });
        await deleteHistoryOf(transactionClient, {
          userId,
          recordType: 'INCOME_ENTRY',
          recordIds: [id]
        });
        await transactionClient.incomeEntry.delete({ where: { id } });

        return { outcome: 'written' };
      }
    );
  }

  async getAllRecurringIncomes(
    params: FinanceIncomeRepository.RecurringListQuery
  ): Promise<Page<RecurringIncome>> {
    const { userId, today, page, pageSize, currency, status } = params;

    const where: Prisma.RecurringIncomeWhereInput = {
      AND: [
        { userId, ...(currency !== undefined && { currency }) },
        recurringStatusWhere(status, today)
      ]
    };

    const [total, rows] = await Promise.all([
      this.prismaClient.recurringIncome.count({ where }),
      this.prismaClient.recurringIncome.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        skip: (page - 1) * pageSize,
        take: pageSize
      })
    ]);

    const earliest = await earliestExpectedOf(
      this.prismaClient,
      rows.map(({ id }) => id),
      today
    );

    return {
      items: rows.map((row) => toRecurringIncome(row, today, earliest)),
      page,
      pageSize,
      total,
      totalPages: Math.ceil(total / pageSize)
    };
  }

  async addRecurringIncome(
    params: FinanceIncomeRepository.AddRecurringParams
  ): Promise<string> {
    const { userId, through, ...series } = params;

    return this.prismaClient.runSerializable<string>(
      async (transactionClient) => {
        const row = await transactionClient.recurringIncome.create({
          data: {
            ...series,
            userId,
            generatedThrough: addDays(series.startDate, -1)
          }
        });

        await generateIncomeOccurrences(transactionClient, row, through);

        await recordFinanceEvent(transactionClient, {
          userId,
          recordType: 'RECURRING_INCOME',
          recordId: row.id,
          type: 'CREATED',
          changes: series
        });

        return row.id;
      }
    );
  }

  async updateRecurringIncome(
    params: FinanceIncomeRepository.UpdateRecurringParams
  ): Promise<FinanceIncomeRepository.RecurringWrite> {
    const {
      id,
      userId,
      effectiveFrom,
      through,
      earliestEnd,
      endDate,
      isVariable,
      ...patch
    } = params;

    return this.prismaClient.runSerializable<FinanceIncomeRepository.RecurringWrite>(
      async (transactionClient) => {
        const current = await transactionClient.recurringIncome.findFirst({
          where: { id, userId }
        });

        if (!current) return { outcome: 'not-found' };
        if (current.cancelledAt !== null) return { outcome: 'cancelled' };

        const impreciseField = impreciseFieldOf(
          { amount: patch.amount },
          current.currency
        );

        if (impreciseField !== null)
          return { outcome: 'imprecise-amount', field: impreciseField };

        if (
          endDate !== undefined &&
          endDate !== null &&
          endDate.getTime() < current.startDate.getTime()
        )
          return { outcome: 'end-before-start' };

        if (
          endDate !== undefined &&
          endDate !== null &&
          endDate.getTime() < earliestEnd.getTime() &&
          endDate.getTime() !== current.endDate?.getTime()
        )
          return { outcome: 'end-before-today' };

        const latestEffectiveFrom = maxDay(
          addDays(through, 1),
          current.startDate
        );

        if (effectiveFrom.getTime() > latestEffectiveFrom.getTime())
          return {
            outcome: 'effective-after-horizon',
            latestEffectiveFrom: formatCalendarDay(latestEffectiveFrom)
          };

        const changes = changesOf(current, { ...patch, isVariable, endDate });

        if (endDate !== undefined && endDate !== null) {
          const beyond = await transactionClient.incomeEntry.findMany({
            where: { recurringIncomeId: id, occurrenceDate: { gt: endDate } },
            select: { id: true, receivedAmount: true }
          });

          if (beyond.some(({ receivedAmount }) => receivedAmount.gt(0)))
            return { outcome: 'end-before-received-occurrence' };

          const beyondIds = beyond.map((row) => row.id);

          if (beyondIds.length > 0) {
            await transactionClient.incomeReceipt.deleteMany({
              where: { incomeEntryId: { in: beyondIds } }
            });
            await deleteHistoryOf(transactionClient, {
              userId,
              recordType: 'INCOME_ENTRY',
              recordIds: beyondIds
            });
            await transactionClient.incomeEntry.deleteMany({
              where: { id: { in: beyondIds } }
            });
          }
        }

        const generatedThrough = await generateIncomeOccurrences(
          transactionClient,
          {
            ...current,
            endDate: endDate === undefined ? current.endDate : endDate
          },
          minDay(through, addDays(effectiveFrom, -1))
        );

        const updated = await transactionClient.recurringIncome.update({
          where: { id },
          data: {
            ...patch,
            isVariable,
            endDate,
            ...(endDate !== undefined &&
              endDate !== null && {
                generatedThrough: minDay(generatedThrough, endDate)
              })
          }
        });

        if (Object.values(patch).some((value) => value !== undefined))
          await transactionClient.incomeEntry.updateMany({
            where: {
              recurringIncomeId: id,
              occurrenceDate: { gte: effectiveFrom },
              isCustomized: false,
              cancelledAt: null,
              receivedAmount: new Prisma.Decimal(0)
            },
            data: patch
          });

        await generateIncomeOccurrences(transactionClient, updated, through);

        if (Object.keys(changes).length > 0)
          await recordFinanceEvent(transactionClient, {
            userId,
            recordType: 'RECURRING_INCOME',
            recordId: id,
            type: 'UPDATED',
            changes: { ...changes, effectiveFrom }
          });

        return { outcome: 'written' };
      }
    );
  }

  async cancelRecurringIncome(
    params: FinanceIncomeRepository.CancelRecurringParams
  ): Promise<FinanceIncomeRepository.RecurringWrite> {
    const { id, userId, effectiveFrom, through } = params;

    return this.prismaClient.runSerializable<FinanceIncomeRepository.RecurringWrite>(
      async (transactionClient) => {
        const current = await transactionClient.recurringIncome.findFirst({
          where: { id, userId }
        });

        if (!current) return { outcome: 'not-found' };
        if (current.cancelledAt !== null) return { outcome: 'cancelled' };

        const latestEffectiveFrom = maxDay(
          addDays(through, 1),
          current.startDate
        );

        if (effectiveFrom.getTime() > latestEffectiveFrom.getTime())
          return {
            outcome: 'effective-after-horizon',
            latestEffectiveFrom: formatCalendarDay(latestEffectiveFrom)
          };

        await generateIncomeOccurrences(
          transactionClient,
          current,
          minDay(through, addDays(effectiveFrom, -1))
        );

        const cancelledAt = new Date();
        const removable = await transactionClient.incomeEntry.findMany({
          where: {
            recurringIncomeId: id,
            occurrenceDate: { gte: effectiveFrom },
            cancelledAt: null,
            receivedAmount: new Prisma.Decimal(0)
          },
          select: { id: true, occurrenceDate: true },
          orderBy: { occurrenceDate: 'asc' }
        });
        const removableIds = removable.map((row) => row.id);

        if (removableIds.length > 0) {
          await transactionClient.incomeReceipt.deleteMany({
            where: { incomeEntryId: { in: removableIds } }
          });
          await deleteHistoryOf(transactionClient, {
            userId,
            recordType: 'INCOME_ENTRY',
            recordIds: removableIds
          });
          await transactionClient.incomeEntry.deleteMany({
            where: { id: { in: removableIds } }
          });
        }

        await transactionClient.recurringIncome.update({
          where: { id },
          data: { cancelledAt }
        });

        await recordFinanceEvent(transactionClient, {
          userId,
          recordType: 'RECURRING_INCOME',
          recordId: id,
          type: 'CANCELLED',
          changes: {
            effectiveFrom,
            removedOccurrences: removable.flatMap(({ occurrenceDate }) =>
              occurrenceDate === null ? [] : [formatCalendarDay(occurrenceDate)]
            )
          }
        });

        return { outcome: 'written' };
      }
    );
  }

  async deleteRecurringIncome(
    params: Record<'id' | 'userId', string>
  ): Promise<FinanceIncomeRepository.RecurringWrite> {
    const { id, userId } = params;

    return this.prismaClient.runSerializable<FinanceIncomeRepository.RecurringWrite>(
      async (transactionClient) => {
        const series = await transactionClient.recurringIncome.findFirst({
          where: { id, userId },
          include: {
            occurrences: { select: { id: true, receivedAmount: true } }
          }
        });

        if (!series) return { outcome: 'not-found' };

        if (
          series.occurrences.some(({ receivedAmount }) => receivedAmount.gt(0))
        )
          return { outcome: 'has-receipts' };

        const occurrenceIds = series.occurrences.map((row) => row.id);

        if (occurrenceIds.length > 0) {
          await transactionClient.incomeReceipt.deleteMany({
            where: { incomeEntryId: { in: occurrenceIds } }
          });
          await deleteHistoryOf(transactionClient, {
            userId,
            recordType: 'INCOME_ENTRY',
            recordIds: occurrenceIds
          });
        }

        await deleteHistoryOf(transactionClient, {
          userId,
          recordType: 'RECURRING_INCOME',
          recordIds: [id]
        });
        await transactionClient.incomeEntry.deleteMany({
          where: { recurringIncomeId: id }
        });
        await transactionClient.recurringIncome.delete({ where: { id } });

        return { outcome: 'written' };
      }
    );
  }

  async getCurrencies(userId: string): Promise<Array<string>> {
    const [incomes, recurringIncomes, expenses] = await Promise.all([
      this.prismaClient.incomeEntry.findMany({
        where: { userId },
        distinct: ['currency'],
        select: { currency: true }
      }),
      this.prismaClient.recurringIncome.findMany({
        where: { userId },
        distinct: ['currency'],
        select: { currency: true }
      }),
      this.prismaClient.expense.findMany({
        where: { userId },
        distinct: ['currency'],
        select: { currency: true }
      })
    ]);

    return [
      ...new Set(
        [...incomes, ...recurringIncomes, ...expenses].map(
          ({ currency }) => currency
        )
      )
    ].toSorted();
  }

  async getCashFlowInputs(params: {
    userId: string;
    currency: string;
    from: Date;
    to: Date;
  }): Promise<{
    incomes: Array<CashFlowIncomeRow>;
    receipts: Array<CashFlowReceiptRow>;
    expenses: Array<CashFlowExpenseRow>;
    payments: Array<CashFlowPaymentRow>;
  }> {
    const { userId, currency, from, to } = params;

    const [incomeRows, receiptRows, expenseRows, paymentRows] =
      await Promise.all([
        this.prismaClient.incomeEntry.findMany({
          where: {
            userId,
            currency,
            cancelledAt: null,
            OR: [
              { expectedDate: { gte: from, lte: to } },
              {
                expectedDate: { lt: from },
                receivedAmount: {
                  lt: this.prismaClient.incomeEntry.fields.amount
                }
              }
            ]
          },
          select: {
            amount: true,
            receivedAmount: true,
            expectedDate: true,
            receivedOn: true,
            cancelledAt: true,
            category: true
          }
        }),
        this.prismaClient.incomeReceipt.findMany({
          where: {
            userId,
            voidedAt: null,
            receivedOn: { gte: from, lte: to },
            incomeEntry: { currency, cancelledAt: null }
          },
          select: {
            amount: true,
            receivedOn: true
          }
        }),
        this.prismaClient.expense.findMany({
          where: {
            userId,
            currency,
            cancelledAt: null,
            OR: [
              { dueDate: { gte: from, lte: to } },
              { dueDate: { lt: from }, settledOn: null }
            ]
          },
          select: {
            amount: true,
            settledAmount: true,
            dueDate: true,
            cancelledAt: true
          }
        }),
        this.prismaClient.expensePayment.findMany({
          where: {
            userId,
            voidedAt: null,
            paidOn: { gte: from, lte: to },
            expense: { currency }
          },
          select: {
            amount: true,
            fees: true,
            paidOn: true
          }
        })
      ]);

    return {
      incomes: incomeRows.map((row) => ({
        amount: row.amount.toFixed(),
        receivedAmount: row.receivedAmount.toFixed(),
        expectedDate: row.expectedDate,
        receivedOn: row.receivedOn,
        cancelledAt: row.cancelledAt,
        category: row.category
      })),
      receipts: receiptRows.map((row) => ({
        amount: row.amount.toFixed(),
        receivedOn: row.receivedOn
      })),
      expenses: expenseRows.map((row) => ({
        amount: row.amount.toFixed(),
        settledAmount: row.settledAmount.toFixed(),
        dueDate: row.dueDate,
        cancelledAt: row.cancelledAt
      })),
      payments: paymentRows.map((row) => ({
        amount: row.amount.toFixed(),
        fees: row.fees.toFixed(),
        paidOn: row.paidOn
      }))
    };
  }
}

export namespace FinanceIncomeRepository {
  export type IncomeListQuery = {
    userId: string;
    today: Date;
    page: number;
    pageSize: number;
    status?: IncomeStatusFilter;
    kind?: IncomeKind;
    category?: IncomeCategory;
    currency?: string;
    expectedFrom?: Date;
    expectedTo?: Date;
    search?: string;
  };
  export type AddIncomeParams = {
    userId: string;
    description: string;
    category: IncomeCategory;
    subcategory: string | null;
    amount: string;
    currency: string;
    expectedDate: Date;
    account: string | null;
    notes: string | null;
  };
  export type UpdateIncomeParams = Record<'id' | 'userId', string> & {
    description?: string;
    category?: IncomeCategory;
    subcategory?: string | null;
    amount?: string;
    expectedDate?: Date;
    account?: string | null;
    notes?: string | null;
    cancelled?: boolean;
  };
  export type ReceiveIncomeParams = Record<'id' | 'userId', string> & {
    amount?: string;
    receivedOn: Date;
    notes?: string | null;
    today: Date;
  };
  export type VoidReceiptParams = Record<
    'userId' | 'incomeId' | 'receiptId',
    string
  > &
    Record<'today', Date>;
  export type IncomeWrite =
    | { outcome: 'written' }
    | { outcome: 'not-found' }
    | { outcome: 'imprecise-amount'; field: string }
    | { outcome: 'amount-below-received' }
    | { outcome: 'has-receipt' }
    | { outcome: 'managed-by-origin' }
    | { outcome: 'origin-cancelled' };
  export type ReceiveWrite =
    | { outcome: 'written'; income: IncomeEntry }
    | { outcome: 'not-found' }
    | { outcome: 'cancelled' }
    | { outcome: 'already-received' }
    | { outcome: 'imprecise-amount'; field: string }
    | { outcome: 'exceeds-outstanding' };
  export type VoidReceiptWrite =
    { outcome: 'written'; income: IncomeEntry } | { outcome: 'not-found' };
  export type RecurringListQuery = {
    userId: string;
    today: Date;
    page: number;
    pageSize: number;
    currency?: string;
    status?: RecurringIncomeStatus;
  };
  export type AddRecurringParams = {
    userId: string;
    description: string;
    category: IncomeCategory;
    subcategory: string | null;
    amount: string;
    isVariable: boolean;
    currency: string;
    frequency: RecurrenceFrequency;
    startDate: Date;
    endDate: Date | null;
    account: string | null;
    notes: string | null;
    through: Date;
  };
  export type UpdateRecurringParams = Record<'id' | 'userId', string> & {
    description?: string;
    category?: IncomeCategory;
    subcategory?: string | null;
    amount?: string;
    isVariable?: boolean;
    endDate?: Date | null;
    account?: string | null;
    notes?: string | null;
    effectiveFrom: Date;
    through: Date;
    earliestEnd: Date;
  };
  export type CancelRecurringParams = Record<'id' | 'userId', string> &
    Record<'effectiveFrom' | 'through', Date>;
  export type RecurringWrite =
    | { outcome: 'written' }
    | { outcome: 'not-found' }
    | { outcome: 'cancelled' }
    | { outcome: 'imprecise-amount'; field: string }
    | { outcome: 'end-before-start' }
    | { outcome: 'end-before-today' }
    | { outcome: 'end-before-received-occurrence' }
    | { outcome: 'has-receipts' }
    | { outcome: 'effective-after-horizon'; latestEffectiveFrom: string };
}
