import { PortfolioMessages } from '@/config/Constants';
import type { MarketDataProvider } from '@/domain/MarketDataProvider';
import type { PortfolioGoal, PortfolioGoalKind } from '@/domain/models';
import {
  evaluatePortfolioGoals,
  simulateGoalProjection,
  type GoalSimulationResult,
  type PortfolioGoalProgress
} from '@/domain/PortfolioGoals';
import { summarizeIncome } from '@/domain/PortfolioIncome';
import { summarizePortfolio } from '@/domain/PortfolioValuation';
import { NotFoundError, ValidationError } from '@/errors';
import type {
  AssetRepository,
  PortfolioGoalRepository,
  PortfolioRepository,
  TransactionRepository
} from '@/infra/database';
import type { GetEconomicSeriesService } from '@/services/market-data';

import { requireOwnedPortfolio } from '../PortfolioAccess';
import { quoteHoldings, readPortfolioHoldings } from './QuotedHoldings';

export class PortfolioGoalService {
  private static INSTANCE: PortfolioGoalService;
  private readonly goalRepository: PortfolioGoalRepository;
  private readonly portfolioRepository: PortfolioRepository;
  private readonly assetRepository: AssetRepository;
  private readonly transactionRepository: TransactionRepository;
  private readonly marketDataProvider: MarketDataProvider;
  private readonly getEconomicSeriesService: GetEconomicSeriesService;
  private readonly now: () => Date;

  private constructor(
    goalRepository: PortfolioGoalRepository,
    portfolioRepository: PortfolioRepository,
    assetRepository: AssetRepository,
    transactionRepository: TransactionRepository,
    marketDataProvider: MarketDataProvider,
    getEconomicSeriesService: GetEconomicSeriesService,
    now: () => Date
  ) {
    this.goalRepository = goalRepository;
    this.portfolioRepository = portfolioRepository;
    this.assetRepository = assetRepository;
    this.transactionRepository = transactionRepository;
    this.marketDataProvider = marketDataProvider;
    this.getEconomicSeriesService = getEconomicSeriesService;
    this.now = now;
  }

  static getInstance(
    goalRepository: PortfolioGoalRepository,
    portfolioRepository: PortfolioRepository,
    assetRepository: AssetRepository,
    transactionRepository: TransactionRepository,
    marketDataProvider: MarketDataProvider,
    getEconomicSeriesService: GetEconomicSeriesService,
    now: () => Date = () => new Date()
  ) {
    if (!PortfolioGoalService.INSTANCE)
      PortfolioGoalService.INSTANCE = new PortfolioGoalService(
        goalRepository,
        portfolioRepository,
        assetRepository,
        transactionRepository,
        marketDataProvider,
        getEconomicSeriesService,
        now
      );

    return PortfolioGoalService.INSTANCE;
  }

  private async evaluateForPortfolio(
    userId: string,
    portfolioId: string,
    goals: ReadonlyArray<PortfolioGoal>
  ): Promise<Array<PortfolioGoalProgress>> {
    const now = this.now();
    const holdings = await readPortfolioHoldings(
      this.assetRepository,
      this.portfolioRepository,
      { userId, portfolioId }
    );
    const [quoted, ledger] = await Promise.all([
      quoteHoldings(this.marketDataProvider, holdings, {
        economicSeriesService: this.getEconomicSeriesService,
        now
      }),
      this.transactionRepository.getLedgerUpTo({ portfolioId, to: now })
    ]);
    const extraGoalCurrencies = [
      ...new Set(
        goals
          .filter(
            (goal) =>
              goal.kind === 'NET_VALUE' &&
              goal.currency !== holdings.baseCurrency &&
              !quoted.exchangeRates.has(goal.currency)
          )
          .map(({ currency }) => currency)
      )
    ];
    const exchangeRates = new Map(quoted.exchangeRates);

    if (extraGoalCurrencies.length > 0) {
      const extraRates = await this.marketDataProvider.getExchangeRates(
        extraGoalCurrencies,
        holdings.baseCurrency
      );

      for (const [code, lookup] of extraRates) exchangeRates.set(code, lookup);
    }

    const overview = summarizePortfolio(quoted);
    const income = summarizeIncome(ledger, holdings.baseCurrency, now);

    return evaluatePortfolioGoals({
      goals,
      baseCurrency: holdings.baseCurrency,
      totalValue: overview.totalValue,
      incomeByCurrency: income.byCurrency,
      exchangeRates,
      today: now
    });
  }

  async getAll({
    userId,
    portfolioId
  }: Record<'userId' | 'portfolioId', string>): Promise<{
    goals: Array<PortfolioGoalProgress>;
  }> {
    await requireOwnedPortfolio(this.portfolioRepository, {
      userId,
      portfolioId
    });
    const goals = await this.goalRepository.getAll(portfolioId);

    return {
      goals: await this.evaluateForPortfolio(userId, portfolioId, goals)
    };
  }

  async simulate(params: {
    userId: string;
    goalId?: string;
    monthlyContribution: string;
    expectedAnnualReturn?: string;
    currentAmount?: string;
    targetAmount?: string;
  }): Promise<
    GoalSimulationResult & {
      currentAmount: string;
      targetAmount: string;
      monthlyContribution: string;
      goalId?: string;
      currency?: string;
    }
  > {
    let goal: PortfolioGoal | null = null;
    let currentAmount = params.currentAmount;
    let targetAmount = params.targetAmount;
    let expectedAnnualReturn = params.expectedAnnualReturn;

    if (params.goalId !== undefined) {
      goal = await this.goalRepository.getById({
        id: params.goalId,
        userId: params.userId
      });

      if (!goal) throw new NotFoundError(PortfolioMessages.GOAL_NOT_FOUND);

      targetAmount ??= goal.targetAmount;
      expectedAnnualReturn ??= goal.expectedAnnualReturn ?? '0';

      if (currentAmount === undefined) {
        const [evaluated] = await this.evaluateForPortfolio(
          params.userId,
          goal.portfolioId,
          [goal]
        );

        currentAmount = evaluated?.currentAmount ?? '0';
      }
    }

    if (targetAmount === undefined)
      throw new ValidationError(
        'Target amount is required when goalId is not provided'
      );

    const resolvedCurrent = currentAmount ?? '0';
    const projection = simulateGoalProjection({
      currentAmount: resolvedCurrent,
      targetAmount,
      monthlyContribution: params.monthlyContribution,
      expectedAnnualReturn: expectedAnnualReturn ?? '0'
    });

    return {
      ...projection,
      currentAmount: resolvedCurrent,
      targetAmount,
      monthlyContribution: params.monthlyContribution,
      ...(goal !== null && { goalId: goal.id, currency: goal.currency })
    };
  }

  async create(params: {
    userId: string;
    portfolioId: string;
    name: string;
    kind: PortfolioGoalKind;
    targetAmount: string;
    currency: string;
    targetDate?: string | null;
    expectedAnnualReturn?: string | null;
  }): Promise<{ goal: PortfolioGoal; message: string }> {
    const { userId, portfolioId, targetDate, expectedAnnualReturn, ...rest } =
      params;

    await requireOwnedPortfolio(this.portfolioRepository, {
      userId,
      portfolioId
    });

    const goal = await this.goalRepository.add({
      portfolioId,
      ...rest,
      targetDate: targetDate ?? null,
      expectedAnnualReturn: expectedAnnualReturn ?? null
    });

    return { goal, message: PortfolioMessages.GOAL_CREATED };
  }

  async update(params: {
    userId: string;
    id: string;
    name?: string;
    kind?: PortfolioGoalKind;
    targetAmount?: string;
    currency?: string;
    targetDate?: string | null;
    expectedAnnualReturn?: string | null;
  }): Promise<{ goal: PortfolioGoal; message: string }> {
    const goal = await this.goalRepository.update(params);

    if (!goal) throw new NotFoundError(PortfolioMessages.GOAL_NOT_FOUND);

    return { goal, message: PortfolioMessages.GOAL_UPDATED };
  }

  async delete(
    params: Record<'userId' | 'id', string>
  ): Promise<{ message: string }> {
    const deleted = await this.goalRepository.delete(params);

    if (!deleted) throw new NotFoundError(PortfolioMessages.GOAL_NOT_FOUND);

    return { message: PortfolioMessages.GOAL_DELETED };
  }
}
