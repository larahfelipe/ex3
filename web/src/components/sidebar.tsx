'use client';

import { useState, type FC, type ReactNode } from 'react';

import {
  Bell,
  ChartCandlestick,
  ChevronLeft,
  CircleUserRound,
  Eye,
  EyeOff,
  Languages,
  LayoutDashboard,
  Loader2,
  LogOut,
  ReceiptText,
  Scale,
  Search,
  Wallet
} from 'lucide-react';
import { useTranslations } from 'use-intl';

import {
  APP_ROUTES,
  APP_STORAGE_KEYS,
  APP_TITLE,
  NAVIGATION_STATES,
  PREFERENCE_MAX_AGE_SECONDS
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
import { useFinanceAlerts } from '@/hooks/use-finances';
import { useCurrentUser, useSignOut } from '@/hooks/use-user';
import { LOCALE_SHORT_NAMES } from '@/i18n/config';
import { cn } from '@/lib/utils';
import { OptimisticLink, useNavigation } from '@/providers/navigation-provider';
import { usePrivacy } from '@/providers/privacy-provider';

type NavigationState =
  (typeof NAVIGATION_STATES)[keyof typeof NAVIGATION_STATES];

type NavigationSection = Record<'path', string> &
  Record<'name', SectionName> &
  Record<'icon', ReactNode>;

type SectionName =
  'overview' | 'assets' | 'portfolios' | 'finances' | 'netWorth' | 'account';

type NavigationLinkProps = NavigationSection &
  Record<'isActive', boolean> &
  Partial<Record<'detail', string>> &
  Partial<Record<'alertCount', number>>;

type SidebarProps = Record<'initialState', NavigationState>;

type CountBadgeProps = Record<'count', number> &
  Record<'tone', 'negative' | 'primary'> &
  Partial<Record<'className', string>>;

const PORTFOLIO_SECTIONS: Array<NavigationSection> = [
  {
    name: 'overview',
    path: APP_ROUTES.Protected.Overview,
    icon: <LayoutDashboard size={18} />
  },
  {
    name: 'assets',
    path: APP_ROUTES.Protected.Assets,
    icon: <ChartCandlestick size={18} />
  },
  {
    name: 'portfolios',
    path: APP_ROUTES.Protected.Portfolios,
    icon: <Wallet size={18} />
  }
];

const FINANCE_SECTION: NavigationSection = {
  name: 'finances',
  path: APP_ROUTES.Protected.Finances,
  icon: <ReceiptText size={18} />
};

const NET_WORTH_SECTION: NavigationSection = {
  name: 'netWorth',
  path: APP_ROUTES.Protected.NetWorth,
  icon: <Scale size={18} />
};

const ALERT_BADGE_MAX = 99;

const ACCOUNT_SECTION: NavigationSection = {
  name: 'account',
  path: APP_ROUTES.Protected.Account,
  icon: <CircleUserRound size={18} />
};

const NAVIGATION_ITEM_CLASS =
  'group/item relative flex min-h-11 w-full min-w-0 flex-col items-center justify-center gap-0.5 rounded-md px-0.5 py-1 text-[0.625rem] tracking-tight font-medium text-muted-foreground outline-hidden ring-offset-background transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 aria-disabled:pointer-events-none aria-disabled:opacity-50 motion-safe:active:scale-95 aria-[current=page]:text-foreground min-[360px]:text-[0.6875rem] min-[360px]:tracking-normal sm:min-w-11 sm:px-0 sm:py-2 navigation-expanded:flex-row navigation-expanded:justify-start navigation-expanded:gap-3 navigation-expanded:px-3 navigation-expanded:text-sm navigation-expanded:hover:bg-accent navigation-expanded:aria-[current=page]:bg-accent';

const NAVIGATION_ICON_CLASS =
  'flex h-7 w-12 shrink-0 items-center justify-center rounded-full transition-colors group-hover/item:bg-accent group-aria-[current=page]/item:bg-primary/15 group-aria-[current=page]/item:text-primary navigation-expanded:h-auto navigation-expanded:w-auto navigation-expanded:bg-transparent navigation-expanded:group-hover/item:bg-transparent navigation-expanded:group-aria-[current=page]/item:bg-transparent';

const NAVIGATION_TOGGLE_CLASS =
  'absolute top-3.5 right-0 z-10 hidden size-6 translate-x-1/2 items-center justify-center rounded-full border bg-surface text-muted-foreground shadow-surface ring-offset-background transition-colors before:absolute before:-inset-2.5 hover:border-input hover:bg-accent hover:text-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 motion-safe:active:scale-90 lg:flex';

const HEADER_ACTION_CLASS =
  'flex size-11 items-center justify-center rounded-md text-muted-foreground ring-offset-background transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 motion-safe:active:scale-95';

const BRAND_LINK_CLASS =
  'relative -my-0.5 flex h-8 items-center rounded-md px-2 text-lg outline-hidden ring-offset-background transition-colors before:absolute before:-inset-x-1 before:-inset-y-1.5 hover:bg-accent focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 motion-safe:active:scale-95';

const COUNT_BADGE_TONES: Record<CountBadgeProps['tone'], string> = {
  negative: 'bg-negative text-negative-foreground',
  primary: 'bg-primary text-primary-foreground'
};

const isCurrentPath = (pathname: string, path: string) =>
  pathname === path || pathname.startsWith(`${path}/`);

const CountBadge: FC<CountBadgeProps> = ({ count, tone, className }) =>
  count > 0 && (
    <span
      className={cn(
        'absolute flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[0.625rem] leading-none font-semibold tabular-nums',
        COUNT_BADGE_TONES[tone],
        className
      )}
    >
      {count > ALERT_BADGE_MAX ? `${ALERT_BADGE_MAX}+` : count}
    </span>
  );

const NAVIGATION_BADGE_CLASS = '-top-1 right-1.5 navigation-expanded:hidden';

const EXPANDED_BADGE_CLASS = 'static ml-auto hidden navigation-expanded:flex';

const NavigationLink: FC<NavigationLinkProps> = ({
  name,
  path,
  icon,
  detail,
  alertCount,
  isActive
}) => {
  const t = useTranslations('navigation');

  return (
    <OptimisticLink
      href={path}
      aria-current={isActive ? 'page' : undefined}
      className={NAVIGATION_ITEM_CLASS}
    >
      {isActive && (
        <span
          aria-hidden="true"
          className="absolute inset-y-2 left-0 hidden w-1 rounded-full bg-primary navigation-expanded:block"
        />
      )}

      <span
        aria-hidden="true"
        className={cn(NAVIGATION_ICON_CLASS, 'relative')}
      >
        {icon}

        <CountBadge
          count={alertCount ?? 0}
          tone="negative"
          className={NAVIGATION_BADGE_CLASS}
        />
      </span>

      <span className="flex max-w-full min-w-0 flex-col items-center navigation-expanded:flex-1 navigation-expanded:items-start">
        <TruncatedText className="max-w-full truncate">
          {t(name)}

          {alertCount !== undefined && alertCount > 0 && (
            <span className="sr-only">
              {t('overdueCount', { count: alertCount })}
            </span>
          )}
        </TruncatedText>

        {detail !== undefined && (
          <TruncatedText className="hidden max-w-full truncate text-xs font-normal text-muted-foreground navigation-expanded:block">
            {detail}
          </TruncatedText>
        )}
      </span>

      <CountBadge
        count={alertCount ?? 0}
        tone="negative"
        className={EXPANDED_BADGE_CLASS}
      />
    </OptimisticLink>
  );
};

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
  const { data: financeAlerts } = useFinanceAlerts();

  const isExpanded = navigationState === NAVIGATION_STATES.Expanded;
  const toggleLabel = isExpanded ? t('collapse') : t('expand');

  const toggleNavigation = () => {
    const nextState = isExpanded
      ? NAVIGATION_STATES.Collapsed
      : NAVIGATION_STATES.Expanded;

    setNavigationState(nextState);
    document.cookie = `${APP_STORAGE_KEYS.Navigation}=${nextState}; path=/; max-age=${PREFERENCE_MAX_AGE_SECONDS}; samesite=lax`;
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
              alertCount={financeAlerts?.overdue.count}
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
            <button
              type="button"
              onClick={openCommandPalette}
              className={NAVIGATION_ITEM_CLASS}
            >
              <span aria-hidden="true" className={NAVIGATION_ICON_CLASS}>
                <Search size={18} />
              </span>

              <span className="flex max-w-full min-w-0 items-center justify-between gap-2 navigation-expanded:flex-1">
                <TruncatedText className="max-w-full truncate">
                  {tPalette('trigger')}
                </TruncatedText>

                <kbd className="hidden rounded border bg-muted px-1.5 py-0.5 text-[0.625rem] font-medium text-muted-foreground navigation-expanded:inline-block">
                  {tPalette('shortcut')}
                </kbd>
              </span>
            </button>
          </li>

          <li className="flex min-w-0 flex-1">
            <button
              type="button"
              aria-pressed={isPrivate}
              onClick={togglePrivacy}
              className={NAVIGATION_ITEM_CLASS}
            >
              <span aria-hidden="true" className={NAVIGATION_ICON_CLASS}>
                {isPrivate ? <EyeOff size={18} /> : <Eye size={18} />}
              </span>

              <TruncatedText className="max-w-full truncate">
                {isPrivate ? tPrivacy('showShort') : tPrivacy('hideShort')}
              </TruncatedText>
            </button>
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

                return (
                  <button
                    type="button"
                    aria-label={tTheme('label')}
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
                        <span className="block truncate">
                          {tTheme(`options.${theme}`)}
                        </span>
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
                  aria-label={tLanguage('label')}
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

export const NavigationHeader: FC = () => {
  const { pathname } = useNavigation();
  const t = useTranslations('navigation');
  const tNotifications = useTranslations('notifications');
  const tPrivacy = useTranslations('common.privacy');
  const tPalette = useTranslations('common.commandPalette');

  const { isPrivate, togglePrivacy } = usePrivacy();
  const { mutate: signOut, isPending: isSigningOut } = useSignOut();
  const isAccountActive = isCurrentPath(pathname, ACCOUNT_SECTION.path);

  return (
    <header className="sticky top-0 z-30 flex min-h-(--navigation-header) items-center justify-between gap-2 border-b bg-background/95 px-2 pt-[env(safe-area-inset-top,0px)] backdrop-blur-md supports-backdrop-filter:bg-background/80 sm:hidden">
      <OptimisticLink
        href={APP_ROUTES.Protected.Overview}
        aria-label={t('brand', { title: APP_TITLE })}
        className={BRAND_LINK_CLASS}
      >
        <Wordmark />
      </OptimisticLink>

      <div className="flex items-center gap-0.5">
        <button
          type="button"
          className={HEADER_ACTION_CLASS}
          onClick={openCommandPalette}
        >
          <Search aria-hidden="true" size={20} />

          <span className="sr-only">{tPalette('trigger')}</span>
        </button>

        <button
          type="button"
          aria-pressed={isPrivate}
          className={HEADER_ACTION_CLASS}
          onClick={togglePrivacy}
        >
          {isPrivate ? (
            <EyeOff aria-hidden="true" size={20} />
          ) : (
            <Eye aria-hidden="true" size={20} />
          )}

          <span className="sr-only">
            {isPrivate ? tPrivacy('show') : tPrivacy('hide')}
          </span>
        </button>

        <OptimisticLink
          href={ACCOUNT_SECTION.path}
          aria-current={isAccountActive ? 'page' : undefined}
          className={cn(
            HEADER_ACTION_CLASS,
            isAccountActive && 'bg-primary/15 text-primary'
          )}
        >
          <CircleUserRound aria-hidden="true" size={20} />

          <span className="sr-only">{t('account')}</span>
        </OptimisticLink>

        <NotificationsPopover
          side="bottom"
          align="end"
          renderTrigger={(unreadCount) => (
            <button
              type="button"
              className={cn(
                HEADER_ACTION_CLASS,
                'data-[state=open]:bg-accent data-[state=open]:text-foreground'
              )}
            >
              <span aria-hidden="true" className="relative">
                <Bell size={20} />

                <CountBadge
                  count={unreadCount}
                  tone="primary"
                  className="-top-1.5 -right-2"
                />
              </span>

              <span className="sr-only">
                {tNotifications('label')}

                {tNotifications('unreadCount', { count: unreadCount })}
              </span>
            </button>
          )}
        />

        <button
          type="button"
          aria-disabled={isSigningOut}
          className={cn(
            HEADER_ACTION_CLASS,
            'hover:bg-negative/10 hover:text-negative aria-disabled:pointer-events-none aria-disabled:opacity-50'
          )}
          onClick={() => {
            if (!isSigningOut) signOut();
          }}
        >
          {isSigningOut ? (
            <Loader2 aria-hidden="true" size={20} className="animate-spin" />
          ) : (
            <LogOut aria-hidden="true" size={20} />
          )}

          <span className="sr-only">{t('signOut')}</span>
        </button>
      </div>
    </header>
  );
};
