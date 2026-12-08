import { useId, useState, type FC, type SubmitEvent } from 'react';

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
import { apiErrorMessageOf } from '@/lib/api-error-message';
import type { Maybe } from '@/types';

const MIGRATE_SYMBOL_PATTERN = new RegExp(
  `^[A-Z0-9]{1,${INSTRUMENT_LIMITS.SymbolMaxLength}}$`
);

export const MigrateTickerDialog: FC<{
  symbol: string;
  onCancel: VoidFunction;
  onConfirm: (newSymbol: string) => Promise<unknown>;
}> = ({ symbol, onCancel, onConfirm }) => {
  const t = useTranslations('investments.asset.migrate');
  const tActions = useTranslations('common.actions');
  const tErrors = useTranslations('errors');
  const formId = useId();
  const [newSymbol, setNewSymbol] = useState('');
  const [issue, setIssue] = useState<Maybe<string>>(null);
  const [isSaving, setIsSaving] = useState(false);

  const submit = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleaned = newSymbol.trim().toUpperCase();

    if (!MIGRATE_SYMBOL_PATTERN.test(cleaned) || cleaned === symbol) {
      setIssue(t('invalid'));

      return;
    }

    setIsSaving(true);
    setIssue(null);

    try {
      await onConfirm(cleaned);
    } catch (error) {
      setIssue(apiErrorMessageOf(error, tErrors, t('failed')));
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
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('title', { symbol })}</DialogTitle>

          <DialogDescription>{t('description', { symbol })}</DialogDescription>
        </DialogHeader>

        <DialogBody>
          <form id={formId} noValidate className="space-y-3" onSubmit={submit}>
            <FormField label={t('newSymbol')} error={issue ?? undefined}>
              {(control) => (
                <Input
                  {...control}
                  maxLength={INSTRUMENT_LIMITS.SymbolMaxLength}
                  autoCapitalize="characters"
                  placeholder={t('placeholder')}
                  value={newSymbol}
                  onChange={({ target }) =>
                    setNewSymbol(target.value.toUpperCase())
                  }
                />
              )}
            </FormField>
          </form>
        </DialogBody>

        <DialogFooter>
          <Button variant="outline" disabled={isSaving} onClick={onCancel}>
            {tActions('cancel')}
          </Button>

          <SubmitButton form={formId} isPending={isSaving}>
            {t('confirm')}
          </SubmitButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
