'use client';

import { useId, useState } from 'react';
import {
  useController,
  useWatch,
  type Control,
  type FieldErrors,
  type UseFormRegister
} from 'react-hook-form';

import { ChevronDown } from 'lucide-react';
import { useTranslations } from 'use-intl';

import { INSTRUMENT_LIMITS } from '@/common/constants';
import { DatePicker } from '@/components/date-picker';
import { FormField } from '@/components/form-field';
import { NumberInput } from '@/components/number-input';
import {
  Button,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Switch
} from '@/components/ui';
import { cn } from '@/lib/utils';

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
  min?: string;
  isOptional?: boolean;
  clearLabel?: string;
  className?: string;
};

const upperCaseWithCaret = (input: HTMLInputElement) => {
  const { value, selectionStart, selectionEnd } = input;
  const upperCased = value.toUpperCase();

  if (upperCased !== value) {
    input.value = upperCased;
    input.setSelectionRange(selectionStart, selectionEnd);
  }

  return upperCased;
};

const FixedIncomeDateField = ({
  control: formControl,
  name,
  min,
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
          min={min}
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
  const tTargets = useTranslations('investments.allocation.targets.form');
  const tClear = useTranslations('investments.positions');
  const taxExemptId = useId();
  const taxExemptHintId = useId();
  const optionalPanelId = useId();

  const [selectedIndexer, issueDate, maturityDate, applicationDate, liquidity] =
    useWatch({
      control,
      name: [
        'indexer',
        'issueDate',
        'maturityDate',
        'applicationDate',
        'liquidity'
      ]
    });
  const hasOptionalContent =
    maturityDate !== '' ||
    applicationDate !== '' ||
    liquidity !== '' ||
    errors.maturityDate !== undefined ||
    errors.applicationDate !== undefined ||
    errors.liquidity !== undefined;
  const [isOptionalOpen, setIsOptionalOpen] = useState(
    () => !showSymbol || hasOptionalContent
  );
  const showsOptionalFields = isOptionalOpen || hasOptionalContent;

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
      <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase sm:col-span-2">
        {t('sections.identification')}
      </p>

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
                symbolField.onChange(upperCaseWithCaret(target))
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
          <Select
            name={typeField.name}
            value={typeField.value}
            onValueChange={typeField.onChange}
          >
            <SelectTrigger
              id={control.id}
              ref={typeField.ref}
              aria-invalid={control['aria-invalid']}
              aria-describedby={control['aria-describedby']}
              onBlur={typeField.onBlur}
            >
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

      <p className="border-t pt-3 text-xs font-medium tracking-wide text-muted-foreground uppercase sm:col-span-2">
        {t('sections.remuneration')}
      </p>

      <FormField label={t('indexer')} error={errors.indexer?.message}>
        {(control) => (
          <Select
            name={indexerField.name}
            value={indexerField.value}
            onValueChange={indexerField.onChange}
          >
            <SelectTrigger
              id={control.id}
              ref={indexerField.ref}
              aria-invalid={control['aria-invalid']}
              aria-describedby={control['aria-describedby']}
              onBlur={indexerField.onBlur}
            >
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
          <div className="relative">
            <NumberInput
              {...control}
              allowsDecimals
              ref={rateField.ref}
              name={rateField.name}
              value={rateField.value}
              className="pr-7 tabular-nums"
              onChange={({ target }) => rateField.onChange(target.value)}
              onBlur={rateField.onBlur}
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

      <FixedIncomeDateField
        control={control}
        name="issueDate"
        label={t('issueDate')}
        error={errors.issueDate?.message}
        className="sm:col-span-2"
      />

      <div className="flex items-center justify-between gap-3 rounded-lg border p-3 transition-colors hover:bg-muted/30 sm:col-span-2">
        <div className="min-w-0 space-y-0.5">
          <Label htmlFor={taxExemptId} className="cursor-pointer">
            {t('taxExempt')}
          </Label>

          <p id={taxExemptHintId} className="text-xs text-muted-foreground">
            {t('taxExemptHint')}
          </p>
        </div>

        <Switch
          id={taxExemptId}
          aria-describedby={taxExemptHintId}
          checked={taxExemptField.value}
          onCheckedChange={taxExemptField.onChange}
        />
      </div>

      <div className="border-t pt-2 sm:col-span-2">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-expanded={showsOptionalFields}
          aria-controls={optionalPanelId}
          className="-ml-2 gap-1.5 text-muted-foreground hover:text-foreground"
          onClick={() => setIsOptionalOpen((open) => !open)}
        >
          <ChevronDown
            aria-hidden="true"
            className={cn(
              'size-4 transition-transform duration-150',
              showsOptionalFields && 'rotate-180'
            )}
          />

          {t('sections.optionalDetails')}
        </Button>

        {showsOptionalFields && (
          <div id={optionalPanelId} className="mt-3 grid gap-4 sm:grid-cols-2">
            <FixedIncomeDateField
              isOptional
              control={control}
              name="maturityDate"
              label={t('maturityDate')}
              min={issueDate || undefined}
              error={errors.maturityDate?.message}
              clearLabel={tClear('clear')}
            />

            <FormField
              isOptional
              label={t('liquidity')}
              error={errors.liquidity?.message}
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

            <FixedIncomeDateField
              isOptional
              control={control}
              name="applicationDate"
              label={t('applicationDate')}
              hint={t('applicationDateHint')}
              min={issueDate || undefined}
              error={errors.applicationDate?.message}
              clearLabel={tClear('clear')}
              className="sm:col-span-2"
            />
          </div>
        )}
      </div>

      {showUnitHint && (
        <p className="text-xs text-muted-foreground sm:col-span-2">
          {t('unitHint')}
        </p>
      )}
    </>
  );
};
