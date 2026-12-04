import type { Prisma } from '@prisma/client';

import { minorUnitsOf } from './FinanceMoney';
import type { AllocationTarget, AssetAllocationTarget } from './models';
import type { PortfolioAllocation } from './PortfolioValuation';
import { truncateToColumnScale, ValuationDecimal } from './PositionValuation';

export const TARGET_SHARE_DECIMALS = 4;

export type TargetComparison = Pick<AllocationTarget, 'type'> &
  Record<'target', string> &
  Partial<
    Record<
      'tolerance' | 'marketValue' | 'allocation' | 'gap' | 'gapValue',
      string
    >
  > &
  Partial<Record<'isOutsideBand', boolean>>;

export type AssetTargetComparison = Record<
  'symbol' | 'name' | 'target',
  string
> &
  Partial<
    Record<
      'tolerance' | 'marketValue' | 'allocation' | 'gap' | 'gapValue',
      string
    >
  > &
  Partial<Record<'isOutsideBand', boolean>>;

export type ContributionShare = Pick<AllocationTarget, 'type'> &
  Record<'target', string> &
  Partial<
    Record<
      'marketValue' | 'contribution' | 'marketValueAfter' | 'allocationAfter',
      string
    >
  >;

export type AssetContributionShare = Record<
  'symbol' | 'name' | 'target',
  string
> &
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
  Record<'byType', Array<ContributionShare>> &
  Partial<Record<'byAsset', Array<AssetContributionShare>>>;

const NO_SHARE = '0';

const sumOf = (values: ReadonlyArray<Prisma.Decimal>) =>
  values.reduce((sum, value) => sum.add(value), new ValuationDecimal(0));

export const addsUpToWhole = (shares: ReadonlyArray<string>) =>
  sumOf(shares.map((share) => new ValuationDecimal(share))).eq(1);

const bandStateOf = (
  gap: Prisma.Decimal,
  tolerance: string | null | undefined
) =>
  tolerance !== null && tolerance !== undefined
    ? {
        tolerance,
        isOutsideBand: gap.abs().gt(new ValuationDecimal(tolerance))
      }
    : {};

type TargetGroupEntry = {
  marketValue?: string;
  allocation?: string;
};

type TargetPlanEntry = {
  share: string;
  tolerance?: string | null;
};

type TargetComparisonMetrics = Record<'target', string> &
  Partial<
    Record<
      'tolerance' | 'marketValue' | 'allocation' | 'gap' | 'gapValue',
      string
    >
  > &
  Partial<Record<'isOutsideBand', boolean>>;

const compareGroupedTargets = <
  Key extends string,
  Group extends TargetGroupEntry,
  Target extends TargetPlanEntry,
  Identity extends Record<string, string>
>(params: {
  totalValue: string | undefined;
  groups: ReadonlyArray<Group>;
  targets: ReadonlyArray<Target>;
  groupKeyOf: (group: Group) => Key;
  targetKeyOf: (target: Target) => Key;
  identityOf: (
    key: Key,
    group: Group | undefined,
    target: Target | undefined
  ) => Identity;
}): Array<Identity & TargetComparisonMetrics> => {
  const { totalValue, groups, targets, groupKeyOf, targetKeyOf, identityOf } =
    params;
  const targetOf = new Map(
    targets.map((target) => [targetKeyOf(target), target])
  );
  const groupOf = new Map(groups.map((group) => [groupKeyOf(group), group]));
  const keys = [...new Set([...groupOf.keys(), ...targetOf.keys()])].toSorted();
  const total =
    totalValue === undefined ? undefined : new ValuationDecimal(totalValue);
  const sharesExist = total !== undefined && !total.isZero();

  return keys.map((key) => {
    const entry = targetOf.get(key);
    const group = groupOf.get(key);
    const identity = identityOf(key, group, entry);
    const target = entry?.share ?? NO_SHARE;
    const tolerance = entry?.tolerance ?? undefined;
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
        ...identity,
        target,
        ...(tolerance !== undefined && { tolerance }),
        ...(marketValue !== undefined && { marketValue })
      };

    const targetShare = new ValuationDecimal(target);
    const gap = targetShare.sub(allocation);

    return {
      ...identity,
      target,
      marketValue,
      allocation,
      gap: gap.toFixed(),
      gapValue: truncateToColumnScale(
        targetShare.mul(total).sub(marketValue)
      ).toFixed(),
      ...bandStateOf(gap, tolerance)
    };
  });
};

export const compareWithTargets = (
  { totalValue, byType }: PortfolioAllocation,
  targets: ReadonlyArray<AllocationTarget>
): Array<TargetComparison> =>
  compareGroupedTargets({
    totalValue,
    groups: byType,
    targets,
    groupKeyOf: ({ type }) => type,
    targetKeyOf: ({ type }) => type,
    identityOf: (type) => ({ type })
  });

export const compareWithAssetTargets = (
  { totalValue, byAsset }: PortfolioAllocation,
  targets: ReadonlyArray<
    AssetAllocationTarget & Partial<Record<'name', string>>
  >
): Array<AssetTargetComparison> =>
  compareGroupedTargets({
    totalValue,
    groups: byAsset,
    targets,
    groupKeyOf: ({ symbol }) => symbol,
    targetKeyOf: ({ symbol }) => symbol,
    identityOf: (symbol, group, entry) => ({
      symbol,
      name: group?.name ?? entry?.name ?? symbol
    })
  });

const largestRemaindersFirst =
  (
    exact: ReadonlyArray<Prisma.Decimal>,
    truncated: ReadonlyArray<Prisma.Decimal>
  ) =>
  (a: number, b: number) =>
    exact[b].sub(truncated[b]).cmp(exact[a].sub(truncated[a])) || a - b;

const splitAcrossItems = <
  Item extends Record<'target', string> & Partial<Record<'marketValue', string>>
>(
  items: ReadonlyArray<Item>,
  baseCurrency: string,
  totalValue: string | undefined,
  amount: string
) => {
  const valued = items.flatMap((item) =>
    item.marketValue === undefined
      ? []
      : [{ ...item, marketValue: item.marketValue }]
  );

  if (totalValue === undefined || valued.length < items.length)
    return { totalValueAfter: undefined, parts: null };

  const contribution = new ValuationDecimal(amount);
  const totalValueAfter = new ValuationDecimal(totalValue).add(contribution);
  const shortfalls = valued.map(({ target, marketValue }) =>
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

  const parts = valued.map((item, index) => {
    const part = roundedUp.has(index)
      ? truncated[index].add(minorUnit)
      : truncated[index];
    const marketValueAfter = part.add(item.marketValue);

    return {
      ...item,
      contribution: part.toFixed(),
      marketValueAfter: marketValueAfter.toFixed(),
      allocationAfter: truncateToColumnScale(
        marketValueAfter.div(totalValueAfter)
      ).toFixed()
    };
  });

  return { totalValueAfter: totalValueAfter.toFixed(), parts };
};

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
  const { totalValueAfter, parts } = splitAcrossItems(
    classes,
    baseCurrency,
    totalValue,
    amount
  );

  if (
    parts === null ||
    totalValue === undefined ||
    totalValueAfter === undefined
  )
    return { baseCurrency, amount, byType: classes };

  return {
    baseCurrency,
    amount,
    totalValue,
    totalValueAfter,
    byType: parts
  };
};

export const splitContributionByAsset = (
  comparison: ReadonlyArray<AssetTargetComparison>,
  {
    baseCurrency,
    totalValue
  }: Pick<PortfolioAllocation, 'baseCurrency' | 'totalValue'>,
  amount: string
): ContributionSplit => {
  const assets = comparison.map(({ symbol, name, target, marketValue }) => ({
    symbol,
    name,
    target,
    ...(marketValue !== undefined && { marketValue })
  }));
  const { totalValueAfter, parts } = splitAcrossItems(
    assets,
    baseCurrency,
    totalValue,
    amount
  );

  if (
    parts === null ||
    totalValue === undefined ||
    totalValueAfter === undefined
  )
    return { baseCurrency, amount, byType: [], byAsset: assets };

  return {
    baseCurrency,
    amount,
    totalValue,
    totalValueAfter,
    byType: [],
    byAsset: parts
  };
};
