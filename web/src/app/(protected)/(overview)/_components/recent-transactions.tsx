import type { FC } from 'react';

import { useTranslations } from 'use-intl';

import type { Portfolio } from '@/app/api/v1/portfolios';
import type { TransactionFilters } from '@/app/api/v1/transactions';
import { APP_ROUTES } from '@/common/constants';
import { EmptyState, LoadingState } from '@/components/data-state';
import { QuerySection } from '@/components/query-section';
import { TransactionsTable } from '@/components/transactions-table';
import { Button } from '@/components/ui';
import { useTransactions } from '@/hooks/use-transactions';
import { OptimisticLink } from '@/providers/navigation-provider';

type RecentTransactionsProps = Record<'portfolio', Portfolio>;

export const RECENT_TRANSACTIONS_PAGE: TransactionFilters = {
  page: 1,
  pageSize: 5
};

export const RecentTransactions: FC<RecentTransactionsProps> = ({
  portfolio
}) => {
  const transactionsQuery = useTransactions(
    portfolio,
    RECENT_TRANSACTIONS_PAGE
  );
  const t = useTranslations('investments.overview.recentTransactions');

  const hasTransactions = (transactionsQuery.data?.total ?? 0) > 0;

  return (
    <QuerySection
      title={t('title')}
      query={transactionsQuery}
      errorMessage={t('loadFailed')}
      loading={<LoadingState label={t('loading')} />}
      action={
        hasTransactions ? (
          <Button
            asChild
            variant="link"
            size="sm"
            className="-my-2.5 min-h-11 px-1 sm:my-0 sm:h-auto sm:min-h-0 sm:p-0"
          >
            <OptimisticLink href={APP_ROUTES.Protected.Assets}>
              {t('viewAll')}
            </OptimisticLink>
          </Button>
        ) : undefined
      }
      isEmpty={({ total }) => total === 0}
      empty={<EmptyState message={t('empty')} />}
    >
      {({ items }) => (
        <TransactionsTable
          portfolio={portfolio}
          transactions={items}
          hasAssetColumn
        />
      )}
    </QuerySection>
  );
};
