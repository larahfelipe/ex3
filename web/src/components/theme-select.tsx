'use client';

import type { FC } from 'react';

import { Loader2, Monitor, Moon, Sun, type LucideIcon } from 'lucide-react';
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
import { useSaveTheme } from '@/hooks/use-user';
import { isSupportedTheme, THEMES, type ThemePreference } from '@/lib/theme';
import { useTheme } from '@/providers/theme-provider';

type ThemeSelectProps = Partial<
  Pick<FieldControlProps, 'id' | 'aria-describedby'>
> &
  Partial<Record<'className', string>>;

export const THEME_ICONS: Record<ThemePreference, LucideIcon> = {
  dark: Moon,
  light: Sun,
  system: Monitor
};

export const useThemeChoice = () => {
  const { theme, switchTheme } = useTheme();
  const { mutateAsync: saveToAccount, isPending } = useSaveTheme();
  const t = useTranslations('common.theme');

  const chooseTheme = (value: string) => {
    if (!isSupportedTheme(value)) return;

    switchTheme(value, saveToAccount).catch(() => toast.error(t('failed')));
  };

  return { theme, isPending, chooseTheme };
};

export const ThemeSelect: FC<ThemeSelectProps> = ({
  className,
  ...control
}) => {
  const { theme, isPending, chooseTheme } = useThemeChoice();
  const t = useTranslations('common.theme');

  const ActiveIcon = THEME_ICONS[theme];

  return (
    <Select value={theme} onValueChange={chooseTheme}>
      <SelectTrigger {...control} aria-busy={isPending} className={className}>
        <SelectValue>
          <span className="inline-flex items-center gap-2">
            {isPending ? (
              <Loader2 aria-hidden="true" className="size-4 animate-spin" />
            ) : (
              <ActiveIcon aria-hidden="true" className="size-4" />
            )}

            <span>{t(`options.${theme}`)}</span>
          </span>
        </SelectValue>
      </SelectTrigger>

      <SelectContent>
        {THEMES.map((option) => {
          const Icon = THEME_ICONS[option];

          return (
            <SelectItem key={option} value={option}>
              <span className="inline-flex items-center gap-2">
                <Icon aria-hidden="true" className="size-4" />

                <span>{t(`options.${option}`)}</span>
              </span>
            </SelectItem>
          );
        })}
      </SelectContent>
    </Select>
  );
};
