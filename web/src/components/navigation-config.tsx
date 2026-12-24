'use client';

import type { FC, ReactNode } from 'react';

import {
  ChartCandlestick,
  LayoutDashboard,
  ReceiptText,
  Scale,
  Wallet
} from 'lucide-react';
import { useTranslations } from 'use-intl';

import { APP_ROUTES } from '@/common/constants';
import { TruncatedText } from '@/components/ui';
import { cn } from '@/lib/utils';
import { OptimisticLink } from '@/providers/navigation-provider';

export type SectionName =
  'overview' | 'assets' | 'portfolios' | 'finances' | 'netWorth' | 'account';

export type NavigationSection = Record<'path', string> &
  Record<'name', SectionName> &
  Record<'icon', ReactNode>;

type NavigationLinkProps = NavigationSection &
  Record<'isActive', boolean> &
  Partial<Record<'detail', string>> &
  Partial<Record<'alertCount', number>>;

type CountBadgeProps = Record<'count', number> &
  Record<'tone', 'negative' | 'primary'> &
  Partial<Record<'className', string>>;

export const PORTFOLIO_SECTIONS: Array<NavigationSection> = [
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

export const FINANCE_SECTION: NavigationSection = {
  name: 'finances',
  path: APP_ROUTES.Protected.Finances,
  icon: <ReceiptText size={18} />
};

export const NET_WORTH_SECTION: NavigationSection = {
  name: 'netWorth',
  path: APP_ROUTES.Protected.NetWorth,
  icon: <Scale size={18} />
};

export const NAVIGATION_ITEM_CLASS =
  'group/item relative flex min-h-11 w-full min-w-0 flex-col items-center justify-center gap-0.5 rounded-md px-0.5 py-1 text-[0.625rem] tracking-tight font-medium text-muted-foreground outline-hidden ring-offset-background transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 aria-disabled:cursor-not-allowed aria-disabled:opacity-50 motion-safe:active:scale-95 aria-[current=page]:text-foreground min-[360px]:text-[0.6875rem] min-[360px]:tracking-normal sm:min-w-11 sm:px-0 sm:py-2 navigation-expanded:flex-row navigation-expanded:justify-start navigation-expanded:gap-3 navigation-expanded:px-3 navigation-expanded:text-sm navigation-expanded:hover:bg-accent navigation-expanded:aria-[current=page]:bg-linear-to-r navigation-expanded:aria-[current=page]:from-primary/12 navigation-expanded:aria-[current=page]:to-transparent';

export const NAVIGATION_ICON_CLASS =
  'flex h-7 w-12 shrink-0 items-center justify-center rounded-full transition-colors group-hover/item:bg-accent group-aria-[current=page]/item:bg-primary/15 group-aria-[current=page]/item:text-primary group-aria-[current=page]/item:shadow-ember-soft navigation-expanded:h-auto navigation-expanded:w-auto navigation-expanded:bg-transparent navigation-expanded:group-hover/item:bg-transparent navigation-expanded:group-aria-[current=page]/item:bg-transparent navigation-expanded:group-aria-[current=page]/item:shadow-none';

export const HEADER_ACTION_CLASS =
  'flex size-11 items-center justify-center rounded-md text-muted-foreground ring-offset-background transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 motion-safe:active:scale-95';

export const BRAND_LINK_CLASS =
  'relative -my-0.5 flex h-8 items-center rounded-md px-2 text-lg outline-hidden ring-offset-background transition-colors before:absolute before:-inset-x-1 before:-inset-y-1.5 hover:bg-accent focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 motion-safe:active:scale-95';

export const NAVIGATION_BADGE_CLASS =
  '-top-1 right-1.5 navigation-expanded:hidden';

export const EXPANDED_BADGE_CLASS =
  'static ml-auto hidden navigation-expanded:flex';

const ALERT_BADGE_MAX = 99;

const COUNT_BADGE_TONES: Record<CountBadgeProps['tone'], string> = {
  negative: 'bg-negative text-negative-foreground',
  primary: 'bg-primary text-primary-foreground'
};

export const isCurrentPath = (pathname: string, path: string) =>
  pathname === path || pathname.startsWith(`${path}/`);

export const CountBadge: FC<CountBadgeProps> = ({ count, tone, className }) =>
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

export const NavigationLink: FC<NavigationLinkProps> = ({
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
          className="absolute inset-y-2 left-0 hidden w-1 rounded-full bg-primary shadow-ember navigation-expanded:block motion-safe:animate-ember-ignite"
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
