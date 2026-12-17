'use client';

import { Suspense, type FC } from 'react';

import { AppProgressBar } from 'next-nprogress-bar';

import {
  QueryClientProvider,
  QueryErrorResetBoundary
} from '@tanstack/react-query';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import { Loader2, RefreshCw } from 'lucide-react';
import { useTranslations } from 'use-intl';

import { ErrorBoundary } from '@/components/error-boundary';
import { Toaster } from '@/components/toaster';
import { Button, TooltipProvider } from '@/components/ui';
import type { Locale } from '@/i18n/config';
import type { Messages } from '@/i18n/messages/catalog';
import { getQueryClient } from '@/lib/react-query';
import type { ThemePreference } from '@/lib/theme';
import type { Children } from '@/types';

import { LocaleProvider } from './locale-provider';
import { NonceProvider } from './nonce-provider';
import { PrivacyProvider } from './privacy-provider';
import { ThemeProvider } from './theme-provider';

type AppProviderProps = Children &
  Record<'locale', Locale> &
  Record<'theme', ThemePreference> &
  Record<'messages', Messages> &
  Record<'nonce', string | undefined>;

type FallbackContentProps = {
  error?: unknown;
  resetErrorBoundary?: VoidFunction;
};

const FallbackContent: FC<FallbackContentProps> = ({
  error,
  resetErrorBoundary
}) => {
  const t = useTranslations('common');

  if (!error)
    return (
      <main className="flex min-h-dvh">
        <output className="m-auto">
          <span className="sr-only">{t('states.loading')}</span>

          <Loader2 aria-hidden="true" className="size-6 animate-spin" />
        </output>
      </main>
    );

  return (
    <main className="flex min-h-dvh">
      <div className="m-auto flex flex-col justify-center gap-4">
        <h1 className="text-lg font-semibold">{t('fallback.title')}</h1>

        {resetErrorBoundary !== undefined && (
          <Button
            variant="secondary"
            className="gap-2"
            onClick={() => resetErrorBoundary()}
          >
            <RefreshCw size={16} aria-hidden="true" />

            <span>{t('fallback.retry')}</span>
          </Button>
        )}
      </div>
    </main>
  );
};

export const AppProvider: FC<AppProviderProps> = ({
  locale,
  theme,
  messages,
  nonce,
  children
}) => (
  <NonceProvider nonce={nonce}>
    <ThemeProvider initialTheme={theme}>
      <PrivacyProvider>
        <LocaleProvider locale={locale} messages={messages}>
          <QueryClientProvider client={getQueryClient()}>
            <ReactQueryDevtools
              initialIsOpen={false}
              buttonPosition="bottom-right"
              styleNonce={nonce}
            />

            <AppProgressBar
              shallowRouting
              height="3px"
              color="hsl(var(--primary))"
              options={{ showSpinner: false }}
              nonce={nonce}
            />

            <Toaster />

            <TooltipProvider>
              <QueryErrorResetBoundary>
                {({ reset }) => (
                  <ErrorBoundary
                    onReset={reset}
                    fallbackRender={(props) => <FallbackContent {...props} />}
                  >
                    <Suspense fallback={<FallbackContent />}>
                      {children}
                    </Suspense>
                  </ErrorBoundary>
                )}
              </QueryErrorResetBoundary>
            </TooltipProvider>
          </QueryClientProvider>
        </LocaleProvider>
      </PrivacyProvider>
    </ThemeProvider>
  </NonceProvider>
);
