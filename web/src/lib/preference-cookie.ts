import { PREFERENCE_MAX_AGE_SECONDS } from '@/common/constants';

export const preferenceCookieOf = (name: string, value: string) =>
  `${name}=${value}; path=/; max-age=${PREFERENCE_MAX_AGE_SECONDS}; samesite=lax`;
