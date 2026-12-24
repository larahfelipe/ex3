import type { FC, ReactNode, Ref } from 'react';

import { CardHeader } from '@/components/ui';
import { cn } from '@/lib/utils';

type SectionHeaderProps = Record<'id' | 'title', string> &
  Partial<Record<'description' | 'className', string>> &
  Partial<Record<'action', ReactNode>> &
  Partial<Record<'ref', Ref<HTMLHeadingElement>>>;

export const SectionHeader: FC<SectionHeaderProps> = ({
  id,
  title,
  description,
  action,
  className,
  ref
}) => (
  <CardHeader
    className={cn(
      'flex-row flex-wrap justify-between gap-3 space-y-0',
      description !== undefined ? 'items-start' : 'items-center',
      className
    )}
  >
    <div className="min-w-0 flex-1 space-y-1.5 sm:basis-44">
      <h2
        ref={ref}
        id={id}
        tabIndex={-1}
        className="rounded-sm font-display text-[1.0625rem] leading-snug font-semibold tracking-[-0.01em] wrap-anywhere ring-offset-background focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2"
      >
        {title}
      </h2>

      {description !== undefined && (
        <p className="text-sm text-pretty text-muted-foreground">
          {description}
        </p>
      )}
    </div>

    {action}
  </CardHeader>
);
