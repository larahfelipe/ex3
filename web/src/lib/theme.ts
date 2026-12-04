import {
  APP_STORAGE_KEYS,
  PREFERENCE_MAX_AGE_SECONDS
} from '@/common/constants';

export const THEMES = ['dark', 'light', 'system'] as const;

export type ThemePreference = (typeof THEMES)[number];

export type ResolvedTheme = 'dark' | 'light';

export type ThemeColorMediaEntry = Record<'media' | 'color', string>;

export const DEFAULT_THEME: ThemePreference = 'dark';

export const DARK_MEDIA_QUERY = '(prefers-color-scheme: dark)';

export const LIGHT_MEDIA_QUERY = '(prefers-color-scheme: light)';

export const THEME_COLORS: Record<ResolvedTheme, string> = {
  dark: '#0a0a0a',
  light: '#ffffff'
};

export const isSupportedTheme = (value: unknown): value is ThemePreference =>
  typeof value === 'string' &&
  (THEMES as ReadonlyArray<string>).includes(value);

export const resolveTheme = (
  theme: ThemePreference,
  prefersDark: boolean
): ResolvedTheme =>
  theme === 'system' ? (prefersDark ? 'dark' : 'light') : theme;

export const ssrThemeClassOf = (theme: ThemePreference): 'dark' | '' =>
  theme === 'dark' ? 'dark' : '';

export const themeColorOf = (
  theme: ThemePreference
): string | Array<ThemeColorMediaEntry> =>
  theme === 'system'
    ? [
        { media: LIGHT_MEDIA_QUERY, color: THEME_COLORS.light },
        { media: DARK_MEDIA_QUERY, color: THEME_COLORS.dark }
      ]
    : THEME_COLORS[theme];

export const themeInitScript = () =>
  `try{var d=window.matchMedia('${DARK_MEDIA_QUERY}').matches,r=document.documentElement;r.classList.toggle('dark',d);r.style.colorScheme=d?'dark':'light';}catch(e){}`;

export const themeCookieOf = (theme: ThemePreference) =>
  `${APP_STORAGE_KEYS.Theme}=${theme}; path=/; max-age=${PREFERENCE_MAX_AGE_SECONDS}; samesite=lax`;
