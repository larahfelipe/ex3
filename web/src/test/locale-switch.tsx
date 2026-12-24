import type { ReactNode } from 'react';

import { DEFAULT_LOCALE, type Locale } from '@/i18n/config';
import {
  LocaleSwitchContext,
  type LocaleSwitch
} from '@/providers/locale-provider';

export const localeSwitchOf = (
  locale: Locale = DEFAULT_LOCALE,
  pendingLocale: Locale | null = null
): LocaleSwitch => ({
  locale,
  pendingLocale,
  switchLocale: () => Promise.resolve()
});

export const withLocaleSwitch = (
  node: ReactNode,
  localeSwitch: LocaleSwitch = localeSwitchOf()
) => <LocaleSwitchContext value={localeSwitch}>{node}</LocaleSwitchContext>;
