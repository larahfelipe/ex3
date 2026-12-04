import { useId, useMemo, useState, type FC } from 'react';
import {
  useForm,
  useWatch,
  type FieldError,
  type UseFormRegisterReturn
} from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'use-intl';
import { z } from 'zod';

import type {
  AllocationTarget,
  InstrumentType,
  PortfolioAllocation
} from '@/app/api/v1/portfolio';
import { INSTRUMENT_TYPES } from '@/common/constants';
import { NumberInput } from '@/components/number-input';
import { SubmitButton } from '@/components/submit-button';
import {
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Label
} from '@/components/ui';
import { useRevalidateOnLocaleChange } from '@/hooks/use-revalidate-on-locale-change';
import { useFormat, type Format } from '@/i18n/format';
import { srOnly } from '@/i18n/rich-text';
import type { Translator } from '@/i18n/translator';
import {
  isTargetPercent,
  percentOfShare,
  percentUnitsOf,
  shareOfPercent,
  shareOfPercentUnits,
  WHOLE_PERCENT_UNITS
} from '@/lib/allocation-targets';
import { presentSubmitError } from '@/lib/submit-error';
import { cn } from '@/lib/utils';
import type { DecimalString } from '@/types';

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

type TargetFieldProps = Record<'type', InstrumentType> &
  Record<'current', string | null> &
  Partial<Record<'error' | 'toleranceError', FieldError>> &
  Record<'field' | 'toleranceField', UseFormRegisterReturn>;

const MAX_PERCENT_LENGTH = '100.00'.length;

const targetPercentOf = (text: string, { readDecimal }: Format) => {
  const reading = readDecimal(text.trim());

  return reading.outcome === 'read' && isTargetPercent(reading.value)
    ? reading.value
    : null;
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

const percentsOf = ({ targets }: PortfolioAllocation) =>
  Object.fromEntries(
    INSTRUMENT_TYPES.map((type) => {
      const target = targets?.find((planned) => planned.type === type)?.target;

      return [
        type,
        target === undefined || target === '0' ? '' : percentOfShare(target)
      ];
    })
  ) as Record<InstrumentType, string>;

const tolerancesOf = ({ targets }: PortfolioAllocation) =>
  Object.fromEntries(
    INSTRUMENT_TYPES.map((type) => {
      const tolerance = targets?.find(
        (planned) => planned.type === type
      )?.tolerance;

      return [type, tolerance === undefined ? '' : percentOfShare(tolerance)];
    })
  ) as Record<InstrumentType, string>;

const totalUnitsOf = (
  percents: Record<InstrumentType, string>,
  format: Format
) =>
  INSTRUMENT_TYPES.reduce((sum, type) => {
    const percent = targetPercentOf(percents[type], format);

    return percent === null ? sum : sum + percentUnitsOf(percent);
  }, 0n);

const TargetField: FC<TargetFieldProps> = ({
  type,
  current,
  error,
  toleranceError,
  field,
  toleranceField
}) => {
  const t = useTranslations('investments');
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
        <Label htmlFor={id}>
          {t.rich('allocation.targets.form.fieldLabel', {
            type: t(`instrumentTypes.${type}`),
            hidden: srOnly
          })}
        </Label>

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
          aria-invalid={error?.message !== undefined}
          aria-describedby={describedBy === '' ? undefined : describedBy}
          className="pr-7 text-right tabular-nums"
          {...field}
        />

        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-2.5 flex items-center text-sm text-muted-foreground"
        >
          {t('allocation.targets.form.percentSign')}
        </span>
      </div>

      <div className="relative w-20">
        <NumberInput
          allowsDecimals
          maxLength={MAX_PERCENT_LENGTH}
          aria-label={t('allocation.targets.form.toleranceAria', {
            type: t(`instrumentTypes.${type}`)
          })}
          placeholder={t('allocation.targets.form.tolerancePlaceholder')}
          aria-invalid={toleranceError?.message !== undefined}
          className="pr-6 text-right tabular-nums"
          {...toleranceField}
        />

        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-2 flex items-center text-xs text-muted-foreground"
        >
          {t('allocation.targets.form.percentSign')}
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

export const AllocationTargetsDialog: FC<AllocationTargetsDialogProps> = ({
  allocation,
  onCancel,
  onSubmit
}) => {
  const t = useTranslations('investments.allocation.targets.form');
  const tValidation = useTranslations('validation');
  const tErrors = useTranslations('errors');
  const tActions = useTranslations('common.actions');
  const format = useFormat();
  const formId = useId();
  const [isSaving, setIsSaving] = useState(false);
  const schema = useMemo(
    () => targetsSchemaFor(tValidation, format),
    [tValidation, format]
  );
  const hasPlan = allocation.targets !== undefined;

  const {
    register,
    control,
    handleSubmit,
    setError,
    trigger,
    formState: { errors, isDirty, isSubmitting, submitCount }
  } = useForm<TargetsFormInput, unknown, TargetsFormOutput>({
    mode: 'onChange',
    resolver: zodResolver(schema),
    defaultValues: {
      percents: percentsOf(allocation),
      tolerances: tolerancesOf(allocation)
    }
  });

  useRevalidateOnLocaleChange(errors, trigger);

  const percents = useWatch({ control, name: 'percents' });
  const totalUnits = totalUnitsOf(percents, format);
  const isWhole = totalUnits === WHOLE_PERCENT_UNITS;
  const canSave = isWhole || (totalUnits === 0n && hasPlan);
  const showsTotalIssue = submitCount > 0 && !canSave;
  const whole = format.formatPercent(shareOfPercentUnits(WHOLE_PERCENT_UNITS));
  const total = format.formatPercent(shareOfPercentUnits(totalUnits));
  const status = (() => {
    if (isWhole) return t('status.whole', { whole });
    if (totalUnits === 0n && hasPlan) return t('status.cleared');
    if (totalUnits < WHOLE_PERCENT_UNITS)
      return t('status.short', {
        total,
        remaining: format.formatPercent(
          shareOfPercentUnits(WHOLE_PERCENT_UNITS - totalUnits)
        )
      });

    return t('status.over', {
      total,
      whole,
      over: format.formatPercent(
        shareOfPercentUnits(totalUnits - WHOLE_PERCENT_UNITS)
      )
    });
  })();

  const heldShareOf = (type: InstrumentType) => {
    const held = allocation.byType.find((group) => group.type === type);

    if (held === undefined) return t('notHeld');

    return held.allocation === undefined
      ? null
      : t('current', { share: format.formatPercent(held.allocation) });
  };

  const submitTargets = async ({
    percents: typed,
    tolerances: typedTolerances
  }: TargetsFormOutput) => {
    if (!canSave) return;

    setIsSaving(true);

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
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog
      open
      onOpenChange={() => {
        if (!isSaving) onCancel();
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
            className="grid gap-3"
            onSubmit={handleSubmit(submitTargets)}
          >
            <div className="grid grid-cols-[minmax(0,1fr)_6rem_5rem] items-center gap-2 border-b pb-1.5 text-xs font-medium text-muted-foreground">
              <span>{t('classColumn')}</span>

              <span className="text-right">{t('targetColumn')}</span>

              <span className="text-right">{t('toleranceColumn')}</span>
            </div>

            <ul className="divide-y">
              {INSTRUMENT_TYPES.map((type) => (
                <TargetField
                  key={type}
                  type={type}
                  current={heldShareOf(type)}
                  error={errors.percents?.[type]}
                  toleranceError={errors.tolerances?.[type]}
                  field={register(`percents.${type}`)}
                  toleranceField={register(`tolerances.${type}`)}
                />
              ))}
            </ul>

            <p
              role="status"
              className={cn(
                'rounded-md bg-muted/50 px-3 py-2 text-sm font-medium tabular-nums',
                showsTotalIssue && 'text-negative'
              )}
            >
              {status}
            </p>

            {showsTotalIssue && (
              <p role="alert" className="text-sm text-negative">
                {tValidation('targets.notWhole', { total, whole })}
              </p>
            )}

            {errors.root?.server?.message !== undefined && (
              <p role="alert" className="text-sm text-negative">
                {errors.root.server.message}
              </p>
            )}
          </form>
        </DialogBody>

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
