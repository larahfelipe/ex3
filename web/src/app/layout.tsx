import type { Metadata, Viewport } from 'next';
import { cookies, headers } from 'next/headers';
import { connection } from 'next/server';

import {
  APP_STORAGE_KEYS,
  APP_TITLE,
  APP_TITLE_TEMPLATE,
  NONCE_HEADER
} from '@/common/constants';
import { bricolage, inter } from '@/common/fonts';
import { MESSAGES } from '@/i18n/messages';
import { getRequestLocale, getServerTranslator } from '@/i18n/server';
import {
  DEFAULT_THEME,
  isSupportedTheme,
  ssrThemeClassOf,
  themeColorOf,
  themeInitScript,
  type ThemePreference
} from '@/lib/theme';
import { AppProvider } from '@/providers/app-provider';
import type { Children } from '@/types';

import './globals.css';

const getRequestTheme = async (): Promise<ThemePreference> => {
  const storedTheme = (await cookies()).get(APP_STORAGE_KEYS.Theme)?.value;

  return isSupportedTheme(storedTheme) ? storedTheme : DEFAULT_THEME;
};

export const generateMetadata = async (): Promise<Metadata> => ({
  title: { default: APP_TITLE, template: APP_TITLE_TEMPLATE },
  description: (await getServerTranslator('navigation'))('appDescription')
});

export const generateViewport = async (): Promise<Viewport> => ({
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  interactiveWidget: 'resizes-content',
  themeColor: themeColorOf(await getRequestTheme())
});

/**
 * Next.js stamps its scripts with the nonce of the request's CSP only while
 * rendering that request. A page prerendered at build time carries no nonce and
 * the browser blocks its scripts, so every route renders per request.
 */
export default async function RootLayout({ children }: Children) {
  await connection();

  const locale = await getRequestLocale();
  const theme = await getRequestTheme();
  const htmlThemeClass = ssrThemeClassOf(theme);
  const nonce = (await headers()).get(NONCE_HEADER) ?? undefined;

  return (
    <html
      lang={locale}
      suppressHydrationWarning
      className={`${htmlThemeClass} ${inter.variable} ${bricolage.variable}`.trim()}
    >
      {theme === 'system' && (
        <head>
          <script
            nonce={nonce}
            dangerouslySetInnerHTML={{ __html: themeInitScript() }}
          />
        </head>
      )}

      <body className="font-sans">
        <AppProvider
          locale={locale}
          theme={theme}
          messages={MESSAGES[locale]}
          nonce={nonce}
        >
          {children}
        </AppProvider>
      </body>
    </html>
  );
}
