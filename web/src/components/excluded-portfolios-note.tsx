import type { FC } from 'react';

import Link from 'next/link';

import { useTranslations } from 'use-intl';

import type { ExcludedPortfolio } from '@/app/api/v1/portfolio';
import { APP_ROUTES } from '@/common/constants';
import { InfoNote } from '@/components/info-note';
import { useFormat } from '@/i18n/format';

type ExcludedPortfoliosNoteProps = Record<
  'portfolios',
  ReadonlyArray<ExcludedPortfolio>
> &
  Partial<Record<'className', string>>;

export const ExcludedPortfoliosNote: FC<ExcludedPortfoliosNoteProps> = ({
  portfolios,
  className
}) => {
  const t = useTranslations('portfolios.exclusion');
  const { formatList } = useFormat();

  if (portfolios.length === 0) return null;

  return (
    <InfoNote className={className}>
      {t.rich('note', {
        count: portfolios.length,
        names: formatList(portfolios.map(({ name }) => name)),
        link: (chunks) => (
          <Link
            href={APP_ROUTES.Protected.Portfolios}
            className="rounded-sm font-medium text-foreground underline underline-offset-4 ring-offset-background hover:text-primary focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2"
          >
            {chunks}
          </Link>
        )
      })}
    </InfoNote>
  );
};
