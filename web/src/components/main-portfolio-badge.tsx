'use client';

import type { FC } from 'react';

import { Star } from 'lucide-react';
import { useTranslations } from 'use-intl';

export const MainPortfolioBadge: FC = () => {
  const t = useTranslations('portfolios');

  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-primary/30 bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
      <Star aria-hidden="true" className="size-3 fill-current" />

      {t('main')}
    </span>
  );
};
