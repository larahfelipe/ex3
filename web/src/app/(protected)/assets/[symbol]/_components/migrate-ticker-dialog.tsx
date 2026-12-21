import { useId, useMemo, type FC } from 'react';
import { useController, useForm } from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'use-intl';

import { INSTRUMENT_LIMITS } from '@/common/constants';
import { FormField } from '@/components/form-field';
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
  Input
} from '@/components/ui';
import { useRevalidateOnLocaleChange } from '@/hooks/use-revalidate-on-locale-change';
import { presentSubmitError } from '@/lib/submit-error';
import * as z from '@/lib/zod';

const MIGRATE_SYMBOL_PATTERN = new RegExp(
  `^[A-Z0-9][A-Z0-9.-]{0,${INSTRUMENT_LIMITS.SymbolMaxLength - 1}}$`
);

type MigrateFormInput = Record<'newSymbol', string>;

const upperCaseWithCaret = (input: HTMLInputElement) => {
  const { value, selectionStart, selectionEnd } = input;
  const upperCased = value.toUpperCase();

  if (upperCased !== value) {
    input.value = upperCased;
    input.setSelectionRange(selectionStart, selectionEnd);
  }

  return upperCased;
};

export const MigrateTickerDialog: FC<{
  symbol: string;
  onCancel: VoidFunction;
  onConfirm: (newSymbol: string) => Promise<unknown>;
}> = ({ symbol, onCancel, onConfirm }) => {
  const t = useTranslations('investments.asset.migrate');
  const tActions = useTranslations('common.actions');
  const tErrors = useTranslations('errors');
  const formId = useId();

  const schema = useMemo(
    () =>
      z.object({
        newSymbol: z
          .string()
          .trim()
          .transform((value) => value.toUpperCase())
          .refine((value) => value.length > 0, t('required'))
          .refine(
            (value) => value !== symbol.toUpperCase(),
            t('sameAsCurrent', { symbol })
          )
          .refine((value) => MIGRATE_SYMBOL_PATTERN.test(value), t('invalid'))
      }),
    [symbol, t]
  );

  const {
    control: formControl,
    handleSubmit,
    setError,
    trigger,
    formState: { errors, isDirty, isSubmitting }
  } = useForm<MigrateFormInput>({
    mode: 'onChange',
    resolver: zodResolver(schema),
    defaultValues: { newSymbol: '' }
  });

  useRevalidateOnLocaleChange(errors, trigger);

  const { field } = useController({ name: 'newSymbol', control: formControl });

  const submit = async ({ newSymbol }: MigrateFormInput) => {
    try {
      await onConfirm(newSymbol);
    } catch (error) {
      presentSubmitError(error, {
        setError,
        fieldOf: (path) => (path === 'newSymbol' ? 'newSymbol' : undefined),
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
          <DialogTitle>{t('title', { symbol })}</DialogTitle>

          <DialogDescription>{t('description', { symbol })}</DialogDescription>
        </DialogHeader>

        <DialogBody>
          <form
            id={formId}
            noValidate
            className="space-y-4"
            onSubmit={handleSubmit(submit)}
          >
            <FormField label={t('newSymbol')} error={errors.newSymbol?.message}>
              {(control) => (
                <Input
                  {...control}
                  ref={field.ref}
                  name={field.name}
                  maxLength={INSTRUMENT_LIMITS.SymbolMaxLength}
                  autoCapitalize="characters"
                  placeholder={t('placeholder')}
                  value={field.value}
                  onChange={({ target }) =>
                    field.onChange(upperCaseWithCaret(target))
                  }
                  onBlur={field.onBlur}
                />
              )}
            </FormField>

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
            {t('confirm')}
          </SubmitButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
