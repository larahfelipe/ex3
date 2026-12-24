'use client';

import { useId, useMemo, type FC } from 'react';
import {
  useForm,
  useWatch,
  type FieldErrors,
  type UseFormRegister
} from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'use-intl';

import type {
  AssetAllocationTarget,
  PortfolioAllocation
} from '@/app/api/v1/portfolio';
import { SubmitButton } from '@/components/submit-button';
import {
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui';
import { useRevalidateOnLocaleChange } from '@/hooks/use-revalidate-on-locale-change';
import { useFormat } from '@/i18n/format';
import {
  shareOfPercent,
  shareOfPercentUnits,
  WHOLE_PERCENT_UNITS
} from '@/lib/allocation-targets';
import { presentSubmitError } from '@/lib/submit-error';
import { cn } from '@/lib/utils';

import {
  assetTargetClassGroupsOf,
  assetTargetsSchemaFor,
  classTotalsOf,
  evenPercentsOf,
  initialValuesOf,
  isClassWhole,
  type AssetTargetClassGroup,
  type AssetTargetsFormInput,
  type AssetTargetsFormOutput,
  type ClassTotal
} from './asset-allocation-targets-schema';
import {
  TARGET_COLUMNS_GRID_CLASS,
  TargetPercentRow
} from './targets-dialog-shared';

type AssetAllocationTargetsDialogProps = {
  allocation: PortfolioAllocation;
  onCancel: VoidFunction;
  onSubmit: (targets: Array<AssetAllocationTarget>) => Promise<unknown>;
};

type ClassSectionProps = Record<'group', AssetTargetClassGroup> &
  Record<'total', ClassTotal> &
  Record<'showsIssue', boolean> &
  Record<'register', UseFormRegister<AssetTargetsFormInput>> &
  Record<'errors', FieldErrors<AssetTargetsFormInput>> &
  Record<'onSplitEvenly' | 'onClear', VoidFunction>;

type StatusBarProps = Record<'totals', ReadonlyArray<ClassTotal>> &
  Record<'hasPlan' | 'showsIssue', boolean> &
  Partial<Record<'serverError', string>> &
  Record<'onClearAll', VoidFunction>;

const ClassSection: FC<ClassSectionProps> = ({
  group: { type, allocation, classTarget, entries },
  total,
  showsIssue,
  register,
  errors,
  onSplitEvenly,
  onClear
}) => {
  const t = useTranslations('investments.allocation.targets.assetForm');
  const tForm = useTranslations('investments.allocation.targets.form');
  const tTargets = useTranslations('investments.allocation.targets');
  const tInvestments = useTranslations('investments');
  const format = useFormat();
  const titleId = useId();
  const statusId = useId();
  const classLabel = tInvestments(`instrumentTypes.${type}`);
  const whole = format.formatPercent(shareOfPercentUnits(WHOLE_PERCENT_UNITS));
  const isWhole = isClassWhole(total);
  const isIncomplete = total.hasValues && !isWhole;

  const status = (() => {
    if (!total.hasValues) return t('classStatus.unplanned');
    if (isWhole) return tForm('status.whole', { whole });

    const totalText = format.formatPercent(shareOfPercentUnits(total.units));

    if (total.units < WHOLE_PERCENT_UNITS)
      return tForm('status.short', {
        total: totalText,
        remaining: format.formatPercent(
          shareOfPercentUnits(WHOLE_PERCENT_UNITS - total.units)
        )
      });

    return tForm('status.over', {
      total: totalText,
      whole,
      over: format.formatPercent(
        shareOfPercentUnits(total.units - WHOLE_PERCENT_UNITS)
      )
    });
  })();

  return (
    <fieldset
      aria-labelledby={titleId}
      aria-describedby={statusId}
      className="border-t pt-3 pb-2 first-of-type:border-t-0"
    >
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
        <div className="flex min-w-0 flex-col">
          <span id={titleId} className="text-sm font-semibold">
            {classLabel}
          </span>

          {allocation !== undefined && (
            <span className="text-xs text-muted-foreground tabular-nums">
              {classTarget === undefined
                ? tTargets('classShare', {
                    share: format.formatPercent(allocation)
                  })
                : tTargets('classShareWithTarget', {
                    share: format.formatPercent(allocation),
                    target: format.formatPercent(classTarget)
                  })}
            </span>
          )}
        </div>

        <div className="-mx-2 flex items-center gap-1">
          {entries.length > 1 && (
            <Button
              type="button"
              variant="ghost"
              size="xxs"
              className="text-muted-foreground"
              aria-label={t('splitEvenlyAria', { type: classLabel })}
              onClick={onSplitEvenly}
            >
              {t('splitEvenly')}
            </Button>
          )}

          {total.hasValues && (
            <Button
              type="button"
              variant="ghost"
              size="xxs"
              className="text-muted-foreground"
              aria-label={t('clearClassAria', { type: classLabel })}
              onClick={onClear}
            >
              {t('clearClass')}
            </Button>
          )}
        </div>
      </div>

      <ul className="divide-y">
        {entries.map(({ symbol, name, classAllocation, isHeld }) => (
          <TargetPercentRow
            key={symbol}
            label={symbol}
            secondaryLabel={name}
            current={
              !isHeld
                ? t('notHeld')
                : classAllocation === undefined
                  ? null
                  : t('currentOfClass', {
                      share: format.formatPercent(classAllocation),
                      type: classLabel
                    })
            }
            targetColumnLabel={t('targetColumn')}
            toleranceColumnLabel={t('toleranceColumn')}
            targetAriaLabel={t('targetAria', { symbol, type: classLabel })}
            toleranceAriaLabel={t('toleranceAria', { symbol })}
            tolerancePlaceholder={t('tolerancePlaceholder')}
            error={errors.percents?.[symbol]}
            toleranceError={errors.tolerances?.[symbol]}
            field={register(`percents.${symbol}`)}
            toleranceField={register(`tolerances.${symbol}`)}
          />
        ))}
      </ul>

      <p
        id={statusId}
        className={cn(
          'pt-1 text-xs font-medium tabular-nums',
          showsIssue && isIncomplete
            ? 'text-negative'
            : isWhole
              ? 'text-positive'
              : 'text-muted-foreground'
        )}
      >
        {status}
      </p>
    </fieldset>
  );
};

const StatusBar: FC<StatusBarProps> = ({
  totals,
  hasPlan,
  showsIssue,
  serverError,
  onClearAll
}) => {
  const t = useTranslations('investments.allocation.targets.assetForm');
  const tForm = useTranslations('investments.allocation.targets.form');
  const tInvestments = useTranslations('investments');
  const tValidation = useTranslations('validation');
  const format = useFormat();
  const planned = totals.filter(({ hasValues }) => hasValues);
  const incomplete = planned.filter((total) => !isClassWhole(total));
  const whole = format.formatPercent(shareOfPercentUnits(WHOLE_PERCENT_UNITS));
  const incompleteLabels = format.formatList(
    incomplete.map(({ type }) => tInvestments(`instrumentTypes.${type}`))
  );

  const statusText = (() => {
    if (planned.length === 0)
      return hasPlan ? tForm('status.cleared') : t('status.empty');
    if (incomplete.length === 0)
      return t('status.whole', { count: planned.length, whole });

    return t('status.pending', { classes: incompleteLabels, whole });
  })();

  return (
    <div className="shrink-0 space-y-1.5 border-t bg-muted/30 px-5 py-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p
          role="status"
          className={cn(
            'text-sm font-medium tabular-nums',
            showsIssue
              ? 'text-negative'
              : planned.length > 0 && incomplete.length === 0
                ? 'text-positive'
                : undefined
          )}
        >
          {statusText}
        </p>

        {planned.length > 0 && (
          <Button
            type="button"
            variant="ghost"
            size="xxs"
            className="text-muted-foreground"
            onClick={onClearAll}
          >
            {tForm('clearAll')}
          </Button>
        )}
      </div>

      {showsIssue && (
        <p role="alert" className="text-sm text-negative">
          {incomplete.length > 0
            ? tValidation('targets.classesNotWhole', {
                classes: incompleteLabels,
                whole
              })
            : t('status.empty')}
        </p>
      )}

      {serverError !== undefined && (
        <p role="alert" className="text-sm text-negative">
          {serverError}
        </p>
      )}
    </div>
  );
};

export const AssetAllocationTargetsDialog: FC<
  AssetAllocationTargetsDialogProps
> = ({ allocation, onCancel, onSubmit }) => {
  const t = useTranslations('investments.allocation.targets.assetForm');
  const tValidation = useTranslations('validation');
  const tActions = useTranslations('common.actions');
  const tErrors = useTranslations('errors');
  const format = useFormat();
  const formId = useId();

  const groups = useMemo(
    () => assetTargetClassGroupsOf(allocation),
    [allocation]
  );
  const symbols = useMemo(
    () => groups.flatMap(({ entries }) => entries.map(({ symbol }) => symbol)),
    [groups]
  );
  const schema = useMemo(
    () => assetTargetsSchemaFor(symbols, tValidation, format),
    [symbols, tValidation, format]
  );
  const hasPlan =
    allocation.assetTargets !== undefined && allocation.assetTargets.length > 0;

  const {
    register,
    control,
    getValues,
    setValue,
    setFocus,
    reset,
    handleSubmit,
    setError,
    trigger,
    formState: { errors, isDirty, isSubmitting, submitCount }
  } = useForm<AssetTargetsFormInput, unknown, AssetTargetsFormOutput>({
    mode: 'onChange',
    resolver: zodResolver(schema),
    defaultValues: initialValuesOf(symbols, allocation, format)
  });

  useRevalidateOnLocaleChange(errors, trigger);

  const percents = useWatch({ control, name: 'percents' });
  const totals = classTotalsOf(groups, percents, format);
  const canSaveWith = (current: ReadonlyArray<ClassTotal>) =>
    current.every((total) => !total.hasValues || isClassWhole(total)) &&
    (hasPlan || current.some(({ hasValues }) => hasValues));
  const showsIssue = submitCount > 0 && !canSaveWith(totals);

  const fill = (
    entries: ReadonlyArray<string>,
    percentOf: (symbol: string) => string
  ) => {
    for (const symbol of entries)
      setValue(`percents.${symbol}`, percentOf(symbol), {
        shouldDirty: true,
        shouldValidate: true
      });
  };

  const splitEvenly = ({ entries }: AssetTargetClassGroup) => {
    const classSymbols = entries.map(({ symbol }) => symbol);
    const even = evenPercentsOf(classSymbols, format);

    fill(classSymbols, (symbol) => even[symbol] ?? '');
  };

  const clearClass = ({ entries }: AssetTargetClassGroup) => {
    const classSymbols = entries.map(({ symbol }) => symbol);

    fill(classSymbols, () => '');

    for (const symbol of classSymbols)
      setValue(`tolerances.${symbol}`, '', {
        shouldDirty: true,
        shouldValidate: true
      });
  };

  const clearAll = () => {
    const cleared = Object.fromEntries(symbols.map((symbol) => [symbol, '']));

    reset(
      { percents: cleared, tolerances: cleared },
      { keepDefaultValues: true }
    );
  };

  const submitTargets = async ({
    percents: typed,
    tolerances: typedTolerances
  }: AssetTargetsFormOutput) => {
    const current = classTotalsOf(groups, getValues('percents'), format);

    if (!canSaveWith(current)) {
      const firstIncomplete = groups.find(
        (_group, index) =>
          current[index].hasValues && !isClassWhole(current[index])
      );
      const firstSymbol = firstIncomplete?.entries.at(0)?.symbol;

      if (firstSymbol !== undefined) setFocus(`percents.${firstSymbol}`);

      return;
    }

    try {
      await onSubmit(
        symbols.flatMap((symbol) => {
          const percent = typed[symbol];
          const tolerance = typedTolerances[symbol];

          return percent === null || percent === undefined
            ? []
            : [
                {
                  symbol,
                  share: shareOfPercent(percent),
                  tolerance:
                    tolerance === null || tolerance === undefined
                      ? null
                      : shareOfPercent(tolerance)
                }
              ];
        })
      );
    } catch (error) {
      presentSubmitError(error, {
        setError,
        fieldOf: () => undefined,
        t: tErrors,
        fallbackMessage: t('failed')
      });
    }
  };

  return (
    <Dialog
      open
      onOpenChange={() => {
        if (!isSubmitting) onCancel();
      }}
    >
      <DialogContent hasUnsavedChanges={isDirty}>
        <DialogHeader>
          <DialogTitle>{t('title')}</DialogTitle>

          <DialogDescription>{t('description')}</DialogDescription>
        </DialogHeader>

        <DialogBody>
          <form
            id={formId}
            noValidate
            className="grid gap-1"
            onSubmit={handleSubmit(submitTargets)}
          >
            <div
              className={cn(
                'sticky top-0 z-10 hidden items-center gap-2 border-b bg-surface-elevated py-1.5 text-xs font-medium text-muted-foreground sm:grid',
                TARGET_COLUMNS_GRID_CLASS
              )}
            >
              <span>{t('assetColumn')}</span>

              <span className="text-right">{t('targetColumn')}</span>

              <span className="text-right">{t('toleranceColumn')}</span>
            </div>

            {groups.map((group, index) => (
              <ClassSection
                key={group.type}
                group={group}
                total={totals[index]}
                showsIssue={showsIssue}
                register={register}
                errors={errors}
                onSplitEvenly={() => splitEvenly(group)}
                onClear={() => clearClass(group)}
              />
            ))}
          </form>
        </DialogBody>

        <StatusBar
          totals={totals}
          hasPlan={hasPlan}
          showsIssue={showsIssue}
          serverError={errors.root?.server?.message}
          onClearAll={clearAll}
        />

        <DialogFooter>
          <Button variant="outline" disabled={isSubmitting} onClick={onCancel}>
            {tActions('cancel')}
          </Button>

          <SubmitButton form={formId} isPending={isSubmitting}>
            {t('save')}
          </SubmitButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
