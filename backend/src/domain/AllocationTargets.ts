import type { Prisma } from '@prisma/client';

import { minorUnitsOf } from './FinanceMoney';
import type { AllocationTarget } from './models';
import type { PortfolioAllocation } from './PortfolioValuation';
import { truncateToColumnScale, ValuationDecimal } from './PositionValuation';

export const TARGET_SHARE_DECIMALS = 4;

export type TargetComparison = Pick<AllocationTarget, 'type'> &
  Record<'target', string> &
  Partial<Record<'marketValue' | 'allocation' | 'gap' | 'gapValue', string>>;

export type ContributionShare = Pick<AllocationTarget, 'type'> &
  Record<'target', string> &
  Partial<
    Record<
      'marketValue' | 'contribution' | 'marketValueAfter' | 'allocationAfter',
      string
    >
  >;

export type ContributionSplit = Pick<
  PortfolioAllocation,
  'baseCurrency' | 'totalValue'
> &
  Record<'amount', string> &
  Partial<Record<'totalValueAfter', string>> &
  Record<'byType', Array<ContributionShare>>;

const NO_SHARE = '0';

const sumOf = (values: ReadonlyArray<Prisma.Decimal>) =>
  values.reduce((sum, value) => sum.add(value), new ValuationDecimal(0));

export const addsUpToWhole = (shares: ReadonlyArray<string>) =>
  sumOf(shares.map((share) => new ValuationDecimal(share))).eq(1);

export const compareWithTargets = (
  { totalValue, byType }: PortfolioAllocation,
  targets: ReadonlyArray<AllocationTarget>
): Array<TargetComparison> => {
  const targetOf = new Map(targets.map(({ type, share }) => [type, share]));
  const groupOf = new Map(byType.map((group) => [group.type, group]));
  const types = [
    ...new Set([...groupOf.keys(), ...targetOf.keys()])
  ].toSorted();
  const total =
    totalValue === undefined ? undefined : new ValuationDecimal(totalValue);
  const sharesExist = total !== undefined && !total.isZero();

  return types.map((type) => {
    const target = targetOf.get(type) ?? NO_SHARE;
    const group = groupOf.get(type);
    const marketValue = group === undefined ? NO_SHARE : group.marketValue;
    const allocation =
      group === undefined
        ? sharesExist
          ? NO_SHARE
          : undefined
        : group.allocation;

    if (
      total === undefined ||
      marketValue === undefined ||
      allocation === undefined
    )
      return {
        type,
        target,
        ...(marketValue !== undefined && { marketValue })
      };

    const targetShare = new ValuationDecimal(target);

    return {
      type,
      target,
      marketValue,
      allocation,
      gap: targetShare.sub(allocation).toFixed(),
      gapValue: truncateToColumnScale(
        targetShare.mul(total).sub(marketValue)
      ).toFixed()
    };
  });
};

const largestRemaindersFirst =
  (
    exact: ReadonlyArray<Prisma.Decimal>,
    truncated: ReadonlyArray<Prisma.Decimal>
  ) =>
  (a: number, b: number) =>
    exact[b].sub(truncated[b]).cmp(exact[a].sub(truncated[a])) || a - b;

export const splitContribution = (
  comparison: ReadonlyArray<TargetComparison>,
  {
    baseCurrency,
    totalValue
  }: Pick<PortfolioAllocation, 'baseCurrency' | 'totalValue'>,
  amount: string
): ContributionSplit => {
  const classes = comparison.map(({ type, target, marketValue }) => ({
    type,
    target,
    ...(marketValue !== undefined && { marketValue })
  }));
  const valuedClasses = classes.flatMap(({ marketValue, ...rest }) =>
    marketValue === undefined ? [] : [{ ...rest, marketValue }]
  );

  if (totalValue === undefined || valuedClasses.length < classes.length)
    return { baseCurrency, amount, byType: classes };

  const contribution = new ValuationDecimal(amount);
  const totalValueAfter = new ValuationDecimal(totalValue).add(contribution);
  const shortfalls = valuedClasses.map(({ target, marketValue }) =>
    ValuationDecimal.max(
      0,
      new ValuationDecimal(target).mul(totalValueAfter).sub(marketValue)
    )
  );
  const totalShortfall = sumOf(shortfalls);
  const minorUnits = minorUnitsOf(baseCurrency);
  const minorUnit = new ValuationDecimal(10).pow(-minorUnits);
  const exact = shortfalls.map((shortfall) =>
    contribution.mul(shortfall).div(totalShortfall)
  );
  const truncated = exact.map((part) =>
    part.toDecimalPlaces(minorUnits, ValuationDecimal.ROUND_DOWN)
  );
  const leftoverUnits = contribution
    .sub(sumOf(truncated))
    .div(minorUnit)
    .toNumber();
  const roundedUp = new Set(
    shortfalls
      .flatMap((shortfall, index) => (shortfall.gt(0) ? [index] : []))
      .toSorted(largestRemaindersFirst(exact, truncated))
      .slice(0, leftoverUnits)
  );

  return {
    baseCurrency,
    amount,
    totalValue,
    totalValueAfter: totalValueAfter.toFixed(),
    byType: valuedClasses.map(({ type, target, marketValue }, index) => {
      const part = roundedUp.has(index)
        ? truncated[index].add(minorUnit)
        : truncated[index];
      const marketValueAfter = part.add(marketValue);

      return {
        type,
        target,
        marketValue,
        contribution: part.toFixed(),
        marketValueAfter: marketValueAfter.toFixed(),
        allocationAfter: truncateToColumnScale(
          marketValueAfter.div(totalValueAfter)
        ).toFixed()
      };
    })
  };
};
