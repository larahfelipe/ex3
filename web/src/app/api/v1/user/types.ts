import type { SignInResponseData } from '@/app/api/v1/sign-in';
import type { Locale } from '@/i18n/config';
import type { ThemePreference } from '@/lib/theme';
import type { WithMessage } from '@/types';

export type CurrentUser = SignInResponseData & Record<'isAdmin', boolean>;

export type GetCurrentUserResponseData = Record<'user', CurrentUser>;

export type UpdateProfileRequestPayload = Record<
  'firstName' | 'lastName',
  string
>;

export type UpdateLocaleRequestPayload = Record<'locale', Locale>;

export type UpdateThemeRequestPayload = Record<'theme', ThemePreference>;

export type DismissGettingStartedRequestPayload = Record<
  'gettingStartedDismissed',
  true
>;

export type ChangePasswordRequestPayload = Record<
  'oldPassword' | 'newPassword',
  string
>;

export type UpdateCurrentUserResponseData = GetCurrentUserResponseData &
  WithMessage;
