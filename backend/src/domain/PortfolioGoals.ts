import type { Prisma } from '@prisma/client';

import { parseCalendarDay } from './CalendarDay';
import type { QuoteLookup } from './MarketDataProvider';
import type { PortfolioGoal } from './models';
import type { CurrencyIncome } from './PortfolioIncome';
import { truncateToColumnScale, ValuationDecimal } from './PositionValuation';

export type PortfolioGoalProgress = PortfolioGoal & {
  currentAmount?: string;
  remainingAmount?: string;
  progress?: string;
  isAchieved?: boolean;
  monthsRemaining?: number;
  requiredMonthlyContribution?: string;
};

export type GoalSimulationParams = {
  currentAmount: string;
  targetAmount: string;
  monthlyContribution: string;
  expectedAnnualReturn?: string | null;
  maxMonths?: number;
};

export type GoalSimulationResult = {
  achievable: boolean;
  monthsToGoal: number | null;
  projectedAmount: string;
  totalContributed: string;
  totalGrowth: string;
  expectedAnnualReturn: string;
};

const ZERO = new ValuationDecimal(0);
const ONE = new ValuationDecimal(1);
const TWELVE = new ValuationDecimal(12);
const ONE_TWELFTH = ONE.div(TWELVE);
const DEFAULT_MAX_MONTHS = 1200;

const monthsBetween = (from: Date, to: Date) => {
  const yearDiff = to.getUTCFullYear() - from.getUTCFullYear();
  const monthDiff = to.getUTCMonth() - from.getUTCMonth();
  const dayAdjustment = to.getUTCDate() > from.getUTCDate() ? 1 : 0;

  return Math.max(0, yearDiff * 12 + monthDiff + dayAdjustment);
};

const monthlyRateOf = (expectedAnnualReturn: string | null | undefined) => {
  if (expectedAnnualReturn === null || expectedAnnualReturn === undefined)
    return ZERO;

  const annual = new ValuationDecimal(expectedAnnualReturn);

  if (annual.lte(ZERO)) return ZERO;

  return ONE.add(annual).pow(ONE_TWELFTH).sub(ONE);
};

const requiredMonthlyContributionOf = (
  current: Prisma.Decimal,
  target: Prisma.Decimal,
  monthsRemaining: number,
  expectedAnnualReturn: string | null | undefined
): string => {
  const monthlyRate = monthlyRateOf(expectedAnnualReturn);

  if (monthlyRate.isZero())
    return truncateToColumnScale(
      target.sub(current).div(monthsRemaining)
    ).toFixed();

  const growthFactor = ONE.add(monthlyRate).pow(monthsRemaining);
  const gapAtMaturity = ValuationDecimal.max(
    ZERO,
    target.sub(current.mul(growthFactor))
  );

  if (gapAtMaturity.isZero()) return '0';

  return truncateToColumnScale(
    gapAtMaturity.mul(monthlyRate).div(growthFactor.sub(ONE))
  ).toFixed();
};

export const simulateGoalProjection = (
  params: GoalSimulationParams
): GoalSimulationResult => {
  const current = new ValuationDecimal(params.currentAmount);
  const target = new ValuationDecimal(params.targetAmount);
  const contribution = new ValuationDecimal(params.monthlyContribution);
  const annualReturn =
    params.expectedAnnualReturn === null ||
    params.expectedAnnualReturn === undefined
      ? ZERO
      : new ValuationDecimal(params.expectedAnnualReturn);
  const expectedAnnualReturn = truncateToColumnScale(annualReturn).toFixed();
  const monthlyRate = monthlyRateOf(params.expectedAnnualReturn);
  const maxMonths = Math.max(
    0,
    Math.floor(params.maxMonths ?? DEFAULT_MAX_MONTHS)
  );

  if (current.gte(target))
    return {
      achievable: true,
      monthsToGoal: 0,
      projectedAmount: truncateToColumnScale(current).toFixed(),
      totalContributed: '0',
      totalGrowth: '0',
      expectedAnnualReturn
    };

  if (contribution.lte(ZERO) && (monthlyRate.lte(ZERO) || current.lte(ZERO)))
    return {
      achievable: false,
      monthsToGoal: null,
      projectedAmount: truncateToColumnScale(current).toFixed(),
      totalContributed: '0',
      totalGrowth: '0',
      expectedAnnualReturn
    };

  const monthlyFactor = ONE.add(monthlyRate);
  let balance = current;

  for (let month = 1; month <= maxMonths; month += 1) {
    balance = balance.mul(monthlyFactor).add(contribution);

    if (balance.gte(target)) {
      const contributed = contribution.mul(month);
      const growth = ValuationDecimal.max(
        ZERO,
        balance.sub(current).sub(contributed)
      );

      return {
        achievable: true,
        monthsToGoal: month,
        projectedAmount: truncateToColumnScale(balance).toFixed(),
        totalContributed: truncateToColumnScale(contributed).toFixed(),
        totalGrowth: truncateToColumnScale(growth).toFixed(),
        expectedAnnualReturn
      };
    }
  }

  const contributed = contribution.mul(maxMonths);
  const growth = ValuationDecimal.max(
    ZERO,
    balance.sub(current).sub(contributed)
  );

  return {
    achievable: false,
    monthsToGoal: null,
    projectedAmount: truncateToColumnScale(balance).toFixed(),
    totalContributed: truncateToColumnScale(contributed).toFixed(),
    totalGrowth: truncateToColumnScale(growth).toFixed(),
    expectedAnnualReturn
  };
};

export const evaluatePortfolioGoals = (params: {
  goals: ReadonlyArray<PortfolioGoal>;
  baseCurrency: string;
  totalValue?: string;
  incomeByCurrency: ReadonlyArray<CurrencyIncome>;
  exchangeRates?: ReadonlyMap<string, QuoteLookup>;
  today: Date;
}): Array<PortfolioGoalProgress> => {
  const {
    goals,
    baseCurrency,
    totalValue,
    incomeByCurrency,
    exchangeRates,
    today
  } = params;
  const incomeMap = new Map(
    incomeByCurrency.map((entry) => [entry.currency, entry.trailingTotal])
  );

  return goals.map((goal) => {
    let current: Prisma.Decimal | null = null;

    if (goal.kind === 'NET_VALUE') {
      if (totalValue !== undefined) {
        if (goal.currency === baseCurrency) {
          current = new ValuationDecimal(totalValue);
        } else {
          const lookup = exchangeRates?.get(goal.currency);

          if (lookup?.outcome === 'quoted') {
            const rate = new ValuationDecimal(lookup.quote.price);

            if (rate.gt(ZERO))
              current = truncateToColumnScale(
                new ValuationDecimal(totalValue).div(rate)
              );
          }
        }
      }
    } else {
      const trailing = incomeMap.get(goal.currency) ?? '0';

      current = truncateToColumnScale(
        new ValuationDecimal(trailing).div(TWELVE)
      );
    }

    const targetDate =
      goal.targetDate === null ? null : parseCalendarDay(goal.targetDate);
    const monthsRemaining =
      targetDate === null ? undefined : monthsBetween(today, targetDate);

    if (current === null)
      return {
        ...goal,
        ...(monthsRemaining !== undefined && { monthsRemaining })
      };

    const target = new ValuationDecimal(goal.targetAmount);
    const remaining = ValuationDecimal.max(ZERO, target.sub(current));
    const progress = target.isZero()
      ? ZERO
      : truncateToColumnScale(current.div(target));
    const isAchieved = current.gte(target);
    const requiredMonthlyContribution =
      monthsRemaining !== undefined && monthsRemaining > 0 && remaining.gt(ZERO)
        ? requiredMonthlyContributionOf(
            current,
            target,
            monthsRemaining,
            goal.expectedAnnualReturn
          )
        : undefined;

    return {
      ...goal,
      currentAmount: truncateToColumnScale(current).toFixed(),
      remainingAmount: truncateToColumnScale(remaining).toFixed(),
      progress: progress.toFixed(),
      isAchieved,
      ...(monthsRemaining !== undefined && { monthsRemaining }),
      ...(requiredMonthlyContribution !== undefined && {
        requiredMonthlyContribution
      })
    };
  });
};
