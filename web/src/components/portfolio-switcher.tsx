import { useId, type FC } from 'react';

import Link from 'next/link';

import { toast } from 'sonner';
import { useTranslations } from 'use-intl';

import type { Portfolio } from '@/app/api/v1/portfolios';
import { APP_ROUTES } from '@/common/constants';
import { Label, SearchableSelect } from '@/components/ui';
import {
  LISTED_PORTFOLIOS_PAGE,
  selectActivePortfolio,
  usePortfolios
} from '@/hooks/use-portfolio';
import { cn } from '@/lib/utils';

type PortfolioSwitcherProps = Record<'portfolio', Portfolio> &
  Partial<Record<'onSwitch', VoidFunction>> &
  Partial<Record<'lockedHint' | 'className', string>>;

export const PortfolioSwitcher: FC<PortfolioSwitcherProps> = ({
  portfolio,
  onSwitch,
  lockedHint,
  className
}) => {
  const selectId = useId();
  const hintId = useId();
  const t = useTranslations('investments.overview');
  const tPortfolios = useTranslations('portfolios');
  const { data } = usePortfolios(LISTED_PORTFOLIOS_PAGE);

  if (data === undefined || data.pagination.total < 2) return null;

  const { portfolios, pagination } = data;
  const isActiveListed = portfolios.some(({ id }) => id === portfolio.id);
  const options = [...(isActiveListed ? [] : [portfolio]), ...portfolios].map(
    ({ id, name, baseCurrency, description, isMain }) => ({
      value: id,
      label: t('portfolioOption', { name, currency: baseCurrency }),
      description: description ?? undefined,
      badge: isMain ? tPortfolios('main') : undefined
    })
  );

  const isLocked = lockedHint !== undefined;

  const switchTo = (portfolioId: string) => {
    if (isLocked) return;

    const chosen = portfolios.find(({ id }) => id === portfolioId);

    if (chosen === undefined || chosen.id === portfolio.id) return;

    if (!selectActivePortfolio(chosen.id)) {
      toast.error(tPortfolios('storageBlocked'));
      return;
    }

    onSwitch?.();
    toast.success(tPortfolios('activated', { name: chosen.name }));
  };

  return (
    <div
      className={cn(
        'flex flex-wrap items-center gap-2 max-sm:w-full sm:justify-end',
        className
      )}
    >
      <Label
        htmlFor={selectId}
        className="text-sm font-normal text-muted-foreground"
      >
        {t('portfolio')}
      </Label>

      <SearchableSelect
        id={selectId}
        value={portfolio.id}
        options={options}
        className="h-(--control-height) w-auto min-w-0 gap-2 max-sm:flex-1 sm:max-w-64"
        disabled={isLocked}
        aria-describedby={isLocked ? hintId : undefined}
        onValueChange={switchTo}
      />

      {isLocked && (
        <p
          id={hintId}
          className="basis-full text-xs text-pretty text-muted-foreground sm:text-right"
        >
          {lockedHint}
        </p>
      )}

      {!isLocked && pagination.total > portfolios.length && (
        <Link
          href={APP_ROUTES.Protected.Portfolios}
          className="rounded-sm text-sm font-medium whitespace-nowrap text-muted-foreground underline-offset-4 ring-offset-background hover:text-foreground hover:underline focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2"
        >
          {t('allPortfolios')}
        </Link>
      )}
    </div>
  );
};
