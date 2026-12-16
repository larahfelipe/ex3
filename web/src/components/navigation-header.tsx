'use client';

import type { FC } from 'react';

import {
  Bell,
  CircleUserRound,
  Eye,
  EyeOff,
  Loader2,
  LogOut,
  Search
} from 'lucide-react';
import { useTranslations } from 'use-intl';

import { APP_ROUTES, APP_TITLE } from '@/common/constants';
import { openCommandPalette } from '@/components/command-palette';
import { NotificationsPopover } from '@/components/notifications-popover';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui';
import { Wordmark } from '@/components/wordmark';
import { useSignOut } from '@/hooks/use-user';
import { cn } from '@/lib/utils';
import { OptimisticLink, useNavigation } from '@/providers/navigation-provider';
import { usePrivacy } from '@/providers/privacy-provider';

import {
  ACCOUNT_SECTION,
  BRAND_LINK_CLASS,
  CountBadge,
  HEADER_ACTION_CLASS,
  isCurrentPath
} from './navigation-config';

export const NavigationHeader: FC = () => {
  const { pathname } = useNavigation();
  const t = useTranslations('navigation');
  const tNotifications = useTranslations('notifications');
  const tPrivacy = useTranslations('common.privacy');
  const tPalette = useTranslations('common.commandPalette');

  const { isPrivate, togglePrivacy } = usePrivacy();
  const { mutate: signOut, isPending: isSigningOut } = useSignOut();
  const isAccountActive = isCurrentPath(pathname, ACCOUNT_SECTION.path);
  const privacyLabel = isPrivate ? tPrivacy('show') : tPrivacy('hide');

  return (
    <header className="sticky top-0 z-30 flex min-h-(--navigation-header) items-center justify-between gap-2 border-b bg-background/95 px-2 pt-[env(safe-area-inset-top,0px)] backdrop-blur-md supports-backdrop-filter:bg-background/80 sm:hidden">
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

        <TooltipContent side="bottom">{t('overview')}</TooltipContent>
      </Tooltip>

      <div className="flex items-center gap-0.5">
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              className={HEADER_ACTION_CLASS}
              onClick={openCommandPalette}
            >
              <Search aria-hidden="true" size={20} />

              <span className="sr-only">{tPalette('trigger')}</span>
            </button>
          </TooltipTrigger>

          <TooltipContent side="bottom">{tPalette('trigger')}</TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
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

              <span className="sr-only">{privacyLabel}</span>
            </button>
          </TooltipTrigger>

          <TooltipContent side="bottom">{privacyLabel}</TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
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
          </TooltipTrigger>

          <TooltipContent side="bottom">{t('account')}</TooltipContent>
        </Tooltip>

        <NotificationsPopover
          side="bottom"
          align="end"
          triggerTooltip={tNotifications('label')}
          tooltipSide="bottom"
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

        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              aria-disabled={isSigningOut}
              className={cn(
                HEADER_ACTION_CLASS,
                'hover:bg-negative/10 hover:text-negative aria-disabled:cursor-not-allowed aria-disabled:opacity-50'
              )}
              onClick={() => {
                if (!isSigningOut) signOut();
              }}
            >
              {isSigningOut ? (
                <Loader2
                  aria-hidden="true"
                  size={20}
                  className="animate-spin"
                />
              ) : (
                <LogOut aria-hidden="true" size={20} />
              )}

              <span className="sr-only">{t('signOut')}</span>
            </button>
          </TooltipTrigger>

          <TooltipContent side="bottom">{t('signOut')}</TooltipContent>
        </Tooltip>
      </div>
    </header>
  );
};
