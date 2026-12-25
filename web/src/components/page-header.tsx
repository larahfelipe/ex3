import type { FC, ReactNode } from 'react';

import { Skeleton } from '@/components/ui';

type PageHeaderProps = Record<'title', string> &
  Partial<Record<'description', string>> &
  Partial<Record<'isPending', boolean>> &
  Partial<Record<'action' | 'navigation', ReactNode>>;

export const PageHeader: FC<PageHeaderProps> = ({
  title,
  description,
  isPending,
  action,
  navigation
}) => (
  <header className="space-y-3">
    {navigation}

    <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
      <div className="min-w-0 space-y-1 sm:flex-1 sm:basis-56">
        <h1 className="font-display text-2xl leading-[1.1] font-semibold tracking-[-0.02em] lining-nums wrap-anywhere sm:text-[2rem]">
          {title}
        </h1>

        {isPending && <Skeleton className="h-5 w-48 max-w-full" />}

        {description !== undefined && (
          <p className="text-sm text-pretty text-muted-foreground wrap-anywhere">
            {description}
          </p>
        )}
      </div>

      {action}
    </div>
  </header>
);
