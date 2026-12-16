'use client';

import { useId, useMemo, useState, type FC } from 'react';
import { useController, useForm } from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'use-intl';

import type {
  PortfolioGoal,
  SimulatePortfolioGoalResponseData
} from '@/app/api/v1/portfolio';
import { currencyFractionDigits } from '@/common/utils';
import { Metric, Money } from '@/components/financial';
import { FormField } from '@/components/form-field';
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
  DialogTitle
} from '@/components/ui';
import { useSimulatePortfolioGoal } from '@/hooks/use-portfolio';
import { useRevalidateOnLocaleChange } from '@/hooks/use-revalidate-on-locale-change';
import { useFormat, type Format } from '@/i18n/format';
import { roundDecimal } from '@/lib/decimal';
import { presentSubmitError } from '@/lib/submit-error';
import { cn } from '@/lib/utils';

import {
  annualFractionToPercent,
  DEFAULT_ANNUAL_RETURN_PERCENT,
  simulatorFieldOfPath,
  simulatorSchemaFor,
  type SimulatorInput,
  type SimulatorOutput
} from './goal-form-schema';

type GoalSimulatorDialogProps = {
  goal: PortfolioGoal;
  onClose: VoidFunction;
};

export const simulatorDefaultValuesOf = (
  goal: PortfolioGoal,
  format: Format
): SimulatorInput => ({
  monthlyContribution:
    goal.requiredMonthlyContribution !== undefined
      ? format.decimalInputTextOf(
          roundDecimal(
            goal.requiredMonthlyContribution,
            currencyFractionDigits(goal.currency)
          )
        )
      : '',
  expectedAnnualReturn:
    goal.expectedAnnualReturn !== null &&
    goal.expectedAnnualReturn !== undefined
      ? format.decimalInputTextOf(
          annualFractionToPercent(goal.expectedAnnualReturn)
        )
      : DEFAULT_ANNUAL_RETURN_PERCENT
});

export const GoalSimulatorDialog: FC<GoalSimulatorDialogProps> = ({
  goal,
  onClose
}) => {
  const t = useTranslations('investments.goals.simulator');
  const tTargets = useTranslations('investments.allocation.targets.form');
  const tActions = useTranslations('common.actions');
  const tErrors = useTranslations('errors');
  const format = useFormat();
  const formId = useId();
  const { mutateAsync: simulateGoal } = useSimulatePortfolioGoal();
  const [result, setResult] =
    useState<SimulatePortfolioGoalResponseData | null>(null);
  const [submittedKey, setSubmittedKey] = useState<string | null>(null);

  const schema = useMemo(() => simulatorSchemaFor(t, format), [t, format]);

  const {
    control: formControl,
    handleSubmit,
    setError,
    trigger,
    formState: { errors, isSubmitting }
  } = useForm<SimulatorInput, unknown, SimulatorOutput>({
    mode: 'onChange',
    resolver: zodResolver(schema),
    defaultValues: simulatorDefaultValuesOf(goal, format)
  });

  useRevalidateOnLocaleChange(errors, trigger);

  const { field: monthlyField } = useController({
    name: 'monthlyContribution',
    control: formControl
  });
  const { field: annualReturnField } = useController({
    name: 'expectedAnnualReturn',
    control: formControl
  });

  const currentInputKey = `${monthlyField.value}|${annualReturnField.value}`;
  const isResultStale =
    result !== null &&
    submittedKey !== null &&
    currentInputKey !== submittedKey;

  const submitSimulation = async (values: SimulatorOutput) => {
    try {
      const { data } = await simulateGoal({
        goalId: goal.id,
        monthlyContribution: values.monthlyContribution,
        expectedAnnualReturn: values.expectedAnnualReturn
      });
      setResult(data);
      setSubmittedKey(`${monthlyField.value}|${annualReturnField.value}`);
    } catch (error) {
      presentSubmitError(error, {
        setError,
        fieldOf: simulatorFieldOfPath,
        t: tErrors,
        fallbackMessage: t('failed')
      });
    }
  };

  const estimatedMonths = result?.monthsToGoal ?? null;
  const years = estimatedMonths === null ? 0 : Math.floor(estimatedMonths / 12);
  const months = estimatedMonths === null ? 0 : estimatedMonths % 12;

  return (
    <Dialog
      open
      onOpenChange={() => {
        if (!isSubmitting) onClose();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="wrap-anywhere">
            {t('title', { name: goal.name })}
          </DialogTitle>

          <DialogDescription>{t('description')}</DialogDescription>
        </DialogHeader>

        <DialogBody>
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground tabular-nums">
              {t.rich('goalSummary', {
                current: () => (
                  <strong className="font-medium text-foreground">
                    <Money
                      value={goal.currentAmount}
                      currency={goal.currency}
                    />
                  </strong>
                ),
                target: () => (
                  <strong className="font-medium text-foreground">
                    <Money value={goal.targetAmount} currency={goal.currency} />
                  </strong>
                )
              })}
            </p>

            <form
              id={formId}
              noValidate
              className="grid gap-4 sm:grid-cols-2"
              onSubmit={handleSubmit(submitSimulation)}
            >
              <FormField
                label={t('monthlyContribution')}
                error={errors.monthlyContribution?.message}
              >
                {(control) => (
                  <div className="flex">
                    <span
                      aria-hidden="true"
                      className="-mr-px inline-flex h-(--field-height) min-w-11 shrink-0 items-center justify-center rounded-l-md border border-input bg-muted/50 px-2.5 text-sm font-medium text-muted-foreground"
                    >
                      {format.currencySymbolOf(goal.currency)}
                    </span>

                    <NumberInput
                      {...control}
                      allowsDecimals
                      ref={monthlyField.ref}
                      name={monthlyField.name}
                      value={monthlyField.value}
                      className="rounded-l-none tabular-nums focus-visible:z-10"
                      onChange={({ target }) =>
                        monthlyField.onChange(target.value)
                      }
                      onBlur={monthlyField.onBlur}
                    />
                  </div>
                )}
              </FormField>

              <FormField
                isOptional
                label={t('annualReturn')}
                hint={t('annualReturnHint')}
                error={errors.expectedAnnualReturn?.message}
              >
                {(control) => (
                  <div className="relative">
                    <NumberInput
                      {...control}
                      allowsDecimals
                      ref={annualReturnField.ref}
                      name={annualReturnField.name}
                      value={annualReturnField.value}
                      className="pr-7 tabular-nums"
                      onChange={({ target }) =>
                        annualReturnField.onChange(target.value)
                      }
                      onBlur={annualReturnField.onBlur}
                    />

                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-y-0 right-2.5 flex items-center text-sm text-muted-foreground"
                    >
                      {tTargets('percentSign')}
                    </span>
                  </div>
                )}
              </FormField>

              {errors.root?.server?.message !== undefined && (
                <p role="alert" className="text-sm text-negative sm:col-span-2">
                  {errors.root.server.message}
                </p>
              )}
            </form>

            <div
              aria-live="polite"
              className={cn(
                'space-y-3 rounded-lg border bg-muted/30 p-4 text-sm transition-opacity',
                isResultStale && 'opacity-60'
              )}
            >
              {result === null ? (
                <p className="text-muted-foreground">{t('prompt')}</p>
              ) : (
                <>
                  {!result.achievable || estimatedMonths === null ? (
                    <p className="text-muted-foreground">{t('unreachable')}</p>
                  ) : estimatedMonths === 0 ? (
                    <p className="font-medium text-positive">{t('achieved')}</p>
                  ) : months === 0 ? (
                    <p className="font-medium">
                      {t('horizonYearsOnly', { years })}
                    </p>
                  ) : (
                    <p className="font-medium">
                      {t('horizon', { years, months })}
                    </p>
                  )}

                  <p className="text-xs text-muted-foreground">
                    {t('assumption', {
                      rate: format.formatPercent(result.expectedAnnualReturn)
                    })}
                  </p>

                  {result.achievable && (
                    <dl className="grid grid-cols-2 gap-3 border-t pt-3 sm:grid-cols-3">
                      <Metric
                        label={t('projectedAmount')}
                        className="col-span-2 sm:col-span-1"
                      >
                        <Money
                          value={result.projectedAmount}
                          currency={goal.currency}
                        />
                      </Metric>

                      <Metric label={t('totalContributed')}>
                        <Money
                          value={result.totalContributed}
                          currency={goal.currency}
                        />
                      </Metric>

                      <Metric label={t('totalGrowth')}>
                        <Money
                          value={result.totalGrowth}
                          currency={goal.currency}
                        />
                      </Metric>
                    </dl>
                  )}
                </>
              )}
            </div>
          </div>
        </DialogBody>

        <DialogFooter>
          <Button variant="outline" disabled={isSubmitting} onClick={onClose}>
            {tActions('close')}
          </Button>

          <SubmitButton form={formId} isPending={isSubmitting}>
            {t('submit')}
          </SubmitButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
