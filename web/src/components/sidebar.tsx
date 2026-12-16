'use client';

import { useState, type FC } from 'react';

import {
  Bell,
  ChevronLeft,
  Eye,
  EyeOff,
  Languages,
  Loader2,
  LogOut,
  Search
} from 'lucide-react';
import { useTranslations } from 'use-intl';

import {
  APP_ROUTES,
  APP_STORAGE_KEYS,
  APP_TITLE,
  NAVIGATION_STATES
} from '@/common/constants';
import { openCommandPalette } from '@/components/command-palette';
import { LanguageSelect } from '@/components/language-select';
import { NotificationsPopover } from '@/components/notifications-popover';
import { THEME_ICONS, ThemeSelect } from '@/components/theme-select';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  TruncatedText
} from '@/components/ui';
import { Wordmark } from '@/components/wordmark';
import { useFinanceNotifications } from '@/hooks/use-finances';
import { useCurrentUser, useSignOut } from '@/hooks/use-user';
import { LOCALE_SHORT_NAMES } from '@/i18n/config';
import { preferenceCookieOf } from '@/lib/preference-cookie';
import { cn } from '@/lib/utils';
import { OptimisticLink, useNavigation } from '@/providers/navigation-provider';
import { usePrivacy } from '@/providers/privacy-provider';

import {
  ACCOUNT_SECTION,
  BRAND_LINK_CLASS,
  CountBadge,
  EXPANDED_BADGE_CLASS,
  FINANCE_SECTION,
  isCurrentPath,
  NAVIGATION_BADGE_CLASS,
  NAVIGATION_ICON_CLASS,
  NAVIGATION_ITEM_CLASS,
  NavigationLink,
  NET_WORTH_SECTION,
  PORTFOLIO_SECTIONS
} from './navigation-config';

export { NavigationHeader } from './navigation-header';

type NavigationState =
  (typeof NAVIGATION_STATES)[keyof typeof NAVIGATION_STATES];

type SidebarProps = Record<'initialState', NavigationState>;

const NAVIGATION_TOGGLE_CLASS =
  'absolute top-3.5 right-0 z-10 hidden size-6 translate-x-1/2 items-center justify-center rounded-full border bg-surface text-muted-foreground shadow-surface ring-offset-background transition-colors before:absolute before:-inset-2.5 hover:border-input hover:bg-accent hover:text-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 motion-safe:active:scale-90 lg:flex';

export const Sidebar: FC<SidebarProps> = ({ initialState }) => {
  const { pathname } = useNavigation();
  const t = useTranslations('navigation');
  const tLanguage = useTranslations('common.language');
  const tTheme = useTranslations('common.theme');
  const tPrivacy = useTranslations('common.privacy');
  const tPalette = useTranslations('common.commandPalette');
  const tNotifications = useTranslations('notifications');

  const [navigationState, setNavigationState] = useState(initialState);

  const { isPrivate, togglePrivacy } = usePrivacy();
  const { mutate: signOut, isPending: isSigningOut } = useSignOut();
  const { data: user } = useCurrentUser();
  const { data: financeNotifications } = useFinanceNotifications();

  const isExpanded = navigationState === NAVIGATION_STATES.Expanded;
  const toggleLabel = isExpanded ? t('collapse') : t('expand');
  const privacyFullLabel = isPrivate ? tPrivacy('show') : tPrivacy('hide');

  const toggleNavigation = () => {
    const nextState = isExpanded
      ? NAVIGATION_STATES.Collapsed
      : NAVIGATION_STATES.Expanded;

    setNavigationState(nextState);
    document.cookie = preferenceCookieOf(
      APP_STORAGE_KEYS.Navigation,
      nextState
    );
  };

  return (
    <nav
      aria-label={t('main')}
      data-mobile-nav=""
      data-navigation-state={navigationState}
      className="fixed inset-x-0 bottom-0 z-40 flex min-h-(--navigation-bar) border-t bg-surface/95 px-1 pb-[env(safe-area-inset-bottom,0px)] backdrop-blur-md supports-backdrop-filter:bg-surface/85 sm:sticky sm:inset-auto sm:top-0 sm:h-dvh sm:w-(--navigation-rail) sm:shrink-0 sm:self-start sm:border-t-0 sm:border-r sm:bg-surface sm:px-0 sm:pb-0 sm:backdrop-blur-none sm:transition-colors lg:has-[>button:hover]:border-input navigation-expanded:w-(--navigation-sidebar)"
    >
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            className={NAVIGATION_TOGGLE_CLASS}
            aria-label={toggleLabel}
            aria-expanded={isExpanded}
            onClick={toggleNavigation}
          >
            <ChevronLeft
              size={14}
              aria-hidden="true"
              className={cn(
                'motion-safe:transition-transform',
                !isExpanded && 'rotate-180'
              )}
            />
          </button>
        </TooltipTrigger>

        <TooltipContent side="right">{toggleLabel}</TooltipContent>
      </Tooltip>

      <div className="contents sm:flex sm:min-h-0 sm:flex-1 sm:flex-col sm:overflow-y-auto sm:px-1 sm:py-3 navigation-expanded:px-3">
        <div className="hidden sm:flex sm:justify-center navigation-expanded:justify-start navigation-expanded:pl-1">
          <Tooltip>
            <TooltipTrigger asChild>
              <OptimisticLink
                href={APP_ROUTES.Protected.Overview}
                aria-label={t('brand', { title: APP_TITLE })}
                className={BRAND_LINK_CLASS}
              >
                <Wordmark />
              </OptimisticLink>
            </TooltipTrigger>

            <TooltipContent side="right">{t('overview')}</TooltipContent>
          </Tooltip>
        </div>

        <ul className="flex min-w-0 flex-3 sm:mt-6 sm:flex-none sm:flex-col sm:gap-1">
          {PORTFOLIO_SECTIONS.map((section) => (
            <li key={section.path} className="flex min-w-0 flex-1">
              <NavigationLink
                {...section}
                isActive={isCurrentPath(pathname, section.path)}
              />
            </li>
          ))}
        </ul>

        <ul className="flex min-w-0 flex-2 sm:mt-3 sm:flex-none sm:flex-col sm:gap-1 sm:border-t sm:pt-3">
          <li className="flex min-w-0 flex-1">
            <NavigationLink
              {...FINANCE_SECTION}
              alertCount={financeNotifications?.overdueCount}
              isActive={isCurrentPath(pathname, FINANCE_SECTION.path)}
            />
          </li>

          <li className="flex min-w-0 flex-1">
            <NavigationLink
              {...NET_WORTH_SECTION}
              isActive={isCurrentPath(pathname, NET_WORTH_SECTION.path)}
            />
          </li>
        </ul>

        <ul className="hidden sm:mt-auto sm:flex sm:flex-none sm:flex-col sm:gap-1 sm:border-t sm:pt-3">
          <li className="flex min-w-0 flex-1">
            <Tooltip open={isExpanded ? false : undefined}>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  onClick={openCommandPalette}
                  className={NAVIGATION_ITEM_CLASS}
                >
                  <span aria-hidden="true" className={NAVIGATION_ICON_CLASS}>
                    <Search size={18} />
                  </span>

                  <span className="flex max-w-full min-w-0 items-center justify-between gap-1.5 navigation-expanded:flex-1">
                    <TruncatedText className="max-w-full truncate">
                      {tPalette('trigger')}
                    </TruncatedText>

                    <kbd className="hidden shrink-0 rounded border bg-muted px-1.5 py-0.5 text-[0.625rem] font-medium text-muted-foreground navigation-expanded:inline-block">
                      {tPalette('shortcut')}
                    </kbd>
                  </span>
                </button>
              </TooltipTrigger>

              <TooltipContent side="right">
                {tPalette('trigger')}

                {' · '}

                {tPalette('shortcut')}
              </TooltipContent>
            </Tooltip>
          </li>

          <li className="flex min-w-0 flex-1">
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  aria-pressed={isPrivate}
                  onClick={togglePrivacy}
                  className={NAVIGATION_ITEM_CLASS}
                >
                  <span aria-hidden="true" className={NAVIGATION_ICON_CLASS}>
                    {isPrivate ? <EyeOff size={18} /> : <Eye size={18} />}
                  </span>

                  <span className="flex max-w-full min-w-0 items-center justify-between gap-1.5 navigation-expanded:flex-1">
                    <TruncatedText className="max-w-full truncate">
                      {isPrivate
                        ? tPrivacy('showShort')
                        : tPrivacy('hideShort')}
                    </TruncatedText>

                    <kbd className="hidden shrink-0 rounded border bg-muted px-1.5 py-0.5 text-[0.625rem] font-medium text-muted-foreground navigation-expanded:inline-block">
                      {tPrivacy('shortcut')}
                    </kbd>
                  </span>
                </button>
              </TooltipTrigger>

              <TooltipContent side="right">
                {privacyFullLabel}

                {' · '}

                {tPrivacy('shortcut')}
              </TooltipContent>
            </Tooltip>
          </li>

          <li className="flex min-w-0 flex-1">
            <NotificationsPopover
              side="right"
              align="end"
              renderTrigger={(unreadCount) => (
                <button
                  type="button"
                  className={cn(
                    NAVIGATION_ITEM_CLASS,
                    'data-[state=open]:text-foreground navigation-expanded:data-[state=open]:bg-accent'
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      NAVIGATION_ICON_CLASS,
                      'relative group-data-[state=open]/item:bg-accent navigation-expanded:group-data-[state=open]/item:bg-transparent'
                    )}
                  >
                    <Bell size={18} />

                    <CountBadge
                      count={unreadCount}
                      tone="primary"
                      className={NAVIGATION_BADGE_CLASS}
                    />
                  </span>

                  <TruncatedText className="max-w-full truncate navigation-expanded:flex-1 navigation-expanded:text-left">
                    {tNotifications('label')}

                    <span className="sr-only">
                      {tNotifications('unreadCount', { count: unreadCount })}
                    </span>
                  </TruncatedText>

                  <CountBadge
                    count={unreadCount}
                    tone="primary"
                    className={EXPANDED_BADGE_CLASS}
                  />
                </button>
              )}
            />
          </li>

          <li className="flex min-w-0 flex-1">
            <NavigationLink
              {...ACCOUNT_SECTION}
              detail={user?.name ?? undefined}
              isActive={isCurrentPath(pathname, ACCOUNT_SECTION.path)}
            />
          </li>

          <li className="flex min-w-0 flex-1">
            <ThemeSelect
              side="right"
              align="end"
              renderTrigger={({ theme, isPending }) => {
                const ThemeIcon = THEME_ICONS[theme];
                const optionLabel = tTheme(`options.${theme}`);

                return (
                  <button
                    type="button"
                    aria-label={tTheme('withSelection', {
                      label: tTheme('label'),
                      option: optionLabel
                    })}
                    className={cn(
                      NAVIGATION_ITEM_CLASS,
                      'data-[state=open]:text-foreground navigation-expanded:data-[state=open]:bg-accent'
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        NAVIGATION_ICON_CLASS,
                        'group-data-[state=open]/item:bg-accent navigation-expanded:group-data-[state=open]/item:bg-transparent'
                      )}
                    >
                      {isPending ? (
                        <Loader2 size={18} className="animate-spin" />
                      ) : (
                        <ThemeIcon size={18} />
                      )}
                    </span>

                    <span className="flex max-w-full min-w-0 flex-col items-center navigation-expanded:items-start">
                      <TruncatedText
                        aria-hidden="true"
                        className="max-w-full truncate"
                      >
                        {tTheme('label')}
                      </TruncatedText>

                      <span className="sr-only max-w-full text-xs font-normal text-muted-foreground navigation-expanded:not-sr-only">
                        <span className="block truncate">{optionLabel}</span>
                      </span>
                    </span>
                  </button>
                );
              }}
            />
          </li>

          <li className="flex min-w-0 flex-1">
            <LanguageSelect
              side="right"
              align="end"
              renderTrigger={({ locale, isPending }) => (
                <button
                  type="button"
                  aria-label={tLanguage('withSelection', {
                    label: tLanguage('label'),
                    option: LOCALE_SHORT_NAMES[locale]
                  })}
                  className={cn(
                    NAVIGATION_ITEM_CLASS,
                    'data-[state=open]:text-foreground navigation-expanded:data-[state=open]:bg-accent'
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      NAVIGATION_ICON_CLASS,
                      'group-data-[state=open]/item:bg-accent navigation-expanded:group-data-[state=open]/item:bg-transparent'
                    )}
                  >
                    {isPending ? (
                      <Loader2 size={18} className="animate-spin" />
                    ) : (
                      <Languages size={18} />
                    )}
                  </span>

                  <span className="flex max-w-full min-w-0 flex-col items-center navigation-expanded:items-start">
                    <TruncatedText
                      aria-hidden="true"
                      className="max-w-full truncate"
                    >
                      {tLanguage('label')}
                    </TruncatedText>

                    <span
                      lang={locale}
                      className="sr-only max-w-full text-xs font-normal text-muted-foreground navigation-expanded:not-sr-only"
                    >
                      <span className="block truncate">
                        {LOCALE_SHORT_NAMES[locale]}
                      </span>
                    </span>
                  </span>
                </button>
              )}
            />
          </li>

          <li className="flex min-w-0 flex-1">
            <button
              type="button"
              aria-disabled={isSigningOut}
              className={cn(
                NAVIGATION_ITEM_CLASS,
                'hover:text-negative navigation-expanded:hover:bg-negative/10'
              )}
              onClick={() => {
                if (!isSigningOut) signOut();
              }}
            >
              <span
                aria-hidden="true"
                className={cn(
                  NAVIGATION_ICON_CLASS,
                  'group-hover/item:bg-negative/10'
                )}
              >
                {isSigningOut ? (
                  <Loader2 size={18} className="animate-spin" />
                ) : (
                  <LogOut size={18} />
                )}
              </span>

              <TruncatedText className="max-w-full truncate">
                {t('signOut')}
              </TruncatedText>
            </button>
          </li>
        </ul>
      </div>
    </nav>
  );
};
