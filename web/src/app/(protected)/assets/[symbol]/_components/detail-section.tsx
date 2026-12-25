import type { FC, ReactNode } from 'react';

import type { PositionDetail } from '@/app/api/v1/portfolio';
import { Section } from '@/components/section';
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
  isHero = false,
  ...section
}) => (
  <Section
    surface={isHero ? 'sheet' : 'open'}
    contentClassName="space-y-5"
    {...section}
  />
);
