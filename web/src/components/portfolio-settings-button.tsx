'use client';

import { useState, type FC } from 'react';

import { Settings2 } from 'lucide-react';
import { useTranslations } from 'use-intl';

import type { Portfolio } from '@/app/api/v1/portfolios';
import { IconButton } from '@/components/ui';
import {
  LISTED_PORTFOLIOS_PAGE,
  usePortfolios,
  useUpdatePortfolio
} from '@/hooks/use-portfolio';

import {
  PortfolioFormDialog,
  portfolioUpdateOf
} from './portfolio-form-dialog';

export const PortfolioSettingsButton: FC<Record<'portfolio', Portfolio>> = ({
  portfolio
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const t = useTranslations('portfolios');
  const { data } = usePortfolios(LISTED_PORTFOLIOS_PAGE);
  const { mutateAsync: updatePortfolio } = useUpdatePortfolio();

  const takenNames = (data?.portfolios ?? [])
    .filter(({ id }) => id !== portfolio.id)
    .map(({ name }) => name);

  return (
    <>
      <IconButton
        variant="outline"
        size="icon"
        icon={Settings2}
        label={t('portfolioSettings')}
        aria-label={t('portfolioSettingsFor', { name: portfolio.name })}
        onClick={() => setIsOpen(true)}
      />

      {isOpen && (
        <PortfolioFormDialog
          target={{ kind: 'edit', portfolio }}
          takenNames={takenNames}
          onCancel={() => setIsOpen(false)}
          onSubmit={async (draft) => {
            await updatePortfolio(portfolioUpdateOf(draft, portfolio));
            setIsOpen(false);
          }}
        />
      )}
    </>
  );
};
