import { APP_STORAGE_KEYS } from '@/common/constants';
import { preferenceCookieOf } from '@/lib/preference-cookie';

import type { Locale } from './config';

export const localeCookieOf = (locale: Locale) =>
  preferenceCookieOf(APP_STORAGE_KEYS.Locale, locale);
