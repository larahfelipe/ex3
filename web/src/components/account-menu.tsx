'use client';

import { useId, type ComponentProps, type FC } from 'react';

import { ChevronsUpDown, CircleUserRound, Loader2, LogOut } from 'lucide-react';
import { useTranslations } from 'use-intl';

import type { UserProperties } from '@/app/api/v1/sign-in';
import { APP_ROUTES } from '@/common/constants';
import { useLanguageChoice } from '@/components/language-select';
import { THEME_ICONS, useThemeChoice } from '@/components/theme-select';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  TruncatedText
} from '@/components/ui';
import { useCurrentUser, useSignOut } from '@/hooks/use-user';
import { LOCALE_NAMES, LOCALES } from '@/i18n/config';
import { THEMES } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { OptimisticLink, useNavigation } from '@/providers/navigation-provider';

import {
  HEADER_ACTION_CLASS,
  isCurrentPath,
  NAVIGATION_ICON_CLASS,
  NAVIGATION_ITEM_CLASS,
  type NavigationState
} from './navigation-config';

type AccountMenuProps =
  | Record<'placement', 'header'>
  | (Record<'placement', 'sidebar'> &
      Record<'navigationState', NavigationState>);

type AvatarProps = Partial<Record<'initials', string>> &
  Partial<Record<'className', string>>;

type ContentPosition = Pick<
  ComponentProps<typeof DropdownMenuContent>,
  'side' | 'align'
>;

const CONTENT_POSITIONS: Record<
  AccountMenuProps['placement'],
  ContentPosition
> = {
  header: { side: 'bottom', align: 'end' },
  sidebar: { side: 'right', align: 'end' }
};

const firstLetterOf = (text: string | null) => {
  const [letter] = Array.from(text?.trim() ?? '');

  return letter;
};

export const initialsOf = (
  user: Pick<UserProperties, 'firstName' | 'lastName'>
) => {
  const first = firstLetterOf(user.firstName);

  if (first === undefined) return undefined;

  return `${first}${firstLetterOf(user.lastName) ?? ''}`.toLocaleUpperCase();
};

const keepMenuOpen = (event: Event) => event.preventDefault();

const Avatar: FC<AvatarProps> = ({ initials, className }) => (
  <span
    aria-hidden="true"
    className={cn(
      'flex size-7 shrink-0 items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--color-primary)_12%,var(--color-background))] text-[0.6875rem] leading-none font-semibold tracking-wide text-primary',
      className
    )}
  >
    {initials ?? <CircleUserRound size={18} />}
  </span>
);

const AccountMenuContent: FC<AccountMenuProps> = (props) => {
  const { pathname } = useNavigation();
  const t = useTranslations('navigation');
  const tTheme = useTranslations('common.theme');
  const tLanguage = useTranslations('common.language');
  const themeLabelId = useId();
  const languageLabelId = useId();

  const { data: user } = useCurrentUser();
  const { theme, isPending: isSavingTheme, chooseTheme } = useThemeChoice();
  const {
    locale,
    isPending: isSwitchingLanguage,
    chooseLanguage
  } = useLanguageChoice();
  const { mutate: signOut, isPending: isSigningOut } = useSignOut();

  const signOutVisibility =
    props.placement === 'sidebar' ? 'navigation-tall:hidden' : undefined;

  const isAccountPage = isCurrentPath(pathname, APP_ROUTES.Protected.Account);

  return (
    <DropdownMenuContent
      {...CONTENT_POSITIONS[props.placement]}
      data-navigation-state={
        props.placement === 'sidebar' ? props.navigationState : undefined
      }
      className="w-64"
    >
      {user !== undefined && (
        <>
          <div className="flex items-center gap-2.5 px-2 py-2">
            <Avatar initials={initialsOf(user)} className="size-9 text-xs" />

            <div className="min-w-0">
              {user.name !== null && (
                <p className="truncate text-sm font-medium">{user.name}</p>
              )}

              <p className="truncate text-xs text-muted-foreground">
                {user.email}
              </p>
            </div>
          </div>

          <DropdownMenuSeparator />
        </>
      )}

      <DropdownMenuItem asChild>
        <OptimisticLink
          href={APP_ROUTES.Protected.Account}
          aria-current={isAccountPage ? 'page' : undefined}
        >
          <CircleUserRound
            aria-hidden="true"
            className="size-4 text-muted-foreground"
          />

          {t('account')}
        </OptimisticLink>
      </DropdownMenuItem>

      <DropdownMenuSeparator />

      <DropdownMenuLabel
        id={themeLabelId}
        className="flex items-center justify-between"
      >
        {tTheme('label')}

        {isSavingTheme && (
          <Loader2 aria-hidden="true" className="size-3.5 animate-spin" />
        )}
      </DropdownMenuLabel>

      <DropdownMenuRadioGroup
        aria-labelledby={themeLabelId}
        aria-busy={isSavingTheme}
        value={theme}
        onValueChange={chooseTheme}
      >
        {THEMES.map((option) => {
          const Icon = THEME_ICONS[option];

          return (
            <DropdownMenuRadioItem
              key={option}
              value={option}
              onSelect={keepMenuOpen}
            >
              <Icon
                aria-hidden="true"
                className="size-4 text-muted-foreground"
              />

              {tTheme(`options.${option}`)}
            </DropdownMenuRadioItem>
          );
        })}
      </DropdownMenuRadioGroup>

      <DropdownMenuSeparator />

      <DropdownMenuLabel
        id={languageLabelId}
        className="flex items-center justify-between"
      >
        {tLanguage('label')}

        {isSwitchingLanguage && (
          <Loader2 aria-hidden="true" className="size-3.5 animate-spin" />
        )}
      </DropdownMenuLabel>

      <DropdownMenuRadioGroup
        aria-labelledby={languageLabelId}
        aria-busy={isSwitchingLanguage}
        value={locale}
        onValueChange={chooseLanguage}
      >
        {LOCALES.map((option) => (
          <DropdownMenuRadioItem
            key={option}
            value={option}
            lang={option}
            className="pl-8"
            onSelect={keepMenuOpen}
          >
            {LOCALE_NAMES[option]}
          </DropdownMenuRadioItem>
        ))}
      </DropdownMenuRadioGroup>

      <DropdownMenuSeparator className={signOutVisibility} />

      <DropdownMenuItem
        aria-disabled={isSigningOut}
        className={cn(
          'text-destructive focus:bg-destructive/10 focus:text-destructive',
          signOutVisibility
        )}
        onSelect={(event) => {
          event.preventDefault();

          if (!isSigningOut) signOut();
        }}
      >
        {isSigningOut ? (
          <Loader2 aria-hidden="true" className="size-4 animate-spin" />
        ) : (
          <LogOut aria-hidden="true" className="size-4" />
        )}

        {t('signOut')}
      </DropdownMenuItem>
    </DropdownMenuContent>
  );
};

export const AccountMenu: FC<AccountMenuProps> = (props) => {
  const t = useTranslations('navigation');
  const { data: user } = useCurrentUser();

  const initials = user === undefined ? undefined : initialsOf(user);

  return (
    <DropdownMenu>
      {props.placement === 'header' ? (
        <Tooltip>
          <TooltipTrigger asChild>
            <DropdownMenuTrigger
              className={cn(
                HEADER_ACTION_CLASS,
                'data-[state=open]:bg-accent data-[state=open]:text-foreground'
              )}
            >
              <Avatar initials={initials} />

              <span className="sr-only">{t('account')}</span>
            </DropdownMenuTrigger>
          </TooltipTrigger>

          <TooltipContent side="bottom">{t('account')}</TooltipContent>
        </Tooltip>
      ) : (
        <DropdownMenuTrigger
          className={cn(
            NAVIGATION_ITEM_CLASS,
            'data-[state=open]:text-foreground navigation-expanded:data-[state=open]:bg-accent'
          )}
        >
          <span
            className={cn(
              NAVIGATION_ICON_CLASS,
              'group-data-[state=open]/item:bg-accent navigation-expanded:group-data-[state=open]/item:bg-transparent'
            )}
          >
            <Avatar initials={initials} />
          </span>

          <span className="flex max-w-full min-w-0 flex-col items-center navigation-expanded:flex-1 navigation-expanded:items-start">
            <TruncatedText className="max-w-full truncate">
              {t('account')}
            </TruncatedText>

            {user !== undefined && user.name !== null && (
              <TruncatedText className="sr-only max-w-full truncate text-xs font-normal text-muted-foreground navigation-expanded:not-sr-only">
                {user.name}
              </TruncatedText>
            )}
          </span>

          <ChevronsUpDown
            aria-hidden="true"
            className="hidden size-4 shrink-0 text-muted-foreground navigation-expanded:block"
          />
        </DropdownMenuTrigger>
      )}

      <AccountMenuContent {...props} />
    </DropdownMenu>
  );
};
