'use client';

import { useId, type FC, type ReactNode } from 'react';
import {
  useWatch,
  type Control,
  type FieldError,
  type FieldPath,
  type FieldValues,
  type UseFormRegisterReturn
} from 'react-hook-form';

import { useTranslations } from 'use-intl';

import { NumberInput } from '@/components/number-input';
import { Button, Label, TruncatedText } from '@/components/ui';
import { useFormat, type Format } from '@/i18n/format';
import {
  percentUnitsOf,
  shareOfPercentUnits,
  WHOLE_PERCENT_UNITS
} from '@/lib/allocation-targets';
import { cn } from '@/lib/utils';

import {
  MAX_PERCENT_LENGTH,
  targetPercentOf
} from './asset-allocation-targets-schema';

export const TARGET_COLUMNS_GRID_CLASS =
  'sm:grid-cols-[minmax(0,1fr)_6.5rem_6.5rem]';

export const totalUnitsForKeys = (
  keys: ReadonlyArray<string>,
  percents: Record<string, string | undefined>,
  format: Format
) =>
  keys.reduce((sum, key) => {
    const parsed = targetPercentOf(percents[key] ?? '', format);

    return parsed === null ? sum : sum + percentUnitsOf(parsed);
  }, 0n);

type TargetPercentRowProps = {
  label: ReactNode;
  secondaryLabel?: string;
  current: string | null;
  targetColumnLabel: string;
  toleranceColumnLabel: string;
  targetAriaLabel?: string;
  toleranceAriaLabel: string;
  tolerancePlaceholder: string;
  error?: FieldError;
  toleranceError?: FieldError;
  field: UseFormRegisterReturn;
  toleranceField: UseFormRegisterReturn;
};

export const TargetPercentRow: FC<TargetPercentRowProps> = ({
  label,
  secondaryLabel,
  current,
  targetColumnLabel,
  toleranceColumnLabel,
  targetAriaLabel,
  toleranceAriaLabel,
  tolerancePlaceholder,
  error,
  toleranceError,
  field,
  toleranceField
}) => {
  const tForm = useTranslations('investments.allocation.targets.form');
  const id = useId();
  const currentId = useId();
  const errorId = useId();
  const hasError =
    error?.message !== undefined || toleranceError?.message !== undefined;
  const describedBy = [
    ...(current === null ? [] : [currentId]),
    ...(hasError ? [errorId] : [])
  ].join(' ');

  return (
    <li
      className={cn(
        'grid grid-cols-1 gap-y-2 py-3 sm:items-center sm:gap-x-2 sm:gap-y-1 sm:py-2.5',
        TARGET_COLUMNS_GRID_CLASS
      )}
    >
      <div className="flex min-w-0 flex-col gap-0.5">
        <Label htmlFor={id} className="truncate">
          {label}
        </Label>

        {secondaryLabel !== undefined && (
          <TruncatedText className="text-xs text-muted-foreground">
            {secondaryLabel}
          </TruncatedText>
        )}

        {current !== null && (
          <span id={currentId} className="text-xs text-muted-foreground">
            {current}
          </span>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2 sm:contents">
        <div className="space-y-1 sm:space-y-0">
          <span
            aria-hidden="true"
            className="block text-xs font-medium text-muted-foreground sm:hidden"
          >
            {targetColumnLabel}
          </span>

          <div className="relative">
            <NumberInput
              id={id}
              allowsDecimals
              maxLength={MAX_PERCENT_LENGTH}
              aria-label={targetAriaLabel}
              aria-invalid={error?.message !== undefined}
              aria-describedby={describedBy === '' ? undefined : describedBy}
              className="pr-7 text-right tabular-nums"
              {...field}
            />

            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 right-2.5 flex items-center text-sm text-muted-foreground"
            >
              {tForm('percentSign')}
            </span>
          </div>
        </div>

        <div className="space-y-1 sm:space-y-0">
          <span
            aria-hidden="true"
            className="block text-xs font-medium text-muted-foreground sm:hidden"
          >
            {toleranceColumnLabel}
          </span>

          <div className="relative">
            <NumberInput
              allowsDecimals
              maxLength={MAX_PERCENT_LENGTH}
              aria-label={toleranceAriaLabel}
              placeholder={tolerancePlaceholder}
              aria-invalid={toleranceError?.message !== undefined}
              aria-describedby={
                toleranceError?.message !== undefined ? errorId : undefined
              }
              className="pr-6 text-right tabular-nums"
              {...toleranceField}
            />

            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 right-2 flex items-center text-xs text-muted-foreground"
            >
              {tForm('percentSign')}
            </span>
          </div>
        </div>
      </div>

      {hasError && (
        <p id={errorId} className="text-sm text-negative sm:col-span-3">
          {error?.message ?? toleranceError?.message}
        </p>
      )}
    </li>
  );
};

type TargetTotalStatusBarProps<T extends FieldValues, TOutput = T> = {
  control: Control<T, unknown, TOutput>;
  keys: ReadonlyArray<string>;
  hasPlan: boolean;
  submitCount: number;
  serverError?: string;
  onClearAll: VoidFunction;
};

export const TargetTotalStatusBar = <T extends FieldValues, TOutput = T>({
  control,
  keys,
  hasPlan,
  submitCount,
  serverError,
  onClearAll
}: TargetTotalStatusBarProps<T, TOutput>) => {
  const tForm = useTranslations('investments.allocation.targets.form');
  const tValidation = useTranslations('validation');
  const format = useFormat();
  const percents = useWatch({
    control,
    name: 'percents' as FieldPath<T>
  }) as Record<string, string | undefined> | undefined;
  const totalUnits = totalUnitsForKeys(keys, percents ?? {}, format);
  const isWhole = totalUnits === WHOLE_PERCENT_UNITS;
  const canSave = isWhole || (totalUnits === 0n && hasPlan);
  const showsTotalIssue = submitCount > 0 && !canSave;
  const whole = format.formatPercent(shareOfPercentUnits(WHOLE_PERCENT_UNITS));
  const total = format.formatPercent(shareOfPercentUnits(totalUnits));
  const hasAnyValue = Object.values(percents ?? {}).some(
    (entry) => (entry ?? '').trim() !== ''
  );

  const statusText = (() => {
    if (isWhole) return tForm('status.whole', { whole });
    if (totalUnits === 0n && hasPlan) return tForm('status.cleared');
    if (totalUnits < WHOLE_PERCENT_UNITS)
      return tForm('status.short', {
        total,
        remaining: format.formatPercent(
          shareOfPercentUnits(WHOLE_PERCENT_UNITS - totalUnits)
        )
      });

    return tForm('status.over', {
      total,
      whole,
      over: format.formatPercent(
        shareOfPercentUnits(totalUnits - WHOLE_PERCENT_UNITS)
      )
    });
  })();

  return (
    <div className="shrink-0 space-y-1.5 border-t bg-muted/30 px-5 py-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p
          role="status"
          className={cn(
            'text-sm font-medium tabular-nums',
            showsTotalIssue
              ? 'text-negative'
              : isWhole
                ? 'text-positive'
                : undefined
          )}
        >
          {statusText}
        </p>

        {hasAnyValue && (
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

      {showsTotalIssue && (
        <p role="alert" className="text-sm text-negative">
          {tValidation('targets.notWhole', { total, whole })}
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
