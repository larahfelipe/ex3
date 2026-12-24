'use client';

import { useId, useMemo, type FC } from 'react';
import { useForm } from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'use-intl';

import type {
  FixedIncomeDetails,
  FixedIncomeInstrumentType,
  UpdateFixedIncomeInput
} from '@/app/api/v1/assets';
import type { PositionDetail } from '@/app/api/v1/portfolio';
import { FixedIncomeFields } from '@/components/fixed-income-fields';
import {
  FIXED_INCOME_TYPES,
  fixedIncomeFieldOfPath,
  fixedIncomeSchemaFor,
  type FixedIncomeFormOutput,
  type FixedIncomeFormValues
} from '@/components/fixed-income-form-schema';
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
import { presentSubmitError } from '@/lib/submit-error';

type EditFixedIncomeDialogProps = {
  position: PositionDetail;
  fixedIncome: FixedIncomeDetails;
  onCancel: VoidFunction;
  onConfirm: (fixedIncome: UpdateFixedIncomeInput) => Promise<unknown>;
};

const fixedIncomeTypeOf = (
  type: PositionDetail['type']
): FixedIncomeInstrumentType =>
  FIXED_INCOME_TYPES.find((item) => item === type) ?? 'BOND';

export const EditFixedIncomeDialog: FC<EditFixedIncomeDialogProps> = ({
  position,
  fixedIncome,
  onCancel,
  onConfirm
}) => {
  const t = useTranslations('investments.asset.fixedIncome');
  const tFields = useTranslations('investments.assets.add.fixedIncome');
  const tActions = useTranslations('common.actions');
  const tErrors = useTranslations('errors');
  const format = useFormat();
  const formId = useId();

  const schema = useMemo(
    () => fixedIncomeSchemaFor(tFields, format, false),
    [tFields, format]
  );

  const {
    control,
    register,
    handleSubmit,
    setError,
    trigger,
    formState: { errors, isDirty, isSubmitting }
  } = useForm<FixedIncomeFormValues, unknown, FixedIncomeFormOutput>({
    mode: 'onChange',
    resolver: zodResolver(schema),
    defaultValues: {
      symbol: position.symbol,
      name: position.name,
      type: fixedIncomeTypeOf(position.type),
      indexer: fixedIncome.indexer,
      rate: format.decimalInputTextOf(fixedIncome.rate),
      issueDate: fixedIncome.issueDate,
      applicationDate: fixedIncome.applicationDate ?? '',
      maturityDate: fixedIncome.maturityDate ?? '',
      liquidity: fixedIncome.liquidity ?? '',
      isTaxExempt: fixedIncome.isTaxExempt
    }
  });

  useRevalidateOnLocaleChange(errors, trigger);

  const submitForm = async (values: FixedIncomeFormOutput) => {
    try {
      await onConfirm({
        name: values.name,
        type: values.type,
        indexer: values.indexer,
        rate: values.rate,
        issueDate: values.issueDate,
        applicationDate: values.applicationDate || null,
        maturityDate: values.maturityDate || null,
        liquidity: values.liquidity,
        isTaxExempt: values.isTaxExempt
      });
    } catch (failure) {
      presentSubmitError(failure, {
        setError,
        fieldOf: fixedIncomeFieldOfPath,
        t: tErrors,
        fallbackMessage: t('editFailed')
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
          <DialogTitle>
            {t('editTitle', { symbol: position.symbol })}
          </DialogTitle>

          <DialogDescription>{t('editDescription')}</DialogDescription>
        </DialogHeader>

        <DialogBody>
          <form
            id={formId}
            noValidate
            className="grid gap-4 sm:grid-cols-2"
            onSubmit={handleSubmit(submitForm)}
          >
            <FixedIncomeFields
              control={control}
              register={register}
              errors={errors}
            />

            {errors.root?.server?.message !== undefined && (
              <p role="alert" className="text-sm text-negative sm:col-span-2">
                {errors.root.server.message}
              </p>
            )}
          </form>
        </DialogBody>

        <DialogFooter>
          <Button variant="outline" disabled={isSubmitting} onClick={onCancel}>
            {tActions('cancel')}
          </Button>

          <SubmitButton
            form={formId}
            isPending={isSubmitting}
            disabled={!isDirty}
          >
            {tActions('saveChanges')}
          </SubmitButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
