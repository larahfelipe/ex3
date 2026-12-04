import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import vm from 'node:vm';

import {
  DARK_MEDIA_QUERY,
  isSupportedTheme,
  LIGHT_MEDIA_QUERY,
  resolveTheme,
  ssrThemeClassOf,
  THEME_COLORS,
  themeColorOf,
  themeCookieOf,
  themeInitScript
} from './theme';

const runThemeInitScript = ({
  prefersDark,
  initialClasses = []
}: {
  prefersDark: boolean;
  initialClasses?: ReadonlyArray<string>;
}) => {
  const classes = new Set<string>(initialClasses);
  const queriedMedia: Array<string> = [];
  const style: Record<string, string> = {};

  vm.runInNewContext(themeInitScript(), {
    window: {
      matchMedia: (query: string) => {
        queriedMedia.push(query);

        return { matches: query === DARK_MEDIA_QUERY && prefersDark };
      }
    },
    document: {
      documentElement: {
        classList: {
          toggle: (token: string, force?: boolean) => {
            if (force === undefined) {
              if (classes.has(token)) classes.delete(token);
              else classes.add(token);
            } else if (force) {
              classes.add(token);
            } else {
              classes.delete(token);
            }
          }
        },
        style
      }
    }
  });

  return { classes, queriedMedia, style };
};

describe('theme helpers', () => {
  it('validates supported theme values', () => {
    assert.equal(isSupportedTheme('dark'), true);
    assert.equal(isSupportedTheme('light'), true);
    assert.equal(isSupportedTheme('system'), true);
    assert.equal(isSupportedTheme('solarized'), false);
    assert.equal(isSupportedTheme(null), false);
  });

  it('resolves explicit and system themes', () => {
    assert.equal(resolveTheme('dark', false), 'dark');
    assert.equal(resolveTheme('light', true), 'light');
    assert.equal(resolveTheme('system', true), 'dark');
    assert.equal(resolveTheme('system', false), 'light');
  });

  it('resolves SSR html class without forcing dark for system preference', () => {
    assert.equal(ssrThemeClassOf('dark'), 'dark');
    assert.equal(ssrThemeClassOf('light'), '');
    assert.equal(ssrThemeClassOf('system'), '');
  });

  it('builds media-qualified theme-color entries for system preference and single hex values otherwise', () => {
    assert.equal(themeColorOf('dark'), THEME_COLORS.dark);
    assert.equal(themeColorOf('light'), THEME_COLORS.light);
    assert.equal(THEME_COLORS.dark, '#0a0a0a');
    assert.equal(THEME_COLORS.light, '#ffffff');
    assert.deepEqual(themeColorOf('system'), [
      { media: LIGHT_MEDIA_QUERY, color: '#ffffff' },
      { media: DARK_MEDIA_QUERY, color: '#0a0a0a' }
    ]);
  });

  it('applies dark class and colorScheme in the blocking init script when OS prefers dark', () => {
    const result = runThemeInitScript({ prefersDark: true });

    assert.deepEqual(result.queriedMedia, [DARK_MEDIA_QUERY]);
    assert.equal(result.classes.has('dark'), true);
    assert.equal(result.style.colorScheme, 'dark');
  });

  it('removes dark class and sets light colorScheme in the blocking init script when OS prefers light', () => {
    const result = runThemeInitScript({
      prefersDark: false,
      initialClasses: ['dark']
    });

    assert.deepEqual(result.queriedMedia, [DARK_MEDIA_QUERY]);
    assert.equal(result.classes.has('dark'), false);
    assert.equal(result.style.colorScheme, 'light');
  });

  it('fails safely if matchMedia throws during blocking theme init', () => {
    assert.doesNotThrow(() => {
      vm.runInNewContext(themeInitScript(), {
        window: {
          matchMedia: () => {
            throw new Error('unsupported');
          }
        },
        document: { documentElement: null }
      });
    });
  });

  it('serializes the theme cookie with Lax SameSite policy', () => {
    const cookie = themeCookieOf('light');

    assert.match(cookie, /^ex3:theme=light;/);
    assert.match(cookie, /samesite=lax/i);
  });
});
