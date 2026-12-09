import { cookies } from 'next/headers';

import { APP_STORAGE_KEYS, NAVIGATION_STATES } from '@/common/constants';
import { CommandPalette } from '@/components/command-palette';
import { NavigationHeader, Sidebar } from '@/components/sidebar';
import { getServerTranslator } from '@/i18n/server';
import { NavigationProvider } from '@/providers/navigation-provider';
import type { Children } from '@/types';

const MAIN_CONTENT_ID = 'main-content';

export default async function Layout({ children }: Children) {
  const storedNavigationState = (await cookies()).get(
    APP_STORAGE_KEYS.Navigation
  )?.value;
  const t = await getServerTranslator('navigation');

  return (
    <NavigationProvider>
      <div className="min-h-dvh bg-background sm:flex">
        <a
          href={`#${MAIN_CONTENT_ID}`}
          className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:bg-surface-elevated focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:ring-2 focus:ring-focus"
        >
          {t('skipToContent')}
        </a>

        <NavigationHeader />

        <CommandPalette />

        <Sidebar
          initialState={
            storedNavigationState === NAVIGATION_STATES.Collapsed
              ? NAVIGATION_STATES.Collapsed
              : NAVIGATION_STATES.Expanded
          }
        />

        <main
          id={MAIN_CONTENT_ID}
          tabIndex={-1}
          className="min-w-0 flex-1 focus:outline-hidden max-sm:pb-[calc(var(--navigation-bar)+env(safe-area-inset-bottom,0px))]"
        >
          <div className="mx-auto w-full max-w-(--breakpoint-2xl) px-4 py-4 sm:px-6 sm:py-6 lg:px-8 lg:py-8 xl:px-10">
            {children}
          </div>
        </main>
      </div>
    </NavigationProvider>
  );
}
