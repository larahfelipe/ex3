import type { PortfolioGoal as PortfolioGoalRow, Prisma } from '@prisma/client';

import { formatCalendarDay, parseCalendarDay } from '@/domain/CalendarDay';
import type { PortfolioGoal, PortfolioGoalKind } from '@/domain/models';

import { PrismaClient } from './PrismaClient';

const toGoal = ({
  targetAmount,
  targetDate,
  expectedAnnualReturn,
  ...row
}: PortfolioGoalRow): PortfolioGoal => ({
  ...row,
  targetAmount: targetAmount.toFixed(),
  targetDate: targetDate === null ? null : formatCalendarDay(targetDate),
  expectedAnnualReturn:
    expectedAnnualReturn === null ? null : expectedAnnualReturn.toFixed()
});

export class PortfolioGoalRepository {
  private static INSTANCE: PortfolioGoalRepository;
  private prismaClient: PrismaClient;

  private constructor() {
    this.prismaClient = PrismaClient.getInstance();
  }

  static getInstance() {
    if (!PortfolioGoalRepository.INSTANCE)
      PortfolioGoalRepository.INSTANCE = new PortfolioGoalRepository();

    return PortfolioGoalRepository.INSTANCE;
  }

  async getAll(portfolioId: string): Promise<Array<PortfolioGoal>> {
    const rows = await this.prismaClient.portfolioGoal.findMany({
      where: { portfolioId },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }]
    });

    return rows.map(toGoal);
  }

  async getById(
    params: Record<'id' | 'userId', string>
  ): Promise<PortfolioGoal | null> {
    const row = await this.prismaClient.portfolioGoal.findFirst({
      where: { id: params.id, portfolio: { userId: params.userId } }
    });

    return row && toGoal(row);
  }

  async add(params: PortfolioGoalRepository.AddParams): Promise<PortfolioGoal> {
    const data: Prisma.PortfolioGoalUncheckedCreateInput = {
      portfolioId: params.portfolioId,
      name: params.name,
      kind: params.kind,
      targetAmount: params.targetAmount,
      currency: params.currency,
      targetDate:
        params.targetDate === null ? null : parseCalendarDay(params.targetDate),
      expectedAnnualReturn: params.expectedAnnualReturn
    };

    const row = await this.prismaClient.portfolioGoal.create({ data });

    return toGoal(row);
  }

  async update(
    params: PortfolioGoalRepository.UpdateParams
  ): Promise<PortfolioGoal | null> {
    const { id, userId, ...patch } = params;
    const existing = await this.prismaClient.portfolioGoal.findFirst({
      where: { id, portfolio: { userId } },
      select: { id: true }
    });

    if (!existing) return null;

    const data: Prisma.PortfolioGoalUncheckedUpdateInput = {
      ...(patch.name !== undefined && { name: patch.name }),
      ...(patch.kind !== undefined && { kind: patch.kind }),
      ...(patch.targetAmount !== undefined && {
        targetAmount: patch.targetAmount
      }),
      ...(patch.currency !== undefined && { currency: patch.currency }),
      ...(patch.targetDate !== undefined && {
        targetDate:
          patch.targetDate === null ? null : parseCalendarDay(patch.targetDate)
      }),
      ...(patch.expectedAnnualReturn !== undefined && {
        expectedAnnualReturn: patch.expectedAnnualReturn
      })
    };

    const row = await this.prismaClient.portfolioGoal.update({
      where: { id },
      data
    });

    return toGoal(row);
  }

  async delete(params: Record<'id' | 'userId', string>): Promise<boolean> {
    const { count } = await this.prismaClient.portfolioGoal.deleteMany({
      where: { id: params.id, portfolio: { userId: params.userId } }
    });

    return count > 0;
  }
}

namespace PortfolioGoalRepository {
  export type AddParams = {
    portfolioId: string;
    name: string;
    kind: PortfolioGoalKind;
    targetAmount: string;
    currency: string;
    targetDate: string | null;
    expectedAnnualReturn: string | null;
  };
  export type UpdateParams = Record<'id' | 'userId', string> &
    Partial<Omit<AddParams, 'portfolioId'>>;
}
