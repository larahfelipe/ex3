import { useId, useMemo, useState, type FC } from 'react';
import {
  useController,
  useForm,
  useWatch,
  type Control
} from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';
import { Star } from 'lucide-react';
import { useTranslations } from 'use-intl';

import type {
  Portfolio,
  PortfolioColor,
  UpdatePortfolioRequestPayload
} from '@/app/api/v1/portfolios';
import {
  DEFAULT_CURRENCY,
  OFFERED_CURRENCIES,
  PORTFOLIO_COLORS,
  PORTFOLIO_DESCRIPTION_MAX_LENGTH
} from '@/common/constants';
import {
  BenchmarkPicker,
  benchmarkSymbolOf,
  NO_BENCHMARK
} from '@/components/benchmark-picker';
import { ChoiceField, FormField, FormSection } from '@/components/form-field';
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
  Input,
  SegmentedControl,
  SegmentedControlItem,
  Switch,
  TEXTAREA_CLASS
} from '@/components/ui';
import { useRevalidateOnLocaleChange } from '@/hooks/use-revalidate-on-locale-change';
import type { Translator } from '@/i18n/translator';
import { ApiProxyError, isConflictError } from '@/lib/axios';
import {
  PORTFOLIO_NAME_MAX_LENGTH,
  portfolioNameKey,
  portfolioNameSchemaFor
} from '@/lib/portfolio-schema';
import { presentSubmitError } from '@/lib/submit-error';
import * as z from '@/lib/zod';
import type { Maybe } from '@/types';

import {
  NO_PORTFOLIO_COLOR,
  PortfolioColorPicker
} from './portfolio-color-picker';

export type PortfolioFormTarget =
  { kind: 'create' } | { kind: 'edit'; portfolio: Portfolio };

export type PortfolioDraft = z.output<
  ReturnType<typeof portfolioFormSchemaFor>
>;

type PortfolioFormDialogProps = {
  target: PortfolioFormTarget;
  takenNames: ReadonlyArray<string>;
  suggestedColor?: Maybe<PortfolioColor>;
  onCancel: VoidFunction;
  onSubmit: (draft: PortfolioDraft) => Promise<unknown>;
};

type PortfolioFormInput = z.input<ReturnType<typeof portfolioFormSchemaFor>>;

type PortfolioFormField = keyof PortfolioFormInput;

const CURRENCY_CODE_PATTERN = /^[A-Z]{3}$/;

export const portfolioFormSchemaFor = (t: Translator<'validation'>) =>
  z.object({
    name: portfolioNameSchemaFor(t),
    description: z
      .string()
      .transform((description) => description.trim())
      .pipe(
        z
          .string()
          .max(
            PORTFOLIO_DESCRIPTION_MAX_LENGTH,
            t('text.tooLong', { max: PORTFOLIO_DESCRIPTION_MAX_LENGTH })
          )
      )
      .transform((description) => (description === '' ? null : description)),
    color: z
      .string()
      .transform(
        (value) => PORTFOLIO_COLORS.find((color) => color === value) ?? null
      ),
    baseCurrency: z
      .string()
      .regex(CURRENCY_CODE_PATTERN, t('currency.required')),
    benchmark: z
      .string()
      .transform((benchmark) => benchmarkSymbolOf(benchmark) ?? null),
    isMain: z.boolean(),
    hideClosedPositions: z.boolean(),
    includeInConsolidated: z.boolean()
  });

const PORTFOLIO_FORM_FIELDS = [
  'name',
  'description',
  'color',
  'baseCurrency',
  'benchmark',
  'isMain',
  'hideClosedPositions',
  'includeInConsolidated'
] as const satisfies ReadonlyArray<PortfolioFormField>;

type PreferenceSwitchProps = Record<
  'name',
  'isMain' | 'hideClosedPositions' | 'includeInConsolidated'
> &
  Record<'label' | 'hint', string> &
  Record<'control', Control<PortfolioFormInput, unknown, PortfolioDraft>>;

type DefaultBenchmarkFieldProps = Record<'label' | 'hint', string> &
  Record<'control', Control<PortfolioFormInput, unknown, PortfolioDraft>> &
  Partial<Record<'error', string>>;

const DefaultBenchmarkField: FC<DefaultBenchmarkFieldProps> = ({
  label,
  hint,
  error,
  control
}) => {
  const { field } = useController({ name: 'benchmark', control });

  return (
    <FormField label={label} isOptional hint={hint} error={error}>
      {({ id, 'aria-describedby': describedBy }) => (
        <BenchmarkPicker
          id={id ?? field.name}
          aria-describedby={describedBy}
          value={benchmarkSymbolOf(field.value)}
          onChange={field.onChange}
        />
      )}
    </FormField>
  );
};

const PreferenceSwitch: FC<PreferenceSwitchProps> = ({
  name,
  label,
  hint,
  control
}) => {
  const id = useId();
  const hintId = useId();
  const { field } = useController({ name, control });

  return (
    <label
      htmlFor={id}
      className="flex cursor-pointer items-start justify-between gap-3 rounded-lg border p-3 transition-colors hover:bg-muted/50"
    >
      <span className="min-w-0 space-y-1">
        <span className="block text-sm leading-snug font-medium">{label}</span>

        <span id={hintId} className="block text-sm text-muted-foreground">
          {hint}
        </span>
      </span>

      <Switch
        id={id}
        name={field.name}
        checked={field.value}
        aria-describedby={hintId}
        onCheckedChange={field.onChange}
        onBlur={field.onBlur}
      />
    </label>
  );
};

const isPortfolioFormField = (path: string): path is PortfolioFormField =>
  PORTFOLIO_FORM_FIELDS.some((field) => field === path);

export const portfolioFormDefaultsOf = (
  target: PortfolioFormTarget,
  suggestedColor: Maybe<PortfolioColor>
): PortfolioFormInput =>
  target.kind === 'edit'
    ? {
        name: target.portfolio.name,
        description: target.portfolio.description ?? '',
        color: target.portfolio.color ?? NO_PORTFOLIO_COLOR,
        baseCurrency: target.portfolio.baseCurrency,
        benchmark: target.portfolio.benchmark ?? NO_BENCHMARK,
        isMain: target.portfolio.isMain,
        hideClosedPositions: target.portfolio.hideClosedPositions,
        includeInConsolidated: target.portfolio.includeInConsolidated
      }
    : {
        name: '',
        description: '',
        color: suggestedColor ?? NO_PORTFOLIO_COLOR,
        baseCurrency: DEFAULT_CURRENCY,
        benchmark: NO_BENCHMARK,
        isMain: false,
        hideClosedPositions: false,
        includeInConsolidated: true
      };

export const portfolioUpdateOf = (
  { isMain, ...draft }: PortfolioDraft,
  portfolio: Portfolio
): UpdatePortfolioRequestPayload => ({
  ...draft,
  portfolioId: portfolio.id,
  ...(isMain && !portfolio.isMain && { isMain })
});

const MainPortfolioNote: FC<Record<'label' | 'hint', string>> = ({
  label,
  hint
}) => (
  <div className="flex items-start gap-3 rounded-lg border p-3">
    <Star
      aria-hidden="true"
      className="mt-0.5 size-4 shrink-0 fill-current text-primary"
    />

    <span className="min-w-0 space-y-1">
      <span className="block text-sm leading-snug font-medium">{label}</span>

      <span className="block text-sm text-muted-foreground">{hint}</span>
    </span>
  </div>
);

export const PortfolioFormDialog: FC<PortfolioFormDialogProps> = ({
  target,
  takenNames,
  suggestedColor = null,
  onCancel,
  onSubmit
}) => {
  const formId = useId();
  const t = useTranslations('portfolios.form');
  const tValidation = useTranslations('validation');
  const tErrors = useTranslations('errors');
  const tActions = useTranslations('common.actions');
  const portfolioFormSchema = useMemo(
    () => portfolioFormSchemaFor(tValidation),
    [tValidation]
  );
  const [rejectedNameKeys, setRejectedNameKeys] = useState<ReadonlySet<string>>(
    new Set()
  );

  const resolvedSchema = useMemo(() => {
    const takenNameKeys = new Set([
      ...takenNames.map(portfolioNameKey),
      ...rejectedNameKeys
    ]);

    return portfolioFormSchema.refine(
      ({ name }) => !takenNameKeys.has(portfolioNameKey(name)),
      { error: tValidation('portfolio.nameTaken'), path: ['name'] }
    );
  }, [portfolioFormSchema, takenNames, rejectedNameKeys, tValidation]);

  const resolver = useMemo(() => zodResolver(resolvedSchema), [resolvedSchema]);

  const isEditing = target.kind === 'edit';

  const defaultValues = portfolioFormDefaultsOf(target, suggestedColor);

  const currencyOptions = [
    ...new Set([...OFFERED_CURRENCIES, defaultValues.baseCurrency])
  ];

  const {
    control: formControl,
    register,
    handleSubmit,
    setError,
    trigger,
    formState: { errors, isDirty, isSubmitting }
  } = useForm<PortfolioFormInput, unknown, PortfolioDraft>({
    mode: 'onChange',
    resolver,
    defaultValues
  });
  const [description, color] = useWatch({
    control: formControl,
    name: ['description', 'color']
  });

  useRevalidateOnLocaleChange(errors, trigger);

  const submitDraft = async (draft: PortfolioDraft) => {
    try {
      await onSubmit(draft);
    } catch (error) {
      if (error instanceof ApiProxyError && isConflictError(error))
        setRejectedNameKeys(
          (keys) => new Set([...keys, portfolioNameKey(draft.name)])
        );

      presentSubmitError(error, {
        setError,
        fieldOf: (path) => (isPortfolioFormField(path) ? path : undefined),
        t: tErrors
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
          <DialogTitle className="wrap-anywhere">
            {isEditing
              ? t('editTitle', { name: target.portfolio.name })
              : t('newTitle')}
          </DialogTitle>

          <DialogDescription>{t('description')}</DialogDescription>
        </DialogHeader>

        <DialogBody>
          <form id={formId} noValidate onSubmit={handleSubmit(submitDraft)}>
            <div className="grid gap-6">
              <FormSection title={t('sections.identity')}>
                <FormField label={t('name')} error={errors.name?.message}>
                  {(control) => (
                    <Input
                      {...control}
                      type="text"
                      autoComplete="off"
                      maxLength={PORTFOLIO_NAME_MAX_LENGTH}
                      {...register('name')}
                    />
                  )}
                </FormField>

                <FormField
                  label={t('descriptionLabel')}
                  isOptional
                  hint={t('descriptionHint', {
                    max: PORTFOLIO_DESCRIPTION_MAX_LENGTH
                  })}
                  error={errors.description?.message}
                  action={
                    <span
                      aria-hidden="true"
                      className="text-xs text-muted-foreground tabular-nums"
                    >
                      {t('descriptionCount', {
                        count: description.trim().length,
                        max: PORTFOLIO_DESCRIPTION_MAX_LENGTH
                      })}
                    </span>
                  }
                >
                  {(control) => (
                    <textarea
                      {...control}
                      rows={2}
                      maxLength={PORTFOLIO_DESCRIPTION_MAX_LENGTH}
                      placeholder={t('descriptionPlaceholder')}
                      className={TEXTAREA_CLASS}
                      {...register('description')}
                    />
                  )}
                </FormField>

                <PortfolioColorPicker
                  selected={color}
                  registration={register('color')}
                />
              </FormSection>

              <FormSection title={t('sections.valuation')}>
                <ChoiceField
                  legend={t('baseCurrency')}
                  hint={t('baseCurrencyLockedHint')}
                  error={errors.baseCurrency?.message}
                >
                  <SegmentedControl className="grid min-h-(--field-height) grid-cols-3 sm:flex sm:w-fit">
                    {currencyOptions.map((currency) => (
                      <SegmentedControlItem
                        key={currency}
                        value={currency}
                        {...register('baseCurrency')}
                      >
                        {currency}
                      </SegmentedControlItem>
                    ))}
                  </SegmentedControl>
                </ChoiceField>

                <DefaultBenchmarkField
                  label={t('benchmark')}
                  hint={t('benchmarkHint')}
                  error={errors.benchmark?.message}
                  control={formControl}
                />
              </FormSection>

              <FormSection title={t('sections.preferences')}>
                {isEditing && target.portfolio.isMain ? (
                  <MainPortfolioNote
                    label={t('isMain')}
                    hint={t('isMainLocked')}
                  />
                ) : (
                  <PreferenceSwitch
                    name="isMain"
                    label={t('isMain')}
                    hint={t('isMainHint')}
                    control={formControl}
                  />
                )}

                <PreferenceSwitch
                  name="hideClosedPositions"
                  label={t('hideClosedPositions')}
                  hint={t('hideClosedPositionsHint')}
                  control={formControl}
                />

                <PreferenceSwitch
                  name="includeInConsolidated"
                  label={t('includeInConsolidated')}
                  hint={t('includeInConsolidatedHint')}
                  control={formControl}
                />
              </FormSection>

              {errors.root?.server?.message !== undefined && (
                <p role="alert" className="text-sm text-negative">
                  {errors.root.server.message}
                </p>
              )}
            </div>
          </form>
        </DialogBody>

        <DialogFooter>
          <Button variant="outline" disabled={isSubmitting} onClick={onCancel}>
            {tActions('cancel')}
          </Button>

          <SubmitButton
            form={formId}
            isPending={isSubmitting}
            disabled={isEditing && !isDirty}
          >
            {isEditing ? tActions('saveChanges') : t('create')}
          </SubmitButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
