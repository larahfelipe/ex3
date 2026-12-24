import { useId, type FC, type ReactNode } from 'react';

import type { PositionDetail } from '@/app/api/v1/portfolio';
import { EmberPlate } from '@/components/ember-plate';
import { SectionHeader } from '@/components/section-header';
import { Card, CardContent } from '@/components/ui';
import type { usePositionIndicators } from '@/hooks/use-portfolio';
import type { Children } from '@/types';

type DetailSectionProps = Children &
  Record<'title', string> &
  Partial<Record<'action', ReactNode>> &
  Partial<Record<'isHero', boolean>>;

export type PositionSectionProps = Record<'position', PositionDetail>;

type IndicatorsQuery = ReturnType<typeof usePositionIndicators>;

export type IndicatorsQueryProps = Record<'query', IndicatorsQuery>;

export const DetailSection: FC<DetailSectionProps> = ({
  title,
  action,
  isHero = false,
  children
}) => {
  const headingId = useId();
  const content = (
    <>
      <SectionHeader id={headingId} title={title} action={action} />

      <CardContent className="space-y-5">{children}</CardContent>
    </>
  );

  return (
    <section aria-labelledby={headingId} className="min-w-0">
      {isHero ? (
        <EmberPlate className="h-full">{content}</EmberPlate>
      ) : (
        <Card frame="open" className="h-full">
          {content}
        </Card>
      )}
    </section>
  );
};
