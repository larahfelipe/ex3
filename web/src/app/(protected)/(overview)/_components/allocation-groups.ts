import type {
  AssetTargetComparison,
  InstrumentType,
  PortfolioAllocation,
  TargetComparison
} from '@/app/api/v1/portfolio';
import { assetDetailRoute } from '@/common/constants';
import { DECIMAL_COLUMN, decimalOfUnits, unitsOf } from '@/lib/decimal';
import type { DecimalString } from '@/types';

export type AllocationView = 'asset' | 'type' | 'sector' | 'currency';

type AllocationColor = Record<'arc' | 'swatch', string>;

type TypeShare = PortfolioAllocation['byType'][number] &
  Partial<
    Pick<
      TargetComparison,
      'target' | 'tolerance' | 'gap' | 'gapValue' | 'isOutsideBand'
    >
  >;

type AssetClassContext = Partial<
  Pick<AssetTargetComparison, 'classAllocation' | 'portfolioTarget'>
> &
  Partial<Record<'classKey', InstrumentType>> &
  Partial<Record<'classLabel', string>> &
  Partial<Record<'isPlanned' | 'isHeld', boolean>>;

export type AllocationGroup = Omit<TypeShare, 'type'> &
  AssetClassContext &
  Record<'key' | 'label', string> &
  Partial<Record<'description' | 'href', string>> &
  Record<'color', AllocationColor>;

export type AssetClassSection = Record<'key', InstrumentType> &
  Record<'label', string> &
  Pick<AllocationGroup, 'marketValue' | 'allocation'> &
  Partial<Record<'classTarget' | 'targetSum', DecimalString>> &
  Record<'isPlanned' | 'addsUpToWhole', boolean> &
  Record<'groups', Array<AllocationGroup>>;

type GroupLabels = Record<'typeOf', (type: InstrumentType) => string> &
  Record<'currencyNameOf', (currency: string) => string> &
  Record<'noSector' | 'noCurrency', string>;

type Concentration = Record<'label', string> &
  Record<'share', DecimalString> &
  Partial<Record<'topShare', DecimalString>>;

export const ALLOCATION_VIEWS: AllocationView[] = [
  'asset',
  'type',
  'sector',
  'currency'
];

const UNKNOWN_GROUP_KEY = '-';

const ALLOCATION_COLORS: AllocationColor[] = [
  { arc: 'stroke-chart-1', swatch: 'bg-chart-1' },
  { arc: 'stroke-chart-2', swatch: 'bg-chart-2' },
  { arc: 'stroke-chart-3', swatch: 'bg-chart-3' },
  { arc: 'stroke-chart-4', swatch: 'bg-chart-4' },
  { arc: 'stroke-chart-5', swatch: 'bg-chart-5' },
  { arc: 'stroke-chart-6', swatch: 'bg-chart-6' },
  { arc: 'stroke-chart-7', swatch: 'bg-chart-7' },
  { arc: 'stroke-chart-8', swatch: 'bg-chart-8' },
  { arc: 'stroke-chart-9', swatch: 'bg-chart-9' },
  { arc: 'stroke-chart-10', swatch: 'bg-chart-10' }
];

const ALLOCATION_TAIL_COLOR: AllocationColor = {
  arc: 'stroke-muted-foreground',
  swatch: 'bg-muted-foreground'
};

export const TOP_POSITIONS_COUNT = 3;

const compareShareDescending = (
  { allocation: left }: Pick<AllocationGroup, 'allocation'>,
  { allocation: right }: Pick<AllocationGroup, 'allocation'>
) => {
  if (left === undefined) return right === undefined ? 0 : 1;
  if (right === undefined) return -1;

  return Number(right) - Number(left);
};

export const availableViewsOf = ({
  bySector,
  byCurrency
}: PortfolioAllocation): AllocationView[] =>
  ALLOCATION_VIEWS.filter(
    (view) =>
      (view !== 'sector' || bySector.some(({ sector }) => sector !== null)) &&
      (view !== 'currency' || byCurrency.length > 1)
  );

const groupsOf = (
  {
    byType,
    byAsset,
    bySector,
    byCurrency,
    targets,
    assetTargets
  }: PortfolioAllocation,
  view: AllocationView,
  labels: GroupLabels
): Array<Omit<AllocationGroup, 'color'>> => {
  switch (view) {
    case 'type': {
      const typeShares: Array<TypeShare> = targets ?? byType;

      return typeShares.map(({ type, ...share }) => ({
        key: type,
        label: labels.typeOf(type),
        ...share
      }));
    }
    case 'sector':
      return bySector.map(({ sector, ...share }) => ({
        key: sector ?? UNKNOWN_GROUP_KEY,
        label: sector ?? labels.noSector,
        ...share
      }));
    case 'currency':
      return byCurrency.map(({ currency, ...share }) => ({
        key: currency ?? UNKNOWN_GROUP_KEY,
        label: currency ?? labels.noCurrency,
        ...(currency !== null &&
          currency !== undefined && {
            description: labels.currencyNameOf(currency)
          }),
        ...share
      }));
    case 'asset': {
      if (assetTargets === undefined || assetTargets.length === 0)
        return byAsset.map(({ symbol, name, marketValue, allocation }) => ({
          key: symbol,
          label: symbol,
          description: name,
          href: assetDetailRoute(symbol),
          ...(marketValue !== undefined && { marketValue }),
          ...(allocation !== undefined && { allocation })
        }));

      const comparisonOf = new Map(
        assetTargets.map((comparison) => [comparison.symbol, comparison])
      );
      const heldSymbols = new Set(byAsset.map(({ symbol }) => symbol));
      const unheldTargets = assetTargets.filter(
        ({ symbol }) => !heldSymbols.has(symbol)
      );

      return [...byAsset, ...unheldTargets].map(
        ({ symbol, name, type, marketValue, allocation }) => {
          const comparison = comparisonOf.get(symbol);
          const isHeld = heldSymbols.has(symbol);
          const heldValue =
            marketValue ??
            (!isHeld && allocation !== undefined ? '0' : undefined);

          return {
            key: symbol,
            label: symbol,
            description: name,
            href: assetDetailRoute(symbol),
            classKey: type,
            classLabel: labels.typeOf(type),
            isPlanned: comparison !== undefined,
            isHeld,
            ...(heldValue !== undefined && { marketValue: heldValue }),
            ...(allocation !== undefined && { allocation }),
            ...(comparison !== undefined && {
              target: comparison.target,
              ...pickDefined(comparison, [
                'tolerance',
                'classAllocation',
                'gap',
                'gapValue',
                'portfolioTarget',
                'isOutsideBand'
              ])
            })
          };
        }
      );
    }
  }
};

const pickDefined = <Source extends object, Key extends keyof Source>(
  source: Source,
  keys: ReadonlyArray<Key>
) =>
  Object.fromEntries(
    keys.flatMap((key) =>
      source[key] === undefined ? [] : [[key, source[key]]]
    )
  ) as Partial<Pick<Source, Key>>;

const comparesAssetClasses = (
  { assetTargets }: PortfolioAllocation,
  view: AllocationView
) => view === 'asset' && assetTargets !== undefined && assetTargets.length > 0;

const classOrderOf = ({ byType }: PortfolioAllocation) => {
  const order = new Map(
    byType
      .toSorted((left, right) =>
        compareShareDescending(
          { allocation: left.allocation },
          { allocation: right.allocation }
        )
      )
      .map(({ type }, index) => [type, index])
  );

  return (type: InstrumentType | undefined) =>
    type === undefined ? order.size : (order.get(type) ?? order.size);
};

export const selectAllocationGroups = (
  portfolioAllocation: PortfolioAllocation,
  view: AllocationView,
  labels: GroupLabels
): AllocationGroup[] => {
  const groups = groupsOf(portfolioAllocation, view, labels);
  const classIndexOf = classOrderOf(portfolioAllocation);
  const byClassThenShare = comparesAssetClasses(portfolioAllocation, view)
    ? (left: Omit<AllocationGroup, 'color'>, right: typeof left) =>
        classIndexOf(left.classKey) - classIndexOf(right.classKey) ||
        (left.classKey ?? '').localeCompare(right.classKey ?? '') ||
        compareShareDescending(left, right)
    : compareShareDescending;

  return groups.toSorted(byClassThenShare).map((group, index) => ({
    ...group,
    color: ALLOCATION_COLORS.at(index) ?? ALLOCATION_TAIL_COLOR
  }));
};

/**
 * Splits the asset groups, already in class order, into one section per class,
 * with the class's share of the portfolio, its class target, and whether its
 * asset targets add up to the whole.
 */
export const assetClassSectionsOf = (
  { byType, targets, assetTargetClasses = [] }: PortfolioAllocation,
  groups: ReadonlyArray<AllocationGroup>
): Array<AssetClassSection> =>
  [...Map.groupBy(groups, ({ classKey }) => classKey)].flatMap(
    ([type, members]) => {
      if (type === undefined) return [];

      const held = byType.find((group) => group.type === type);
      const classTarget = targets?.find((group) => group.type === type);
      const plan = assetTargetClasses.find((group) => group.type === type);

      return [
        {
          key: type,
          label: members[0].classLabel ?? type,
          ...(held?.marketValue !== undefined && {
            marketValue: held.marketValue
          }),
          ...(held?.allocation !== undefined && {
            allocation: held.allocation
          }),
          ...(classTarget !== undefined && { classTarget: classTarget.target }),
          ...(plan !== undefined && { targetSum: plan.targetSum }),
          isPlanned: plan !== undefined,
          addsUpToWhole: plan?.addsUpToWhole ?? true,
          groups: members
        }
      ];
    }
  );

export const incompleteAssetClassesOf = ({
  assetTargetClasses = []
}: PortfolioAllocation) =>
  assetTargetClasses.flatMap(({ type, addsUpToWhole }) =>
    addsUpToWhole ? [] : [type]
  );

export const concentrationOf = (
  allGroups: ReadonlyArray<AllocationGroup>
): Concentration | null => {
  const groups = allGroups
    .filter(({ isHeld }) => isHeld !== false)
    .toSorted(compareShareDescending);
  const shares = groups.flatMap(({ allocation }) => allocation ?? []);
  const [largest] = groups;
  const [share] = shares;

  if (
    largest === undefined ||
    share === undefined ||
    groups.length < 2 ||
    shares.length < groups.length
  )
    return null;

  if (groups.length <= TOP_POSITIONS_COUNT)
    return { label: largest.label, share };

  const topUnits = shares
    .slice(0, TOP_POSITIONS_COUNT)
    .reduce((sum, top) => sum + unitsOf(top, DECIMAL_COLUMN.SCALE), 0n);

  return {
    label: largest.label,
    share,
    topShare: decimalOfUnits(topUnits, DECIMAL_COLUMN.SCALE)
  };
};

export const hasAssetTargetsIn = ({ assetTargets }: PortfolioAllocation) =>
  assetTargets !== undefined && assetTargets.length > 0;
