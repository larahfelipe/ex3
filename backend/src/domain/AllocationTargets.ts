import type { Prisma } from '@prisma/client';

import { minorUnitsOf } from './FinanceMoney';
import type {
  AllocationTarget,
  AssetAllocationTarget,
  Instrument
} from './models';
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

/**
 * An asset's target is its share of its class, so `classAllocation`, `gap`,
 * `gapValue` and `tolerance` are measured against the class's value, while
 * `allocation` stays the asset's share of the whole portfolio.
 * `portfolioTarget` is the share of the portfolio the two plans give it.
 */
export type AssetTargetComparison = Pick<Instrument, 'type'> &
  Record<'symbol' | 'name' | 'target', string> &
  Partial<
    Record<
      | 'tolerance'
      | 'marketValue'
      | 'allocation'
      | 'classAllocation'
      | 'gap'
      | 'gapValue'
      | 'portfolioTarget',
      string
    >
  > &
  Partial<Record<'isOutsideBand', boolean>>;

export type AssetTargetClass = Pick<Instrument, 'type'> &
  Record<'targetSum', string> &
  Record<'addsUpToWhole', boolean>;

export type AssetTargetPlan = Record<
  'assetTargets',
  Array<AssetTargetComparison>
> &
  Record<'assetTargetClasses', Array<AssetTargetClass>>;

export type ContributionShare = Pick<AllocationTarget, 'type'> &
  Record<'target', string> &
  Partial<
    Record<
      'marketValue' | 'contribution' | 'marketValueAfter' | 'allocationAfter',
      string
    >
  >;

export type AssetContributionShare = Pick<Instrument, 'type'> &
  Record<'symbol' | 'name' | 'target', string> &
  Partial<
    Record<
      | 'marketValue'
      | 'contribution'
      | 'marketValueAfter'
      | 'allocationAfter'
      | 'classAllocationAfter',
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

const typeOrder = <Item extends Pick<Instrument, 'type'>>(a: Item, b: Item) =>
  a.type === b.type ? 0 : a.type < b.type ? -1 : 1;

/** Sums each class's asset targets, in class code order. */
export const sumAssetTargetsByClass = (
  targets: ReadonlyArray<Pick<Instrument, 'type'> & Record<'share', string>>
): Array<AssetTargetClass> =>
  [...Map.groupBy(targets, ({ type }) => type)]
    .map(([type, members]) => {
      const targetSum = sumOf(
        members.map(({ share }) => new ValuationDecimal(share))
      );

      return {
        type,
        targetSum: targetSum.toFixed(),
        addsUpToWhole: targetSum.eq(1)
      };
    })
    .toSorted(typeOrder);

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

/**
 * Compares each class that has asset targets with them: every asset of the
 * class, held or targeted, against its share of the class's value. A held asset
 * of a planned class left out of the plan counts as a target of `0`; the assets
 * of a class without asset targets are not compared.
 */
export const compareWithAssetTargets = (
  { totalValue, byAsset, byType }: PortfolioAllocation,
  targets: ReadonlyArray<
    AssetAllocationTarget &
      Pick<Instrument, 'type'> &
      Partial<Record<'name', string>>
  >,
  classTargets: ReadonlyArray<AllocationTarget> = []
): AssetTargetPlan => {
  const assetTargetClasses = sumAssetTargetsByClass(targets);
  const portfolioTotal =
    totalValue === undefined ? undefined : new ValuationDecimal(totalValue);
  const classShareOf = new Map(
    classTargets.map(({ type, share }) => [type, share])
  );

  const assetTargets = assetTargetClasses.flatMap(({ type }) => {
    const classGroup = byType.find((group) => group.type === type);
    const classValue =
      classGroup === undefined ? NO_SHARE : classGroup.marketValue;
    const classTotal =
      classValue === undefined ? undefined : new ValuationDecimal(classValue);
    const heldAssets = byAsset.filter((asset) => asset.type === type);
    const typedTargets = targets.filter((target) => target.type === type);

    const comparison = compareGroupedTargets({
      totalValue: classValue,
      groups: heldAssets.map(({ symbol, name, marketValue }) => ({
        symbol,
        name,
        ...(marketValue !== undefined && { marketValue }),
        ...(marketValue !== undefined &&
          classTotal !== undefined &&
          !classTotal.isZero() && {
            allocation: truncateToColumnScale(
              new ValuationDecimal(marketValue).div(classTotal)
            ).toFixed()
          })
      })),
      targets: typedTargets,
      groupKeyOf: ({ symbol }) => symbol,
      targetKeyOf: ({ symbol }) => symbol,
      identityOf: (symbol, group, entry) => ({
        symbol,
        name: group?.name ?? entry?.name ?? symbol
      })
    });

    return comparison.map(({ allocation: classAllocation, ...item }) => {
      const held = heldAssets.find(({ symbol }) => symbol === item.symbol);
      const allocation =
        held === undefined
          ? portfolioTotal !== undefined && !portfolioTotal.isZero()
            ? NO_SHARE
            : undefined
          : held.allocation;

      return {
        ...item,
        type,
        ...(classAllocation !== undefined && { classAllocation }),
        ...(allocation !== undefined && { allocation }),
        ...(classTargets.length > 0 && {
          portfolioTarget: truncateToColumnScale(
            new ValuationDecimal(classShareOf.get(type) ?? NO_SHARE).mul(
              item.target
            )
          ).toFixed()
        })
      };
    });
  });

  return { assetTargets, assetTargetClasses };
};

const largestRemaindersFirst =
  (
    exact: ReadonlyArray<Prisma.Decimal>,
    truncated: ReadonlyArray<Prisma.Decimal>
  ) =>
  (a: number, b: number) =>
    exact[b].sub(truncated[b]).cmp(exact[a].sub(truncated[a])) || a - b;

/**
 * Splits `amount` across the items in proportion to what each lacks of its
 * target of `baseValue + amount`. The targets add up to 1, so a positive amount
 * always finds a shortfall; a zero amount gives every item nothing.
 */
const splitAcrossItems = <
  Item extends Record<'target', string> & Partial<Record<'marketValue', string>>
>(
  items: ReadonlyArray<Item>,
  baseCurrency: string,
  baseValue: string | undefined,
  amount: string
) => {
  const valued = items.flatMap((item) =>
    item.marketValue === undefined
      ? []
      : [{ ...item, marketValue: item.marketValue }]
  );

  if (baseValue === undefined || valued.length < items.length)
    return { totalValueAfter: undefined, parts: null };

  const contribution = new ValuationDecimal(amount);
  const totalValueAfter = new ValuationDecimal(baseValue).add(contribution);
  const shortfalls = valued.map(({ target, marketValue }) =>
    ValuationDecimal.max(
      0,
      new ValuationDecimal(target).mul(totalValueAfter).sub(marketValue)
    )
  );
  const totalShortfall = sumOf(shortfalls);
  const minorUnits = minorUnitsOf(baseCurrency);
  const minorUnit = new ValuationDecimal(10).pow(-minorUnits);

  if (!contribution.isZero() && totalShortfall.isZero())
    throw new Error('A positive amount found no item below its target');

  const exact = shortfalls.map((shortfall) =>
    contribution.isZero()
      ? contribution
      : contribution.mul(shortfall).div(totalShortfall)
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
      ...(!totalValueAfter.isZero() && {
        allocationAfter: truncateToColumnScale(
          marketValueAfter.div(totalValueAfter)
        ).toFixed()
      })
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

/**
 * Splits an amount in two levels: across the classes by the class targets, then
 * each class's part across its assets by their targets within the class. A
 * class without asset targets keeps its part whole, in `byType` only.
 */
export const splitContributionByAsset = (
  classComparison: ReadonlyArray<TargetComparison>,
  assetComparison: ReadonlyArray<AssetTargetComparison>,
  allocation: Pick<PortfolioAllocation, 'baseCurrency' | 'totalValue'>,
  amount: string
): ContributionSplit => {
  const { baseCurrency } = allocation;
  const assets = assetComparison.map(
    ({ symbol, name, type, target, marketValue }) => ({
      symbol,
      name,
      type,
      target,
      ...(marketValue !== undefined && { marketValue })
    })
  );
  const classSplit = splitContribution(classComparison, allocation, amount);

  if (classSplit.totalValueAfter === undefined)
    return { ...classSplit, byAsset: assets };

  const totalValueAfter = new ValuationDecimal(classSplit.totalValueAfter);
  const byAsset = classSplit.byType.flatMap(
    ({ type, marketValue, contribution }) => {
      const classAssets = assets.filter((asset) => asset.type === type);

      if (classAssets.length === 0) return [];

      const { parts } = splitAcrossItems(
        classAssets,
        baseCurrency,
        marketValue,
        contribution ?? NO_SHARE
      );

      return (parts ?? []).map(
        ({ allocationAfter: classAllocationAfter, ...part }) => ({
          ...part,
          allocationAfter: truncateToColumnScale(
            new ValuationDecimal(part.marketValueAfter).div(totalValueAfter)
          ).toFixed(),
          ...(classAllocationAfter !== undefined && { classAllocationAfter })
        })
      );
    }
  );

  return { ...classSplit, byAsset };
};
