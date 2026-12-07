import { useId, useState, type CSSProperties, type FC } from 'react';

import Link from 'next/link';

import { Split, Target } from 'lucide-react';
import { useTranslations } from 'use-intl';

import type {
  ContributionScope,
  InstrumentType,
  PortfolioAllocation,
  TargetComparison
} from '@/app/api/v1/portfolio';
import type { Portfolio } from '@/app/api/v1/portfolios';
import { assetDetailRoute, STATUS_TONES } from '@/common/constants';
import { EmptyState, LoadingState } from '@/components/data-state';
import {
  Money,
  Percentage,
  SIGNED_FORMAT,
  UnavailableValue
} from '@/components/financial';
import { InfoNote } from '@/components/info-note';
import { QuerySection } from '@/components/query-section';
import { SlideTransition } from '@/components/slide-transition';
import {
  Button,
  DialogPresence,
  SegmentedControl,
  SegmentedControlItem,
  Skeleton,
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableRowHeader
} from '@/components/ui';
import {
  useAllocation,
  useUpdateAllocationTargets,
  useUpdateAssetAllocationTargets
} from '@/hooks/use-portfolio';
import { useFormat } from '@/i18n/format';
import {
  DECIMAL_COLUMN,
  decimalOfUnits,
  isNonzeroDecimal,
  unitsOf
} from '@/lib/decimal';
import type { SlideDirection } from '@/lib/motion';
import { cn } from '@/lib/utils';
import { PRIVATE_MASK, usePrivacy } from '@/providers/privacy-provider';
import type { DecimalString } from '@/types';

import { AllocationTargetsDialog } from './allocation-targets-dialog';
import { AssetAllocationTargetsDialog } from './asset-allocation-targets-dialog';
import { ContributionSplitDialog } from './contribution-split-dialog';

type AllocationChartProps = Record<'portfolio', Portfolio> &
  Partial<Record<'className', string>>;

type AllocationView = 'asset' | 'type' | 'sector' | 'currency';

type AllocationViewSelection = Record<'view', AllocationView> &
  Record<'direction', SlideDirection>;

type AllocationColor = Record<'arc' | 'swatch', string>;

type AllocationDialog =
  | { kind: 'targets' }
  | { kind: 'asset-targets' }
  | { kind: 'contribution'; scope: ContributionScope };

type TypeShare = PortfolioAllocation['byType'][number] &
  Partial<
    Pick<
      TargetComparison,
      'target' | 'tolerance' | 'gap' | 'gapValue' | 'isOutsideBand'
    >
  >;

type AllocationGroup = Omit<TypeShare, 'type'> &
  Record<'key' | 'label', string> &
  Partial<Record<'description' | 'href', string>> &
  Record<'color', AllocationColor>;

type GroupLabels = Record<'typeOf', (type: InstrumentType) => string> &
  Record<'currencyNameOf', (currency: string) => string> &
  Record<'noSector' | 'noCurrency', string>;

type Concentration = Record<'label', string> &
  Record<'share', DecimalString> &
  Partial<Record<'topShare', DecimalString>>;

type RingArc = Record<'key' | 'className', string> &
  Record<'start' | 'length', number>;

const ALLOCATION_VIEWS: AllocationView[] = [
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

const RING_CIRCUMFERENCE = 100;
const RING_RADIUS = RING_CIRCUMFERENCE / (2 * Math.PI);
const RING_THICKNESS = 4.5;
const RING_CAP = RING_THICKNESS / 2;
const RING_CENTER = RING_RADIUS + RING_THICKNESS / 2;
const RING_SIZE = 2 * RING_CENTER;
const RING_VIEW_BOX = `0 0 ${RING_SIZE} ${RING_SIZE}`;
const RING_MASK_STROKES = [
  { strokeWidth: RING_THICKNESS, strokeLinecap: 'round' },
  { strokeWidth: RING_THICKNESS + 0.5, strokeLinecap: 'butt' }
] as const;

const CHART_LAYOUT_CLASS_NAME =
  'flex flex-col items-center gap-6 @lg:flex-row @lg:items-start';

const compareShareDescending = (
  { allocation: left }: Pick<AllocationGroup, 'allocation'>,
  { allocation: right }: Pick<AllocationGroup, 'allocation'>
) => {
  if (left === undefined) return right === undefined ? 0 : 1;
  if (right === undefined) return -1;

  return Number(right) - Number(left);
};

const availableViewsOf = ({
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
    case 'asset':
      if (assetTargets !== undefined && assetTargets.length > 0)
        return assetTargets.map(({ symbol, name, ...share }) => ({
          key: symbol,
          label: symbol,
          description: name,
          href: assetDetailRoute(symbol),
          ...share
        }));

      return byAsset.map(({ symbol, name, ...share }) => ({
        key: symbol,
        label: symbol,
        description: name,
        href: assetDetailRoute(symbol),
        ...share
      }));
  }
};

const selectAllocationGroups = (
  portfolioAllocation: PortfolioAllocation,
  view: AllocationView,
  labels: GroupLabels
): AllocationGroup[] => {
  const groups = groupsOf(portfolioAllocation, view, labels);

  return groups.toSorted(compareShareDescending).map((group, index) => ({
    ...group,
    color: ALLOCATION_COLORS.at(index) ?? ALLOCATION_TAIL_COLOR
  }));
};

export const concentrationOf = (
  groups: AllocationGroup[]
): Concentration | null => {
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

export const ringArcsOf = (
  groups: Array<Pick<AllocationGroup, 'key' | 'allocation' | 'color'>>
): RingArc[] =>
  groups.reduce<RingArc[]>((ringArcs, { key, allocation, color }) => {
    const length = Number(allocation ?? 0) * RING_CIRCUMFERENCE;

    if (length <= 0) return ringArcs;

    const previousArc = ringArcs.at(-1);

    return [
      ...ringArcs,
      {
        key,
        className: color.arc,
        start:
          previousArc === undefined
            ? 0
            : previousArc.start + previousArc.length,
        length
      }
    ];
  }, []);

type AllocationRingProps = Record<'groups', AllocationGroup[]> &
  Pick<PortfolioAllocation, 'totalValue' | 'baseCurrency'>;

const AllocationRing: FC<AllocationRingProps> = ({
  groups,
  totalValue,
  baseCurrency
}) => {
  const t = useTranslations('investments.metrics');
  const { formatCompactMoney } = useFormat();
  const { isPrivate } = usePrivacy();
  const maskId = useId();
  const arcs = ringArcsOf(groups);
  const [firstArc] = arcs;
  const leadLength =
    firstArc === undefined
      ? 0
      : Math.max(0, Math.min(RING_CAP, firstArc.length - RING_THICKNESS));

  return (
    <div className="relative size-40 shrink-0 @lg:size-48">
      <svg
        aria-hidden="true"
        viewBox={RING_VIEW_BOX}
        className="size-full -rotate-90"
      >
        <mask
          id={maskId}
          maskUnits="userSpaceOnUse"
          x={0}
          y={0}
          width={RING_SIZE}
          height={RING_SIZE}
        >
          {RING_MASK_STROKES.map(({ strokeWidth, strokeLinecap }) => (
            <circle
              key={strokeLinecap}
              cx={RING_CENTER}
              cy={RING_CENTER}
              r={RING_RADIUS}
              fill="none"
              stroke="white"
              strokeWidth={strokeWidth}
              strokeLinecap={strokeLinecap}
              strokeDasharray={`${RING_CIRCUMFERENCE} 0`}
              strokeDashoffset={-RING_CAP}
              className="animate-ring-sweep"
              style={{ '--ring-length': RING_CIRCUMFERENCE } as CSSProperties}
            />
          ))}
        </mask>

        <circle
          cx={RING_CENTER}
          cy={RING_CENTER}
          r={RING_RADIUS}
          fill="none"
          strokeWidth={RING_THICKNESS}
          className="stroke-muted"
        />

        <g
          mask={`url(#${maskId})`}
          fill="none"
          strokeWidth={RING_THICKNESS}
          strokeLinecap="round"
        >
          {arcs.map(({ key, className, start, length }) => (
            <circle
              key={key}
              cx={RING_CENTER}
              cy={RING_CENTER}
              r={RING_RADIUS}
              strokeDasharray={`${length} ${RING_CIRCUMFERENCE - length}`}
              strokeDashoffset={-(start + RING_CAP)}
              className={className}
            />
          ))}

          {firstArc !== undefined && (
            <circle
              cx={RING_CENTER}
              cy={RING_CENTER}
              r={RING_RADIUS}
              strokeDasharray={`${leadLength} ${RING_CIRCUMFERENCE - leadLength}`}
              strokeDashoffset={-RING_CAP}
              className={firstArc.className}
            />
          )}
        </g>
      </svg>

      <p className="absolute inset-0 flex animate-in flex-col items-center justify-center px-5 text-center duration-500 ease-out fade-in-0 zoom-in-95 @lg:px-6">
        <span className="text-xs text-muted-foreground">{t('totalValue')}</span>

        <span className="text-lg font-semibold tracking-tight tabular-nums @lg:text-xl">
          {totalValue === undefined ? (
            <UnavailableValue />
          ) : (
            <>
              <span aria-hidden="true">
                {isPrivate
                  ? PRIVATE_MASK
                  : formatCompactMoney(totalValue, baseCurrency)}
              </span>

              <span className="sr-only">
                <Money value={totalValue} currency={baseCurrency} />
              </span>
            </>
          )}
        </span>
      </p>
    </div>
  );
};

export const AllocationChart: FC<AllocationChartProps> = ({
  portfolio,
  className
}) => {
  const allocationQuery = useAllocation(portfolio);
  const { mutateAsync: updateTargets } = useUpdateAllocationTargets();
  const { mutateAsync: updateAssetTargets } = useUpdateAssetAllocationTargets();
  const t = useTranslations('investments');
  const { currencyNameOf, formatPercent, formatPercentagePoints } = useFormat();
  const [viewSelection, setViewSelection] = useState<AllocationViewSelection>({
    view: 'asset',
    direction: 1
  });
  const [dialog, setDialog] = useState<AllocationDialog | null>(null);
  const closeDialog = () => setDialog(null);
  const viewInputName = useId();
  const hasGroups =
    allocationQuery.data !== undefined &&
    allocationQuery.data.byType.length > 0;
  const availableViews =
    allocationQuery.data === undefined
      ? ALLOCATION_VIEWS
      : availableViewsOf(allocationQuery.data);
  const selectedView = availableViews.includes(viewSelection.view)
    ? viewSelection.view
    : 'asset';

  return (
    <>
      <QuerySection
        title={t('allocation.title')}
        className={className}
        query={allocationQuery}
        errorMessage={t('allocation.loadFailed')}
        action={
          hasGroups && (
            <fieldset className="min-w-0 max-sm:w-full">
              <legend className="sr-only">{t('allocation.groupBy')}</legend>

              <SegmentedControl isFullWidthBelowSm className="overflow-x-auto">
                {availableViews.map((view) => (
                  <SegmentedControlItem
                    key={view}
                    name={viewInputName}
                    value={view}
                    checked={view === selectedView}
                    onChange={() =>
                      setViewSelection({
                        view,
                        direction:
                          ALLOCATION_VIEWS.indexOf(view) >
                          ALLOCATION_VIEWS.indexOf(selectedView)
                            ? 1
                            : -1
                      })
                    }
                  >
                    {t(`allocation.views.${view}`)}
                  </SegmentedControlItem>
                ))}
              </SegmentedControl>
            </fieldset>
          )
        }
        loading={
          <LoadingState label={t('allocation.loading')}>
            <div className="@container">
              <div className={CHART_LAYOUT_CLASS_NAME}>
                <Skeleton
                  aria-hidden="true"
                  className="size-40 shrink-0 rounded-full @lg:size-48"
                />

                <Skeleton aria-hidden="true" className="h-40 w-full" />
              </div>
            </div>
          </LoadingState>
        }
        empty={<EmptyState message={t('allocation.empty')} />}
        isEmpty={({ byType }) => byType.length === 0}
      >
        {(portfolioAllocation) => {
          const groups = selectAllocationGroups(
            portfolioAllocation,
            selectedView,
            {
              typeOf: (type) => t(`instrumentTypes.${type}`),
              currencyNameOf,
              noSector: t('allocation.noSector'),
              noCurrency: t('allocation.noCurrency')
            }
          );
          const caption = t(`allocation.captions.${selectedView}`);
          const isUnpriced = portfolioAllocation.totalValue === undefined;
          const hasUnknownSector =
            selectedView === 'sector' &&
            portfolioAllocation.bySector.some(({ sector }) => sector === null);
          const concentration =
            selectedView === 'asset' ? concentrationOf(groups) : null;
          const hasTargets = portfolioAllocation.targets !== undefined;
          const hasAssetTargets =
            portfolioAllocation.assetTargets !== undefined &&
            portfolioAllocation.assetTargets.length > 0;
          const comparesTargets =
            (selectedView === 'type' && hasTargets) ||
            (selectedView === 'asset' && hasAssetTargets);

          return (
            <SlideTransition
              panelKey={selectedView}
              direction={viewSelection.direction}
            >
              <div className="space-y-4 @container">
                <div className={CHART_LAYOUT_CLASS_NAME}>
                  <AllocationRing
                    groups={groups}
                    totalValue={portfolioAllocation.totalValue}
                    baseCurrency={portfolioAllocation.baseCurrency}
                  />

                  <Table label={caption} regionClassName="lg:max-h-96">
                    <TableCaption className="sr-only">{caption}</TableCaption>

                    <TableHeader>
                      <TableRow>
                        <TableHead>
                          {t(`allocation.views.${selectedView}`)}
                        </TableHead>

                        {comparesTargets ? (
                          <TableHead className="text-right">
                            {t('allocation.targets.gap')}
                          </TableHead>
                        ) : (
                          <>
                            <TableHead className="text-right">
                              {t('metrics.share')}
                            </TableHead>

                            <TableHead className="text-right">
                              {t('metrics.value')}
                            </TableHead>
                          </>
                        )}
                      </TableRow>
                    </TableHeader>

                    <TableBody>
                      {groups.map(
                        ({
                          key,
                          label,
                          description,
                          href,
                          marketValue,
                          allocation,
                          target,
                          tolerance,
                          gap,
                          gapValue,
                          isOutsideBand,
                          color
                        }) => (
                          <TableRow key={key}>
                            <TableRowHeader>
                              <div className="flex items-center gap-2">
                                <span
                                  aria-hidden="true"
                                  className={cn(
                                    'size-2.5 shrink-0 rounded-full',
                                    allocation !== undefined &&
                                      isNonzeroDecimal(allocation) &&
                                      color.swatch
                                  )}
                                />

                                <div className="flex min-w-0 flex-col">
                                  {href === undefined ? (
                                    <span className="font-medium">{label}</span>
                                  ) : (
                                    <Link
                                      href={href}
                                      className="w-fit rounded-sm font-medium underline-offset-4 ring-offset-background hover:underline focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2"
                                    >
                                      {label}
                                    </Link>
                                  )}

                                  {comparesTargets ? (
                                    <span className="flex flex-col text-xs text-muted-foreground tabular-nums">
                                      <span>
                                        <Money
                                          value={marketValue}
                                          currency={
                                            portfolioAllocation.baseCurrency
                                          }
                                        />
                                      </span>

                                      <span>
                                        {t.rich('allocation.targets.shareNow', {
                                          share: () => (
                                            <Percentage value={allocation} />
                                          )
                                        })}
                                      </span>

                                      <span className="inline-flex flex-wrap items-baseline gap-1">
                                        {t.rich('allocation.targets.targetOf', {
                                          share: () => (
                                            <Percentage value={target} />
                                          )
                                        })}

                                        {tolerance !== undefined && (
                                          <span>
                                            {t(
                                              'allocation.targets.toleranceBand',
                                              {
                                                points:
                                                  formatPercentagePoints(
                                                    tolerance
                                                  )
                                              }
                                            )}
                                          </span>
                                        )}
                                      </span>

                                      {isOutsideBand && (
                                        <span
                                          className={cn(
                                            'mt-0.5 w-fit rounded-full border px-1.5 py-0.5 text-[0.6875rem] font-medium',
                                            STATUS_TONES.warning
                                          )}
                                        >
                                          {t('allocation.targets.outsideBand')}
                                        </span>
                                      )}
                                    </span>
                                  ) : (
                                    description !== undefined && (
                                      <span className="line-clamp-1 text-xs text-muted-foreground">
                                        {description}
                                      </span>
                                    )
                                  )}
                                </div>
                              </div>
                            </TableRowHeader>

                            {comparesTargets ? (
                              <TableCell className="text-right">
                                {gap === undefined ? (
                                  <UnavailableValue />
                                ) : (
                                  <div className="flex flex-col items-end">
                                    <span className="font-medium whitespace-nowrap">
                                      {t('allocation.targets.points', {
                                        points: formatPercentagePoints(
                                          gap,
                                          SIGNED_FORMAT
                                        )
                                      })}
                                    </span>

                                    <span className="text-xs whitespace-nowrap text-muted-foreground">
                                      <Money
                                        value={gapValue}
                                        currency={
                                          portfolioAllocation.baseCurrency
                                        }
                                        signed
                                      />
                                    </span>
                                  </div>
                                )}
                              </TableCell>
                            ) : (
                              <>
                                <TableCell className="text-right font-medium whitespace-nowrap tabular-nums">
                                  <Percentage value={allocation} />
                                </TableCell>

                                <TableCell className="text-right whitespace-nowrap tabular-nums">
                                  <Money
                                    value={marketValue}
                                    currency={portfolioAllocation.baseCurrency}
                                  />
                                </TableCell>
                              </>
                            )}
                          </TableRow>
                        )
                      )}
                    </TableBody>
                  </Table>
                </div>

                {concentration && (
                  <p className="text-sm text-muted-foreground">
                    {concentration.topShare === undefined
                      ? t('allocation.concentration.largest', {
                          symbol: concentration.label,
                          share: formatPercent(concentration.share)
                        })
                      : t('allocation.concentration.largestAndTop', {
                          symbol: concentration.label,
                          share: formatPercent(concentration.share),
                          count: TOP_POSITIONS_COUNT,
                          topShare: formatPercent(concentration.topShare)
                        })}
                  </p>
                )}

                {isUnpriced && <InfoNote>{t('allocation.unpriced')}</InfoNote>}

                {hasUnknownSector && (
                  <InfoNote>{t('allocation.unknownSector')}</InfoNote>
                )}

                {comparesTargets && (
                  <InfoNote>{t('allocation.targets.gapNote')}</InfoNote>
                )}

                {selectedView === 'type' && (
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="gap-2 max-sm:flex-1"
                      onClick={() => setDialog({ kind: 'targets' })}
                    >
                      <Target aria-hidden="true" className="size-4" />

                      {hasTargets
                        ? t('allocation.targets.edit')
                        : t('allocation.targets.set')}
                    </Button>

                    {hasTargets && (
                      <Button
                        variant="outline"
                        size="sm"
                        className="gap-2 max-sm:flex-1"
                        onClick={() =>
                          setDialog({ kind: 'contribution', scope: 'type' })
                        }
                      >
                        <Split aria-hidden="true" className="size-4" />

                        {t('allocation.targets.split')}
                      </Button>
                    )}
                  </div>
                )}

                {selectedView === 'asset' && (
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="gap-2 max-sm:flex-1"
                      onClick={() => setDialog({ kind: 'asset-targets' })}
                    >
                      <Target aria-hidden="true" className="size-4" />

                      {hasAssetTargets
                        ? t('allocation.targets.editAsset')
                        : t('allocation.targets.setAsset')}
                    </Button>

                    {hasAssetTargets && (
                      <Button
                        variant="outline"
                        size="sm"
                        className="gap-2 max-sm:flex-1"
                        onClick={() =>
                          setDialog({ kind: 'contribution', scope: 'asset' })
                        }
                      >
                        <Split aria-hidden="true" className="size-4" />

                        {t('allocation.targets.split')}
                      </Button>
                    )}
                  </div>
                )}
              </div>
            </SlideTransition>
          );
        }}
      </QuerySection>

      <DialogPresence>
        {dialog?.kind === 'targets' && allocationQuery.data !== undefined && (
          <AllocationTargetsDialog
            key="targets"
            allocation={allocationQuery.data}
            onCancel={closeDialog}
            onSubmit={async (targets) => {
              await updateTargets({ portfolioId: portfolio.id, targets });
              closeDialog();
            }}
          />
        )}

        {dialog?.kind === 'asset-targets' &&
          allocationQuery.data !== undefined && (
            <AssetAllocationTargetsDialog
              key="asset-targets"
              allocation={allocationQuery.data}
              onCancel={closeDialog}
              onSubmit={async (targets) => {
                await updateAssetTargets({
                  portfolioId: portfolio.id,
                  targets
                });
                closeDialog();
              }}
            />
          )}

        {dialog?.kind === 'contribution' &&
          allocationQuery.data !== undefined && (
            <ContributionSplitDialog
              key={`contribution-${dialog.scope}`}
              portfolio={portfolio}
              baseCurrency={allocationQuery.data.baseCurrency}
              initialScope={dialog.scope}
              hasClassTargets={allocationQuery.data.targets !== undefined}
              hasAssetTargets={
                allocationQuery.data.assetTargets !== undefined &&
                allocationQuery.data.assetTargets.length > 0
              }
              onClose={closeDialog}
            />
          )}
      </DialogPresence>
    </>
  );
};
