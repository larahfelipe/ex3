import { useId, useMemo, useState, type FC } from 'react';

import dynamic from 'next/dynamic';

import { Split, Target } from 'lucide-react';
import { useTranslations } from 'use-intl';

import type { ContributionScope } from '@/app/api/v1/portfolio';
import type { Portfolio } from '@/app/api/v1/portfolios';
import { STATUS_TONES } from '@/common/constants';
import { EmptyState, LoadingState } from '@/components/data-state';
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
  TableHead,
  TableHeader,
  TableRow
} from '@/components/ui';
import {
  useAllocation,
  useUpdateAllocationTargets,
  useUpdateAssetAllocationTargets
} from '@/hooks/use-portfolio';
import { useFormat } from '@/i18n/format';
import type { SlideDirection } from '@/lib/motion';
import { cn } from '@/lib/utils';

import {
  ALLOCATION_VIEWS,
  assetClassSectionsOf,
  availableViewsOf,
  concentrationOf,
  hasAssetTargetsIn,
  incompleteAssetClassesOf,
  selectAllocationGroups,
  TOP_POSITIONS_COUNT,
  type AllocationGroup,
  type AllocationView,
  type AssetClassSection
} from './allocation-groups';
import { AllocationRing, RING_SIZE_CLASS_NAME } from './allocation-ring';
import { AllocationRow } from './allocation-row';
const AllocationTargetsDialog = dynamic(() =>
  import('./allocation-targets-dialog').then(
    (module) => module.AllocationTargetsDialog
  )
);
const AssetAllocationTargetsDialog = dynamic(() =>
  import('./asset-allocation-targets-dialog').then(
    (module) => module.AssetAllocationTargetsDialog
  )
);
const ContributionSplitDialog = dynamic(() =>
  import('./contribution-split-dialog').then(
    (module) => module.ContributionSplitDialog
  )
);

type AllocationChartProps = Record<'portfolio', Portfolio> &
  Partial<Record<'className', string>>;

type AllocationViewSelection = Record<'view', AllocationView> &
  Record<'direction', SlideDirection>;

type AllocationDialog = Record<'kind', 'targets' | 'contribution'> &
  Record<'scope', ContributionScope>;

type TargetActionsProps = Record<'scope', ContributionScope> &
  Record<'hasTargets' | 'canSplit', boolean> &
  Record<'onOpen', (dialog: AllocationDialog) => void>;

type AssetClassHeaderProps = Record<'section', AssetClassSection>;

const UNSCROLLED_ROWS = 10;

const CHART_LAYOUT_CLASS_NAME =
  'flex flex-col items-center gap-6 @lg:flex-row @lg:items-start';

const TARGET_ACTION_LABELS = {
  type: { set: 'targets.set', edit: 'targets.edit' },
  asset: { set: 'targets.setAsset', edit: 'targets.editAsset' }
} as const;

const isTargetScope = (view: AllocationView): view is ContributionScope =>
  view === 'type' || view === 'asset';

const AssetClassHeader: FC<AssetClassHeaderProps> = ({
  section: {
    label,
    allocation,
    classTarget,
    targetSum,
    isPlanned,
    addsUpToWhole
  }
}) => {
  const t = useTranslations('investments.allocation.targets');
  const { formatPercent } = useFormat();

  return (
    <TableRow className="bg-muted/40 hover:bg-muted/40">
      <TableHead scope="rowgroup" colSpan={2} className="h-auto py-2">
        <div className="flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-x-3">
          <span className="font-medium text-foreground">{label}</span>

          <span className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-xs font-normal text-muted-foreground tabular-nums sm:justify-end">
            {allocation !== undefined && (
              <span>
                {classTarget === undefined
                  ? t('classShare', { share: formatPercent(allocation) })
                  : t('classShareWithTarget', {
                      share: formatPercent(allocation),
                      target: formatPercent(classTarget)
                    })}
              </span>
            )}

            {!isPlanned && <span>{t('classUnplanned')}</span>}

            {isPlanned && !addsUpToWhole && targetSum !== undefined && (
              <span
                className={cn(
                  'rounded-full border px-1.5 py-0.5 text-[0.6875rem] font-medium',
                  STATUS_TONES.warning
                )}
              >
                {t('classIncomplete', { total: formatPercent(targetSum) })}
              </span>
            )}
          </span>
        </div>
      </TableHead>
    </TableRow>
  );
};

const TargetActions: FC<TargetActionsProps> = ({
  scope,
  hasTargets,
  canSplit,
  onOpen
}) => {
  const t = useTranslations('investments.allocation');
  const labels = TARGET_ACTION_LABELS[scope];

  return (
    <div className="flex flex-wrap gap-2">
      <Button
        variant="outline"
        size="sm"
        className="gap-2 max-sm:flex-1"
        onClick={() => onOpen({ kind: 'targets', scope })}
      >
        <Target aria-hidden="true" className="size-4" />

        {t(hasTargets ? labels.edit : labels.set)}
      </Button>

      {canSplit && (
        <Button
          variant="outline"
          size="sm"
          className="gap-2 max-sm:flex-1"
          onClick={() => onOpen({ kind: 'contribution', scope })}
        >
          <Split aria-hidden="true" className="size-4" />

          {t('targets.split')}
        </Button>
      )}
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
  const { currencyNameOf, formatList, formatPercent } = useFormat();
  const [viewSelection, setViewSelection] = useState<AllocationViewSelection>({
    view: 'asset',
    direction: 1
  });
  const [dialog, setDialog] = useState<AllocationDialog | null>(null);
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const closeDialog = () => setDialog(null);
  const viewInputName = useId();
  const allocation = allocationQuery.data;
  const hasGroups = allocation !== undefined && allocation.byType.length > 0;
  const availableViews = useMemo(
    () =>
      allocation === undefined
        ? ALLOCATION_VIEWS
        : availableViewsOf(allocation),
    [allocation]
  );
  const selectedView = availableViews.includes(viewSelection.view)
    ? viewSelection.view
    : 'asset';
  const groups = useMemo(
    () =>
      allocation === undefined
        ? []
        : selectAllocationGroups(allocation, selectedView, {
            typeOf: (type) => t(`instrumentTypes.${type}`),
            currencyNameOf,
            noSector: t('allocation.noSector'),
            noCurrency: t('allocation.noCurrency')
          }),
    [allocation, selectedView, t, currencyNameOf]
  );
  const concentration = useMemo(
    () => (selectedView === 'asset' ? concentrationOf(groups) : null),
    [selectedView, groups]
  );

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
                    onChange={() => {
                      setActiveKey(null);
                      setViewSelection({
                        view,
                        direction:
                          ALLOCATION_VIEWS.indexOf(view) >
                          ALLOCATION_VIEWS.indexOf(selectedView)
                            ? 1
                            : -1
                      });
                    }}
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
                  className={cn('rounded-full', RING_SIZE_CLASS_NAME)}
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
          const caption = t(`allocation.captions.${selectedView}`);
          const isUnpriced = portfolioAllocation.totalValue === undefined;
          const hasUnknownSector =
            selectedView === 'sector' &&
            portfolioAllocation.bySector.some(({ sector }) => sector === null);
          const hasTargets = {
            type: portfolioAllocation.targets !== undefined,
            asset: hasAssetTargetsIn(portfolioAllocation)
          } satisfies Record<ContributionScope, boolean>;
          const comparesTargets =
            isTargetScope(selectedView) && hasTargets[selectedView];
          const incompleteClasses =
            incompleteAssetClassesOf(portfolioAllocation);
          const canSplit = {
            type: hasTargets.type,
            asset:
              hasTargets.asset &&
              hasTargets.type &&
              incompleteClasses.length === 0
          } satisfies Record<ContributionScope, boolean>;
          const sections =
            comparesTargets && selectedView === 'asset'
              ? assetClassSectionsOf(portfolioAllocation, groups)
              : null;
          const rowOf = (group: AllocationGroup) => (
            <AllocationRow
              key={group.key}
              group={group}
              baseCurrency={portfolioAllocation.baseCurrency}
              comparesTargets={comparesTargets}
              isDimmed={activeKey !== null && activeKey !== group.key}
              onHighlight={(highlighted) =>
                setActiveKey(highlighted ? group.key : null)
              }
            />
          );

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
                    activeKey={activeKey}
                  />

                  <Table
                    label={caption}
                    regionClassName={
                      groups.length > UNSCROLLED_ROWS
                        ? 'lg:max-h-[36rem]'
                        : undefined
                    }
                  >
                    <TableCaption className="sr-only">{caption}</TableCaption>

                    <TableHeader className="sticky top-0 z-10 bg-background">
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

                            <TableHead className="text-right @max-2xs:hidden">
                              {t('metrics.value')}
                            </TableHead>
                          </>
                        )}
                      </TableRow>
                    </TableHeader>

                    {sections === null ? (
                      <TableBody>{groups.map(rowOf)}</TableBody>
                    ) : (
                      sections.map((section) => (
                        <TableBody key={section.key}>
                          <AssetClassHeader section={section} />

                          {section.groups.map(rowOf)}
                        </TableBody>
                      ))
                    )}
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
                  <InfoNote>
                    {t(
                      selectedView === 'asset'
                        ? 'allocation.targets.gapNoteByAsset'
                        : 'allocation.targets.gapNote'
                    )}
                  </InfoNote>
                )}

                {selectedView === 'asset' && incompleteClasses.length > 0 && (
                  <InfoNote>
                    {t('allocation.targets.incompleteNote', {
                      classes: formatList(
                        incompleteClasses.map((type) =>
                          t(`instrumentTypes.${type}`)
                        )
                      )
                    })}
                  </InfoNote>
                )}

                {selectedView === 'asset' &&
                  hasTargets.asset &&
                  !hasTargets.type && (
                    <InfoNote>
                      {t('allocation.targets.assetSplitNeedsClassTargets')}
                    </InfoNote>
                  )}

                {isTargetScope(selectedView) && (
                  <TargetActions
                    scope={selectedView}
                    hasTargets={hasTargets[selectedView]}
                    canSplit={canSplit[selectedView]}
                    onOpen={setDialog}
                  />
                )}
              </div>
            </SlideTransition>
          );
        }}
      </QuerySection>

      <DialogPresence>
        {allocation !== undefined &&
          dialog?.kind === 'targets' &&
          dialog.scope === 'type' && (
            <AllocationTargetsDialog
              key="targets"
              allocation={allocation}
              onCancel={closeDialog}
              onSubmit={async (targets) => {
                await updateTargets({ portfolioId: portfolio.id, targets });
                closeDialog();
              }}
            />
          )}

        {allocation !== undefined &&
          dialog?.kind === 'targets' &&
          dialog.scope === 'asset' && (
            <AssetAllocationTargetsDialog
              key="asset-targets"
              allocation={allocation}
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

        {allocation !== undefined && dialog?.kind === 'contribution' && (
          <ContributionSplitDialog
            key={`contribution-${dialog.scope}`}
            portfolio={portfolio}
            baseCurrency={allocation.baseCurrency}
            initialScope={dialog.scope}
            hasClassTargets={allocation.targets !== undefined}
            hasAssetTargets={
              hasAssetTargetsIn(allocation) &&
              incompleteAssetClassesOf(allocation).length === 0
            }
            onClose={closeDialog}
          />
        )}
      </DialogPresence>
    </>
  );
};
