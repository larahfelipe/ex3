'use client';

import { useId, type FC } from 'react';
import type { FieldError, UseFormRegisterReturn } from 'react-hook-form';

import { useTranslations } from 'use-intl';

import { NumberInput } from '@/components/number-input';
import { Label } from '@/components/ui';

import { MAX_PERCENT_LENGTH } from './asset-allocation-targets-schema';

type AssetTargetRowProps = {
  symbol: string;
  current: string | null;
  error?: FieldError;
  toleranceError?: FieldError;
  field: UseFormRegisterReturn;
  toleranceField: UseFormRegisterReturn;
};

export const AssetTargetRow: FC<AssetTargetRowProps> = ({
  symbol,
  current,
  error,
  toleranceError,
  field,
  toleranceField
}) => {
  const t = useTranslations('investments.allocation.targets.assetForm');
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
    <li className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-2 gap-y-1 py-2.5">
      <div className="flex min-w-0 flex-col gap-0.5">
        <Label htmlFor={id}>{symbol}</Label>

        {current !== null && (
          <span id={currentId} className="text-xs text-muted-foreground">
            {current}
          </span>
        )}
      </div>

      <div className="relative w-24">
        <NumberInput
          id={id}
          allowsDecimals
          maxLength={MAX_PERCENT_LENGTH}
          aria-label={t('targetAria', { symbol })}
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

      <div className="relative w-20">
        <NumberInput
          allowsDecimals
          maxLength={MAX_PERCENT_LENGTH}
          aria-label={t('toleranceAria', { symbol })}
          placeholder={t('tolerancePlaceholder')}
          aria-invalid={toleranceError?.message !== undefined}
          aria-describedby={hasError ? errorId : undefined}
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

      {hasError && (
        <p id={errorId} className="col-span-3 text-sm text-negative">
          {error?.message ?? toleranceError?.message}
        </p>
      )}
    </li>
  );
};
