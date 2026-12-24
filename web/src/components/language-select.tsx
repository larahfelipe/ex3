'use client';

import type { FC } from 'react';

import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { useTranslations } from 'use-intl';

import type { FieldControlProps } from '@/components/form-field';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui';
import { useSaveLocale } from '@/hooks/use-user';
import { isSupportedLocale, LOCALE_NAMES, LOCALES } from '@/i18n/config';
import { useLocaleSwitch } from '@/providers/locale-provider';

type LanguageSelectProps = Partial<
  Pick<FieldControlProps, 'id' | 'aria-describedby'>
> &
  Partial<Record<'className', string>>;

export const useLanguageChoice = () => {
  const { locale, pendingLocale, switchLocale } = useLocaleSwitch();
  const { mutateAsync: saveToAccount } = useSaveLocale();
  const t = useTranslations('common.language');

  const chooseLanguage = (value: string) => {
    if (!isSupportedLocale(value)) return;

    switchLocale(value, saveToAccount).catch(() => toast.error(t('failed')));
  };

  return {
    locale: pendingLocale ?? locale,
    isPending: pendingLocale !== null,
    chooseLanguage
  };
};

export const LanguageSelect: FC<LanguageSelectProps> = ({
  className,
  ...control
}) => {
  const { locale, isPending, chooseLanguage } = useLanguageChoice();

  return (
    <Select value={locale} onValueChange={chooseLanguage}>
      <SelectTrigger {...control} aria-busy={isPending} className={className}>
        <SelectValue>
          {isPending && (
            <Loader2
              aria-hidden="true"
              className="mr-2 inline size-4 animate-spin align-[-0.1875em]"
            />
          )}

          <span lang={locale}>{LOCALE_NAMES[locale]}</span>
        </SelectValue>
      </SelectTrigger>

      <SelectContent>
        {LOCALES.map((option) => (
          <SelectItem key={option} value={option} lang={option}>
            {LOCALE_NAMES[option]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
};
