'use client';

import {
  createContext,
  startTransition,
  use,
  useMemo,
  useOptimistic,
  type ComponentProps,
  type FC
} from 'react';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';

import type { Children } from '@/types';

type Navigation = Record<'pathname', string> &
  Record<'navigate', (path: string) => void>;

type OptimisticLinkProps = Omit<
  ComponentProps<typeof Link>,
  'href' | 'onNavigate'
> &
  Record<'href', string>;

const NavigationContext = createContext<Navigation | null>(null);

export const useNavigation = () => {
  const navigation = use(NavigationContext);

  if (navigation === null)
    throw new Error('useNavigation must be used within a NavigationProvider');

  return navigation;
};

/**
 * The router commits a navigation only once the next route has rendered, so a
 * menu reading `usePathname` would keep the previous item selected until then.
 * This pathname takes the destination as soon as a navigation starts, inside
 * the router's own transition, and React drops it when that transition ends:
 * on the new route, or back on the old one if the navigation never commits.
 */
export const NavigationProvider: FC<Children> = ({ children }) => {
  const pathname = usePathname() ?? '';
  const router = useRouter();
  const [optimisticPathname, setOptimisticPathname] = useOptimistic(pathname);

  const value = useMemo<Navigation>(
    () => ({
      pathname: optimisticPathname,
      navigate: (path) =>
        startTransition(() => {
          setOptimisticPathname(path);
          router.push(path);
        })
    }),
    [optimisticPathname, setOptimisticPathname, router]
  );

  return <NavigationContext value={value}>{children}</NavigationContext>;
};

/**
 * A `Link` whose destination becomes the navigation's pathname the moment it
 * is followed. It hands the navigation to the router itself, so both updates
 * share one transition; clicks the browser handles, such as a modified click
 * that opens a new tab, never reach `onNavigate`.
 */
export const OptimisticLink: FC<OptimisticLinkProps> = ({ href, ...props }) => {
  const navigation = use(NavigationContext);

  return (
    <Link
      {...props}
      href={href}
      onNavigate={
        navigation === null
          ? undefined
          : (event) => {
              event.preventDefault();
              navigation.navigate(href);
            }
      }
    />
  );
};
