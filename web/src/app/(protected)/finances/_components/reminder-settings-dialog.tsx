import { useId, useMemo, type FC } from 'react';
import { FormProvider, useController, useForm } from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'use-intl';

import type { FinanceSettings } from '@/app/api/v1/finances';
import { FINANCE_LIMITS } from '@/common/constants';
import { ChoiceField, FormField } from '@/components/form-field';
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
  Label,
  Switch
} from '@/components/ui';
import { useRevalidateOnLocaleChange } from '@/hooks/use-revalidate-on-locale-change';
import { presentSubmitError } from '@/lib/submit-error';
import * as z from '@/lib/zod';

import {
  fieldOfPath,
  FormRootError,
  useSubmitter,
  type ValidationTranslator
} from './finance-form';

type ReminderSettingsDialogProps = Record<'settings', FinanceSettings> &
  Record<'onCancel', VoidFunction> &
  Record<'onSubmit', (settings: FinanceSettings) => Promise<unknown>>;

type ReminderSettingsInput = z.input<
  ReturnType<typeof reminderSettingsSchemaFor>
>;

type ReminderSwitchKey = Exclude<keyof FinanceSettings, 'reminderLeadDays'>;

const reminderSettingsSchemaFor = (t: ValidationTranslator) =>
  z.object({
    reminderLeadDays: z
      .string()
      .trim()
      .min(1, t('reminders.daysRequired'))
      .pipe(
        z.coerce
          .number<string>(t('reminders.daysRequired'))
          .int(t('reminders.daysWhole'))
          .min(0, t('reminders.daysMin'))
          .max(
            FINANCE_LIMITS.ReminderMaxLeadDays,
            t('reminders.daysMax', { max: FINANCE_LIMITS.ReminderMaxLeadDays })
          )
      ),
    remindOverdue: z.boolean(),
    remindUpcomingBills: z.boolean(),
    remindUpcomingInstallments: z.boolean()
  });

const REMINDER_SWITCHES = [
  'remindOverdue',
  'remindUpcomingBills',
  'remindUpcomingInstallments'
] as const satisfies ReadonlyArray<ReminderSwitchKey>;

const settingsFieldOf = fieldOfPath([
  'reminderLeadDays',
  ...REMINDER_SWITCHES
] as const satisfies ReadonlyArray<keyof ReminderSettingsInput>);

const ReminderSwitchRow: FC<{
  name: ReminderSwitchKey;
  label: string;
  control: ReturnType<
    typeof useForm<ReminderSettingsInput, unknown, FinanceSettings>
  >['control'];
}> = ({ name, label, control }) => {
  const id = useId();
  const { field } = useController({ name, control });

  return (
    <li className="flex min-h-11 items-center justify-between gap-3 px-3 py-2.5 text-sm hover:bg-muted/40">
      <Label htmlFor={id} className="flex-1 cursor-pointer font-normal">
        {label}
      </Label>

      <Switch id={id} checked={field.value} onCheckedChange={field.onChange} />
    </li>
  );
};

export const ReminderSettingsDialog: FC<ReminderSettingsDialogProps> = ({
  settings,
  onCancel,
  onSubmit
}) => {
  const t = useTranslations('financeOverview.reminders');
  const tValidation = useTranslations('validation');
  const tErrors = useTranslations('errors');
  const tActions = useTranslations('common.actions');
  const formId = useId();
  const schema = useMemo(
    () => reminderSettingsSchemaFor(tValidation),
    [tValidation]
  );

  const methods = useForm<ReminderSettingsInput, unknown, FinanceSettings>({
    mode: 'onChange',
    resolver: zodResolver(schema),
    defaultValues: {
      ...settings,
      reminderLeadDays: String(settings.reminderLeadDays)
    }
  });

  useRevalidateOnLocaleChange(methods.formState.errors, methods.trigger);

  const {
    control,
    register,
    handleSubmit,
    setError,
    formState: { errors, isDirty }
  } = methods;

  const { isSaving, submit } = useSubmitter(
    onSubmit,
    (next: FinanceSettings) => next,
    (error) =>
      presentSubmitError(error, {
        setError,
        fieldOf: settingsFieldOf,
        t: tErrors,
        fallbackMessage: t('settings.failed')
      })
  );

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

          <DialogDescription>{t('settings.description')}</DialogDescription>
        </DialogHeader>

        <DialogBody>
          <FormProvider {...methods}>
            <form
              id={formId}
              noValidate
              className="grid gap-4"
              onSubmit={handleSubmit(submit)}
            >
              <ChoiceField legend={t('settings.remindOf')}>
                <ul className="divide-y rounded-lg border">
                  {REMINDER_SWITCHES.map((key) => (
                    <ReminderSwitchRow
                      key={key}
                      name={key}
                      label={t(`settings.switches.${key}`)}
                      control={control}
                    />
                  ))}
                </ul>
              </ChoiceField>

              <FormField
                label={t('settings.leadDays')}
                hint={t('settings.leadDaysHint', {
                  max: FINANCE_LIMITS.ReminderMaxLeadDays
                })}
                error={errors.reminderLeadDays?.message}
              >
                {(fieldControl) => (
                  <NumberInput
                    {...fieldControl}
                    maxLength={
                      String(FINANCE_LIMITS.ReminderMaxLeadDays).length
                    }
                    className="w-32 tabular-nums"
                    {...register('reminderLeadDays')}
                  />
                )}
              </FormField>

              <FormRootError />
            </form>
          </FormProvider>
        </DialogBody>

        <DialogFooter>
          <Button variant="outline" disabled={isSaving} onClick={onCancel}>
            {tActions('cancel')}
          </Button>

          <SubmitButton form={formId} isPending={isSaving} disabled={!isDirty}>
            {t('settings.submit')}
          </SubmitButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
