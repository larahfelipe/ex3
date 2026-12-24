import { useId, type FC, type ReactNode } from 'react';

import { EmberPlate } from '@/components/ember-plate';
import { SectionHeader } from '@/components/section-header';
import { Card, CardContent, type CardFrame } from '@/components/ui';
import { cn } from '@/lib/utils';
import type { Children } from '@/types';

export type SectionSurfaceKind = CardFrame | 'plate';

type SectionProps = Children &
  Record<'title', string> &
  Partial<
    Record<'id' | 'description' | 'className' | 'contentClassName', string>
  > &
  Partial<Record<'action', ReactNode>> &
  Partial<Record<'isBusy', boolean>> &
  Partial<Record<'surface', SectionSurfaceKind>>;

export const SectionSurface: FC<
  Children & Record<'surface', SectionSurfaceKind>
> = ({ surface, children }) =>
  surface === 'plate' ? (
    <EmberPlate className="h-full">{children}</EmberPlate>
  ) : (
    <Card frame={surface} className="flex h-full flex-col">
      {children}
    </Card>
  );

export const Section: FC<SectionProps> = ({
  id,
  title,
  description,
  action,
  isBusy,
  surface = 'open',
  className,
  contentClassName,
  children
}) => {
  const headingId = useId();

  return (
    <section
      id={id}
      aria-labelledby={headingId}
      className={cn('min-w-0', className)}
    >
      <SectionSurface surface={surface}>
        <SectionHeader
          id={headingId}
          title={title}
          description={description}
          action={action}
        />

        <CardContent
          aria-busy={isBusy}
          className={cn('flex-1', contentClassName)}
        >
          {children}
        </CardContent>
      </SectionSurface>
    </section>
  );
};
