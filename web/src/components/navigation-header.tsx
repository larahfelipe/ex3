'use client';

import type { FC } from 'react';

import { Bell, Eye, EyeOff, Search } from 'lucide-react';
import { useTranslations } from 'use-intl';

import { APP_ROUTES, APP_TITLE } from '@/common/constants';
import { AccountMenu } from '@/components/account-menu';
import { openCommandPalette } from '@/components/command-palette';
import { NotificationsPopover } from '@/components/notifications-popover';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui';
import { Wordmark } from '@/components/wordmark';
import { cn } from '@/lib/utils';
import { OptimisticLink } from '@/providers/navigation-provider';
import { usePrivacy } from '@/providers/privacy-provider';

import {
  BRAND_LINK_CLASS,
  CountBadge,
  HEADER_ACTION_CLASS
} from './navigation-config';

export const NavigationHeader: FC = () => {
  const t = useTranslations('navigation');
  const tNotifications = useTranslations('notifications');
  const tPrivacy = useTranslations('common.privacy');
  const tPalette = useTranslations('common.commandPalette');

  const { isPrivate, togglePrivacy } = usePrivacy();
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

        <AccountMenu placement="header" />
      </div>
    </header>
  );
};
