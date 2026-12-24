'use client';

import { useId, useMemo, type FC } from 'react';
import { useForm } from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'use-intl';

import type {
  AllocationTarget,
  InstrumentType,
  PortfolioAllocation
} from '@/app/api/v1/portfolio';
import { INSTRUMENT_TYPES } from '@/common/constants';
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
import { useFormat, type Format } from '@/i18n/format';
import { srOnly } from '@/i18n/rich-text';
import type { Translator } from '@/i18n/translator';
import {
  percentOfShare,
  shareOfPercent,
  WHOLE_PERCENT_UNITS
} from '@/lib/allocation-targets';
import { presentSubmitError } from '@/lib/submit-error';
import { cn } from '@/lib/utils';
import * as z from '@/lib/zod';
import type { DecimalString } from '@/types';

import { targetPercentOf } from './asset-allocation-targets-schema';
import {
  TARGET_COLUMNS_GRID_CLASS,
  TargetPercentRow,
  TargetTotalStatusBar,
  totalUnitsForKeys
} from './targets-dialog-shared';

type AllocationTargetsDialogProps = Record<'allocation', PortfolioAllocation> &
  Record<'onCancel', VoidFunction> &
  Record<'onSubmit', (targets: Array<AllocationTarget>) => Promise<unknown>>;

type TargetsFormInput = {
  percents: Record<InstrumentType, string>;
  tolerances: Record<InstrumentType, string>;
};

type TargetsFormOutput = {
  percents: Record<InstrumentType, DecimalString | null>;
  tolerances: Record<InstrumentType, DecimalString | null>;
};

const targetsSchemaFor = (t: Translator<'validation'>, format: Format) => {
  const percentField = z
    .string()
    .trim()
    .transform((text, ctx) => {
      if (text === '') return null;

      const percent = targetPercentOf(text, format);

      if (percent === null) {
        ctx.addIssue({ code: 'custom', message: t('targets.invalid') });

        return z.NEVER;
      }

      return percent;
    });

  return z.object({
    percents: z.object(
      Object.fromEntries(
        INSTRUMENT_TYPES.map((type) => [type, percentField])
      ) as Record<InstrumentType, typeof percentField>
    ),
    tolerances: z.object(
      Object.fromEntries(
        INSTRUMENT_TYPES.map((type) => [type, percentField])
      ) as Record<InstrumentType, typeof percentField>
    )
  });
};

const emptyRecord = () =>
  Object.fromEntries(INSTRUMENT_TYPES.map((type) => [type, ''])) as Record<
    InstrumentType,
    string
  >;

export const percentsOf = (
  { targets }: PortfolioAllocation,
  format: Format
) => {
  const byType = new Map(targets?.map((planned) => [planned.type, planned]));

  return Object.fromEntries(
    INSTRUMENT_TYPES.map((type) => {
      const target = byType.get(type)?.target;

      return [
        type,
        target === undefined || target === '0'
          ? ''
          : format.decimalInputTextOf(percentOfShare(target))
      ];
    })
  ) as Record<InstrumentType, string>;
};

export const tolerancesOf = (
  { targets }: PortfolioAllocation,
  format: Format
) => {
  const byType = new Map(targets?.map((planned) => [planned.type, planned]));

  return Object.fromEntries(
    INSTRUMENT_TYPES.map((type) => {
      const tolerance = byType.get(type)?.tolerance;

      return [
        type,
        tolerance === undefined
          ? ''
          : format.decimalInputTextOf(percentOfShare(tolerance))
      ];
    })
  ) as Record<InstrumentType, string>;
};

export const AllocationTargetsDialog: FC<AllocationTargetsDialogProps> = ({
  allocation,
  onCancel,
  onSubmit
}) => {
  const t = useTranslations('investments.allocation.targets.form');
  const tInvestments = useTranslations('investments');
  const tValidation = useTranslations('validation');
  const tErrors = useTranslations('errors');
  const tActions = useTranslations('common.actions');
  const format = useFormat();
  const formId = useId();
  const schema = useMemo(
    () => targetsSchemaFor(tValidation, format),
    [tValidation, format]
  );
  const heldByType = useMemo(
    () => new Map(allocation.byType.map((group) => [group.type, group])),
    [allocation.byType]
  );
  const hasPlan = allocation.targets !== undefined;

  const {
    register,
    control,
    getValues,
    reset,
    handleSubmit,
    setError,
    trigger,
    formState: { errors, isDirty, isSubmitting, submitCount }
  } = useForm<TargetsFormInput, unknown, TargetsFormOutput>({
    mode: 'onChange',
    resolver: zodResolver(schema),
    defaultValues: {
      percents: percentsOf(allocation, format),
      tolerances: tolerancesOf(allocation, format)
    }
  });

  useRevalidateOnLocaleChange(errors, trigger);

  const heldShareOf = (type: InstrumentType) => {
    const held = heldByType.get(type);

    if (held === undefined) return t('notHeld');

    return held.allocation === undefined
      ? null
      : t('current', { share: format.formatPercent(held.allocation) });
  };

  const clearAll = () => {
    reset(
      { percents: emptyRecord(), tolerances: emptyRecord() },
      { keepDefaultValues: true }
    );
  };

  const submitTargets = async ({
    percents: typed,
    tolerances: typedTolerances
  }: TargetsFormOutput) => {
    const totalUnits = totalUnitsForKeys(
      INSTRUMENT_TYPES,
      getValues('percents'),
      format
    );
    const canSave =
      totalUnits === WHOLE_PERCENT_UNITS || (totalUnits === 0n && hasPlan);

    if (!canSave) return;

    try {
      await onSubmit(
        INSTRUMENT_TYPES.flatMap((type) => {
          const percent = typed[type];
          const tolerance = typedTolerances[type];

          return percent === null
            ? []
            : [
                {
                  type,
                  share: shareOfPercent(percent),
                  tolerance:
                    tolerance === null ? null : shareOfPercent(tolerance)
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
              <span>{t('classColumn')}</span>

              <span className="text-right">{t('targetColumn')}</span>

              <span className="text-right">{t('toleranceColumn')}</span>
            </div>

            <ul className="divide-y">
              {INSTRUMENT_TYPES.map((type) => {
                const typeName = tInvestments(`instrumentTypes.${type}`);

                return (
                  <TargetPercentRow
                    key={type}
                    label={tInvestments.rich(
                      'allocation.targets.form.fieldLabel',
                      { type: typeName, hidden: srOnly }
                    )}
                    current={heldShareOf(type)}
                    targetColumnLabel={t('targetColumn')}
                    toleranceColumnLabel={t('toleranceColumn')}
                    toleranceAriaLabel={t('toleranceAria', { type: typeName })}
                    tolerancePlaceholder={t('tolerancePlaceholder')}
                    error={errors.percents?.[type]}
                    toleranceError={errors.tolerances?.[type]}
                    field={register(`percents.${type}`)}
                    toleranceField={register(`tolerances.${type}`)}
                  />
                );
              })}
            </ul>
          </form>
        </DialogBody>

        <TargetTotalStatusBar
          control={control}
          keys={INSTRUMENT_TYPES}
          hasPlan={hasPlan}
          submitCount={submitCount}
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
