'use client';

import { useId } from 'react';
import {
  useController,
  useWatch,
  type Control,
  type FieldErrors,
  type UseFormRegister
} from 'react-hook-form';

import { useTranslations } from 'use-intl';

import { INSTRUMENT_LIMITS } from '@/common/constants';
import { DatePicker } from '@/components/date-picker';
import { FormField } from '@/components/form-field';
import { NumberInput } from '@/components/number-input';
import {
  Button,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Switch
} from '@/components/ui';

import {
  FIXED_INCOME_INDEXES,
  FIXED_INCOME_TYPES,
  type FixedIncomeFormOutput,
  type FixedIncomeFormValues
} from './fixed-income-form-schema';

type DateFieldName = 'issueDate' | 'maturityDate' | 'applicationDate';

type FixedIncomeDateFieldProps = {
  control: Control<FixedIncomeFormValues, unknown, FixedIncomeFormOutput>;
  name: DateFieldName;
  label: string;
  hint?: string;
  error?: string;
  isOptional?: boolean;
  clearLabel?: string;
  className?: string;
};

const FixedIncomeDateField = ({
  control: formControl,
  name,
  clearLabel,
  ...fieldProps
}: FixedIncomeDateFieldProps) => {
  const { field } = useController({ name, control: formControl });

  return (
    <FormField
      {...fieldProps}
      action={
        fieldProps.isOptional && clearLabel && field.value !== '' ? (
          <Button
            type="button"
            variant="ghost"
            size="xxs"
            className="text-muted-foreground"
            onClick={() => field.onChange('')}
          >
            {clearLabel}
          </Button>
        ) : undefined
      }
    >
      {(control) => (
        <DatePicker
          id={control.id}
          ref={field.ref}
          name={field.name}
          value={field.value}
          aria-invalid={control['aria-invalid']}
          aria-describedby={control['aria-describedby']}
          onValueChange={field.onChange}
          onBlur={field.onBlur}
        />
      )}
    </FormField>
  );
};

type FixedIncomeFieldsProps = {
  control: Control<FixedIncomeFormValues, unknown, FixedIncomeFormOutput>;
  register: UseFormRegister<FixedIncomeFormValues>;
  errors: FieldErrors<FixedIncomeFormValues>;
  showSymbol?: boolean;
  showUnitHint?: boolean;
};

export const FixedIncomeFields = ({
  control,
  register,
  errors,
  showSymbol = false,
  showUnitHint = false
}: FixedIncomeFieldsProps) => {
  const t = useTranslations('investments.assets.add.fixedIncome');
  const tTypes = useTranslations('investments.instrumentTypes');
  const tClear = useTranslations('investments.positions');
  const taxExemptId = useId();

  const selectedIndexer = useWatch({ control, name: 'indexer' });
  const { field: symbolField } = useController({ name: 'symbol', control });
  const { field: typeField } = useController({ name: 'type', control });
  const { field: indexerField } = useController({ name: 'indexer', control });
  const { field: rateField } = useController({ name: 'rate', control });
  const { field: taxExemptField } = useController({
    name: 'isTaxExempt',
    control
  });

  return (
    <>
      {showSymbol && (
        <FormField
          label={t('symbol')}
          hint={t('symbolHint')}
          error={errors.symbol?.message}
        >
          {(control) => (
            <Input
              {...control}
              ref={symbolField.ref}
              name={symbolField.name}
              maxLength={INSTRUMENT_LIMITS.FixedIncomeSymbolMaxLength}
              autoCapitalize="characters"
              placeholder={t('symbolPlaceholder')}
              value={symbolField.value}
              onChange={({ target }) =>
                symbolField.onChange(target.value.toUpperCase())
              }
              onBlur={symbolField.onBlur}
            />
          )}
        </FormField>
      )}

      <FormField
        label={t('type')}
        error={errors.type?.message}
        className={!showSymbol ? 'sm:col-span-2' : undefined}
      >
        {(control) => (
          <Select value={typeField.value} onValueChange={typeField.onChange}>
            <SelectTrigger {...control}>
              <SelectValue />
            </SelectTrigger>

            <SelectContent>
              {FIXED_INCOME_TYPES.map((type) => (
                <SelectItem key={type} value={type}>
                  {tTypes(type)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </FormField>

      <FormField
        label={t('name')}
        error={errors.name?.message}
        className="sm:col-span-2"
      >
        {(control) => (
          <Input
            {...control}
            maxLength={INSTRUMENT_LIMITS.FixedIncomeNameMaxLength}
            placeholder={t('namePlaceholder')}
            {...register('name')}
          />
        )}
      </FormField>

      <FormField label={t('indexer')} error={errors.indexer?.message}>
        {(control) => (
          <Select
            value={indexerField.value}
            onValueChange={indexerField.onChange}
          >
            <SelectTrigger {...control}>
              <SelectValue />
            </SelectTrigger>

            <SelectContent>
              {FIXED_INCOME_INDEXES.map((indexer) => (
                <SelectItem key={indexer} value={indexer}>
                  {t(`indexers.${indexer}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </FormField>

      <FormField
        label={t('rate')}
        hint={t(`rateHints.${selectedIndexer}`)}
        error={errors.rate?.message}
      >
        {(control) => (
          <NumberInput
            {...control}
            allowsDecimals
            ref={rateField.ref}
            name={rateField.name}
            value={rateField.value}
            onChange={({ target }) => rateField.onChange(target.value)}
            onBlur={rateField.onBlur}
          />
        )}
      </FormField>

      <FixedIncomeDateField
        control={control}
        name="issueDate"
        label={t('issueDate')}
        error={errors.issueDate?.message}
      />

      <FixedIncomeDateField
        isOptional
        control={control}
        name="maturityDate"
        label={t('maturityDate')}
        error={errors.maturityDate?.message}
        clearLabel={tClear('clear')}
      />

      <FixedIncomeDateField
        isOptional
        control={control}
        name="applicationDate"
        label={t('applicationDate')}
        hint={t('applicationDateHint')}
        error={errors.applicationDate?.message}
        clearLabel={tClear('clear')}
        className="sm:col-span-2"
      />

      <FormField
        isOptional
        label={t('liquidity')}
        error={errors.liquidity?.message}
        className="sm:col-span-2"
      >
        {(control) => (
          <Input
            {...control}
            maxLength={INSTRUMENT_LIMITS.FixedIncomeLiquidityMaxLength}
            placeholder={t('liquidityPlaceholder')}
            {...register('liquidity')}
          />
        )}
      </FormField>

      <label
        htmlFor={taxExemptId}
        className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border p-3 transition-colors hover:bg-muted/30 sm:col-span-2"
      >
        <div className="min-w-0 space-y-0.5">
          <span className="text-sm leading-none font-medium">
            {t('taxExempt')}
          </span>

          <p className="text-xs text-muted-foreground">{t('taxExemptHint')}</p>
        </div>

        <Switch
          id={taxExemptId}
          checked={taxExemptField.value}
          onCheckedChange={taxExemptField.onChange}
        />
      </label>

      {showUnitHint && (
        <p className="text-xs text-muted-foreground sm:col-span-2">
          {t('unitHint')}
        </p>
      )}
    </>
  );
};
