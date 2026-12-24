import type { ReactNode } from 'react';

import {
  AppRouterContext,
  type AppRouterInstance
} from 'next/dist/shared/lib/app-router-context.shared-runtime';
import { SearchParamsContext } from 'next/dist/shared/lib/hooks-client-context.shared-runtime';

import { NavigationProvider } from '@/providers/navigation-provider';

const ROUTER: AppRouterInstance = {
  bfcacheId: 'test',
  back: () => undefined,
  forward: () => undefined,
  refresh: () => undefined,
  push: () => undefined,
  replace: () => undefined,
  prefetch: () => undefined
};

export const withRouter = (node: ReactNode, search = '') => (
  <AppRouterContext value={ROUTER}>
    <SearchParamsContext value={new URLSearchParams(search)}>
      <NavigationProvider>{node}</NavigationProvider>
    </SearchParamsContext>
  </AppRouterContext>
);
