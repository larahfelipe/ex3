import type { FC } from 'react';

import type { PortfolioColor } from '@/app/api/v1/portfolios';
import { PORTFOLIO_COLOR_SWATCHES } from '@/common/constants';
import { cn } from '@/lib/utils';
import type { Maybe } from '@/types';

type PortfolioColorDotProps = Record<'color', Maybe<PortfolioColor>> &
  Partial<Record<'className', string>>;

export const portfolioSwatchOf = (color: Maybe<PortfolioColor>) =>
  color === null || color === undefined
    ? undefined
    : PORTFOLIO_COLOR_SWATCHES[color];

export const PortfolioColorDot: FC<PortfolioColorDotProps> = ({
  color,
  className
}) => (
  <span
    aria-hidden="true"
    className={cn(
      'inline-block size-2.5 shrink-0 rounded-full',
      portfolioSwatchOf(color) ?? 'border border-muted-foreground/60',
      className
    )}
  />
);
