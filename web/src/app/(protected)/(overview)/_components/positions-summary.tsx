import type { FC } from 'react';

import Link from 'next/link';

import { EyeOff } from 'lucide-react';
import { useTranslations } from 'use-intl';

import type { Portfolio } from '@/app/api/v1/portfolios';
import {
  APP_ROUTES,
  assetDetailRoute,
  LIST_SEPARATOR
} from '@/common/constants';
import { ClosedPositionsSwitch } from '@/components/closed-positions-switch';
import { EmptyState, LoadingState } from '@/components/data-state';
import {
  Money,
  Percentage,
  ProfitLoss,
  Quantity
} from '@/components/financial';
import { PageNavigation } from '@/components/page-navigation';
import { QuerySection } from '@/components/query-section';
import {
  Button,
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableRowHeader,
  TruncatedText
} from '@/components/ui';
import { usePageParam } from '@/hooks/use-page-param';
import {
  usePositions,
  useSavePortfolioPreference
} from '@/hooks/use-portfolio';
import { FIRST_PAGE } from '@/lib/pagination';

type PositionsSummaryProps = Record<'portfolio', Portfolio> &
  Record<'onAddAsset', VoidFunction> &
  Partial<Record<'className', string>>;

const POSITIONS_PAGE_SIZE = 10;
export const POSITIONS_PAGE_PARAM = 'positionsPage';

const HiddenClosedPositionsNote: FC<Record<'count', number>> = ({ count }) => {
  const t = useTranslations('investments.positions');

  return (
    <p className="flex items-start gap-2 text-sm text-pretty text-muted-foreground">
      <EyeOff aria-hidden="true" className="mt-0.5 size-4 shrink-0" />

      {t('closedHidden', { count })}
    </p>
  );
};

export const PositionsSummary: FC<PositionsSummaryProps> = ({
  portfolio,
  onAddAsset,
  className
}) => {
  const [requestedPage, goToPage] = usePageParam(POSITIONS_PAGE_PARAM);
  const positionsQuery = usePositions(portfolio, {
    page: requestedPage,
    pageSize: POSITIONS_PAGE_SIZE,
    status: portfolio.hideClosedPositions ? 'open' : undefined
  });
  const { mutate: savePreference } = useSavePortfolioPreference(portfolio);
  const closedCount = positionsQuery.data?.statusCounts.closed ?? 0;
  const t = useTranslations('investments');

  return (
    <QuerySection
      title={t('overview.positions.title')}
      className={className}
      query={positionsQuery}
      errorMessage={t('overview.positions.loadFailed')}
      loading={
        <LoadingState
          label={t('overview.positions.loading')}
          className="h-48"
        />
      }
      isEmpty={({ total, statusCounts }) =>
        total === 0 && statusCounts.closed === 0
      }
      empty={
        <EmptyState
          message={t('overview.positions.empty')}
          action={{ label: t('overview.addAsset'), onSelect: onAddAsset }}
        />
      }
      action={
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 max-sm:w-full sm:justify-end">
          {closedCount > 0 && <ClosedPositionsSwitch portfolio={portfolio} />}

          <Button
            asChild
            variant="link"
            size="sm"
            className="-my-2 h-auto px-0 py-2 sm:my-0 sm:py-0"
          >
            <Link href={APP_ROUTES.Protected.Assets}>
              {t('overview.positions.manage')}
            </Link>
          </Button>
        </div>
      }
    >
      {({ items, page, total, totalPages, statusCounts }) =>
        total === 0 ? (
          <EmptyState
            icon={EyeOff}
            message={t('positions.allClosed', { count: statusCounts.closed })}
            action={{
              label: t('positions.showClosed'),
              onSelect: () => savePreference({ hideClosedPositions: false })
            }}
          />
        ) : items.length === 0 ? (
          <EmptyState
            message={t('positions.emptyPage', { page })}
            action={{
              label: t('positions.goToPage', { page: totalPages }),
              onSelect: () => goToPage(totalPages)
            }}
          />
        ) : (
          <div className="space-y-4">
            <Table label={t('overview.positions.table')}>
              <TableCaption className="sr-only">
                {t('overview.positions.caption', {
                  currency: portfolio.baseCurrency
                })}
              </TableCaption>

              <TableHeader>
                <TableRow>
                  <TableHead>{t('metrics.asset')}</TableHead>

                  <TableHead className="text-right max-sm:hidden">
                    {t('metrics.quantity')}
                  </TableHead>

                  <TableHead className="text-right">
                    {t('metrics.marketValue')}
                  </TableHead>

                  <TableHead className="text-right max-sm:hidden">
                    {t('metrics.allocation')}
                  </TableHead>

                  <TableHead className="text-right max-sm:hidden">
                    {t('metrics.profitLoss')}
                  </TableHead>
                </TableRow>
              </TableHeader>

              <TableBody>
                {items.map((position) => (
                  <TableRow key={position.symbol}>
                    <TableRowHeader>
                      <div className="flex min-w-0 flex-col items-start gap-0.5">
                        <Button
                          asChild
                          variant="link"
                          className="h-auto p-0 font-medium"
                        >
                          <Link href={assetDetailRoute(position.symbol)}>
                            {position.symbol}
                          </Link>
                        </Button>

                        <TruncatedText className="line-clamp-1 text-xs text-muted-foreground">
                          {position.name}
                        </TruncatedText>

                        <span className="text-xs text-muted-foreground tabular-nums sm:hidden">
                          {t.rich('positions.held', {
                            quantity: () => (
                              <Quantity value={position.quantity} />
                            )
                          })}

                          {position.allocation !== undefined && (
                            <>
                              {LIST_SEPARATOR}

                              <Percentage value={position.allocation} />
                            </>
                          )}
                        </span>
                      </div>
                    </TableRowHeader>

                    <TableCell className="text-right whitespace-nowrap tabular-nums max-sm:hidden">
                      <Quantity value={position.quantity} />
                    </TableCell>

                    <TableCell className="text-right tabular-nums">
                      <div className="flex flex-col items-end gap-0.5">
                        <span className="whitespace-nowrap">
                          <Money
                            value={position.marketValue}
                            currency={position.baseCurrency}
                          />
                        </span>

                        <span className="text-xs sm:hidden">
                          <ProfitLoss
                            value={position.profitLoss}
                            percent={position.profitLossPercent}
                            currency={position.baseCurrency}
                          />
                        </span>
                      </div>
                    </TableCell>

                    <TableCell className="text-right tabular-nums max-sm:hidden">
                      <Percentage value={position.allocation} />
                    </TableCell>

                    <TableCell className="text-right whitespace-nowrap tabular-nums max-sm:hidden">
                      <ProfitLoss
                        value={position.profitLoss}
                        percent={position.profitLossPercent}
                        currency={position.baseCurrency}
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>

            {totalPages > FIRST_PAGE && (
              <PageNavigation
                label={t('overview.positions.pages')}
                page={page}
                totalPages={totalPages}
                onPageChange={goToPage}
              />
            )}

            {portfolio.hideClosedPositions && statusCounts.closed > 0 && (
              <HiddenClosedPositionsNote count={statusCounts.closed} />
            )}
          </div>
        )
      }
    </QuerySection>
  );
};
