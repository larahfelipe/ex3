'use client';

import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type FC
} from 'react';

import {
  DARK_MEDIA_QUERY,
  DEFAULT_THEME,
  LIGHT_MEDIA_QUERY,
  resolveTheme,
  THEME_COLORS,
  themeCookieOf,
  type ResolvedTheme,
  type ThemePreference
} from '@/lib/theme';
import type { Children } from '@/types';

type SaveThemeToAccount = (theme: ThemePreference) => Promise<unknown>;

export type ThemeSwitch = {
  theme: ThemePreference;
  resolvedTheme: ResolvedTheme;
  switchTheme: (
    next: ThemePreference,
    saveToAccount?: SaveThemeToAccount
  ) => Promise<void>;
};

const subscribeSystemDark = (onChange: VoidFunction) => {
  const query = window.matchMedia(DARK_MEDIA_QUERY);

  query.addEventListener('change', onChange);

  return () => query.removeEventListener('change', onChange);
};

const readSystemDark = () => window.matchMedia(DARK_MEDIA_QUERY).matches;

const readSystemDarkOnServer = () => false;

const syncThemeColorMetas = (
  theme: ThemePreference,
  resolvedTheme: ResolvedTheme
) => {
  const metas = document.querySelectorAll('meta[name="theme-color"]');

  metas.forEach((meta) => {
    if (theme === 'system') {
      const media = meta.getAttribute('media');

      if (media === LIGHT_MEDIA_QUERY) {
        meta.setAttribute('content', THEME_COLORS.light);

        return;
      }

      if (media === DARK_MEDIA_QUERY) {
        meta.setAttribute('content', THEME_COLORS.dark);

        return;
      }
    }

    meta.setAttribute('content', THEME_COLORS[resolvedTheme]);
  });
};

const ThemeContext = createContext<ThemeSwitch>({
  theme: DEFAULT_THEME,
  resolvedTheme: 'dark',
  switchTheme: () => Promise.resolve()
});

export const useTheme = () => use(ThemeContext);

type ThemeProviderProps = Children & Record<'initialTheme', ThemePreference>;

export const ThemeProvider: FC<ThemeProviderProps> = ({
  initialTheme,
  children
}) => {
  const [theme, setTheme] = useState<ThemePreference>(initialTheme);
  const prefersDark = useSyncExternalStore(
    subscribeSystemDark,
    readSystemDark,
    readSystemDarkOnServer
  );
  const resolvedTheme = resolveTheme(theme, prefersDark);

  useEffect(() => {
    const root = document.documentElement;

    root.classList.toggle('dark', resolvedTheme === 'dark');
    root.style.colorScheme = resolvedTheme;
    syncThemeColorMetas(theme, resolvedTheme);
  }, [theme, resolvedTheme]);

  const switchTheme = useCallback(
    async (next: ThemePreference, saveToAccount?: SaveThemeToAccount) => {
      setTheme(next);
      document.cookie = themeCookieOf(next);

      if (saveToAccount) await saveToAccount(next);
    },
    []
  );

  const value = useMemo<ThemeSwitch>(
    () => ({ theme, resolvedTheme, switchTheme }),
    [theme, resolvedTheme, switchTheme]
  );

  return <ThemeContext value={value}>{children}</ThemeContext>;
};
