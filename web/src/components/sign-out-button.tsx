'use client';

import type { FC } from 'react';

import { Loader2, LogOut } from 'lucide-react';
import { useTranslations } from 'use-intl';

import { TruncatedText } from '@/components/ui';
import { useSignOut } from '@/hooks/use-user';
import { cn } from '@/lib/utils';

import {
  NAVIGATION_ICON_CLASS,
  NAVIGATION_ITEM_CLASS
} from './navigation-config';

export const SignOutButton: FC = () => {
  const t = useTranslations('navigation');
  const { mutate: signOut, isPending } = useSignOut();

  return (
    <button
      type="button"
      aria-disabled={isPending}
      onClick={() => {
        if (!isPending) signOut();
      }}
      className={cn(
        NAVIGATION_ITEM_CLASS,
        'hover:text-destructive navigation-expanded:hover:bg-destructive/10'
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          NAVIGATION_ICON_CLASS,
          'group-hover/item:bg-destructive/10'
        )}
      >
        {isPending ? (
          <Loader2 size={18} className="animate-spin" />
        ) : (
          <LogOut size={18} />
        )}
      </span>

      <TruncatedText className="max-w-full truncate">
        {t('signOut')}
      </TruncatedText>
    </button>
  );
};
