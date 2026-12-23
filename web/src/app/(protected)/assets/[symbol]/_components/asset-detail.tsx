'use client';

import { useState, type FC } from 'react';

import Link from 'next/link';
import { useRouter } from 'next/navigation';

import { ArrowLeft, ArrowRightLeft, Plus, Wallet } from 'lucide-react';
import { useTranslations } from 'use-intl';

import type {
  InstrumentType,
  PositionDetail,
  ReturnIndicators
} from '@/app/api/v1/portfolio';
import {
  APP_ROUTES,
  assetDetailRoute,
  LIST_SEPARATOR
} from '@/common/constants';
import { EmptyState, ErrorState, LoadingState } from '@/components/data-state';
import {
  HEADLINE_VALUE_CLASS,
  Metric,
  METRIC_ROW_CLASS,
  Money,
  Percentage,
  Price,
  ProfitLoss,
  PROMINENT_VALUE_CLASS,
  Quantity
} from '@/components/financial';
import { PageHeader } from '@/components/page-header';
import { PerformanceChart } from '@/components/performance-chart';
import { QuerySection } from '@/components/query-section';
import { RefreshPortfolioButton } from '@/components/refresh-portfolio-button';
import { TransactionFormDialog } from '@/components/transaction-form-dialog';
import { Button, DialogPresence, Skeleton } from '@/components/ui';
import { useMigrateAsset, useUpdateFixedIncomeAsset } from '@/hooks/use-assets';
import {
  useActivePortfolio,
  usePosition,
  usePositionFundamentals,
  usePositionIndicators
} from '@/hooks/use-portfolio';
import { useCreateTransaction } from '@/hooks/use-transactions';
import { useFormat } from '@/i18n/format';
import { isNotFoundError } from '@/lib/axios';
import type { Maybe } from '@/types';

import { FundamentalsSection } from './asset-fundamentals';
import { AssetHistory } from './asset-history';
import { MarketSection } from './asset-market';
import { AssetTransactions } from './asset-transactions';
import {
  DetailSection,
  type IndicatorsQueryProps,
  type PositionSectionProps
} from './detail-section';
import { EditFixedIncomeDialog } from './edit-fixed-income-dialog';
import { FixedIncomeSection } from './fixed-income-section';
import { MigrateTickerDialog } from './migrate-ticker-dialog';

type AssetDetailProps = Record<'symbol', string>;

type ReturnsSectionProps = Pick<PositionDetail, 'type'> & IndicatorsQueryProps;

type PositionReturnsProps = Pick<PositionDetail, 'type'> &
  Record<'returns', ReturnIndicators>;

type IncomeKind = 'income' | 'interest';

const INCOME_KINDS: Record<InstrumentType, Maybe<IncomeKind>> = {
  STOCK: 'income',
  ETF: 'income',
  FUND: 'income',
  REIT: 'income',
  BOND: 'interest',
  TREASURY: 'interest',
  CRYPTO: null,
  CASH: null,
  OTHER: null
};

const RECORDED_INCOME_KIND: IncomeKind = 'income';

const PositionSection: FC<PositionSectionProps> = ({
  position: {
    baseCurrency,
    quantity,
    averageCost,
    marketPrice,
    marketValue,
    allocation,
    profitLoss,
    profitLossPercent
  }
}) => {
  const t = useTranslations('investments.asset.position');

  return (
    <DetailSection title={t('title')}>
      <dl className={METRIC_ROW_CLASS}>
        <Metric label={t('marketValue')} valueClassName={HEADLINE_VALUE_CLASS}>
          <Money value={marketValue} currency={baseCurrency} />
        </Metric>

        <Metric
          label={t('unrealizedProfitLoss')}
          valueClassName={PROMINENT_VALUE_CLASS}
        >
          <ProfitLoss
            value={profitLoss}
            percent={profitLossPercent}
            currency={baseCurrency}
          />
        </Metric>
      </dl>

      <dl className="grid grid-cols-2 gap-4 border-t pt-5">
        <Metric label={t('quantity')}>
          <Quantity value={quantity} />
        </Metric>

        <Metric label={t('averageCost')}>
          <Price sensitive value={averageCost} currency={baseCurrency} />
        </Metric>

        <Metric label={t('marketPrice')}>
          <Price value={marketPrice} currency={baseCurrency} />
        </Metric>

        <Metric label={t('allocation')}>
          <Percentage value={allocation} />
        </Metric>
      </dl>
    </DetailSection>
  );
};

const PositionReturns: FC<PositionReturnsProps> = ({
  type,
  returns: {
    currency,
    since,
    realizedProfitLoss,
    income,
    trailingIncome,
    yieldOnCost
  }
}) => {
  const t = useTranslations('investments.asset.returns');
  const { formatExecutionDay } = useFormat();
  const incomeKind =
    INCOME_KINDS[type] ?? (income === '0' ? null : RECORDED_INCOME_KIND);

  return (
    <div className="space-y-5">
      <dl className={METRIC_ROW_CLASS}>
        <Metric
          label={t('realizedProfitLoss')}
          valueClassName={HEADLINE_VALUE_CLASS}
        >
          <ProfitLoss value={realizedProfitLoss} currency={currency} />
        </Metric>

        {incomeKind !== null && (
          <Metric
            label={t('incomeReceived', { kind: incomeKind })}
            valueClassName={PROMINENT_VALUE_CLASS}
          >
            <Money value={income} currency={currency} />
          </Metric>
        )}
      </dl>

      <dl className="grid grid-cols-2 gap-4 border-t pt-5">
        {incomeKind !== null && (
          <>
            <Metric label={t('trailingIncome', { kind: incomeKind })}>
              <Money value={trailingIncome} currency={currency} />
            </Metric>

            <Metric label={t('yieldOnCost')} info={t('yieldOnCostExplanation')}>
              <Percentage value={yieldOnCost} />
            </Metric>
          </>
        )}

        <Metric label={t('since')}>
          <time dateTime={since}>{formatExecutionDay(since)}</time>
        </Metric>
      </dl>
    </div>
  );
};

const ReturnsSection: FC<ReturnsSectionProps> = ({ type, query }) => {
  const t = useTranslations('investments.asset.returns');

  return (
    <QuerySection
      title={t('title')}
      query={query}
      errorMessage={t('loadFailed')}
      loading={<LoadingState label={t('loading')} className="h-32" />}
      isEmpty={({ returns }) => returns === undefined}
      empty={<EmptyState message={t('empty')} />}
    >
      {({ returns }) =>
        returns !== undefined && (
          <PositionReturns type={type} returns={returns} />
        )
      }
    </QuerySection>
  );
};

const NON_FUNDAMENTAL_TYPES = new Set<InstrumentType>([
  'BOND',
  'TREASURY',
  'CRYPTO',
  'CASH'
]);

export const AssetDetail: FC<AssetDetailProps> = ({ symbol }) => {
  const router = useRouter();
  const t = useTranslations('investments');
  const {
    data: portfolio,
    isPending,
    isError,
    isSuccess,
    refetch
  } = useActivePortfolio();
  const positionQuery = usePosition(portfolio, symbol);
  const indicatorsQuery = usePositionIndicators(portfolio, symbol);
  const fundamentalsQuery = usePositionFundamentals(portfolio, symbol);
  const { mutateAsync: createTransaction } = useCreateTransaction(portfolio);
  const { mutateAsync: migrateAsset } = useMigrateAsset(portfolio);
  const { mutateAsync: updateFixedIncome } =
    useUpdateFixedIncomeAsset(portfolio);
  const [isAddingTransaction, setIsAddingTransaction] = useState(false);
  const [isMigratingTicker, setIsMigratingTicker] = useState(false);
  const [isEditingFixedIncome, setIsEditingFixedIncome] = useState(false);
  const { data: position, error: positionError } = positionQuery;

  const isPositionPending =
    portfolio !== undefined && portfolio !== null && positionQuery.isPending;
  const isAssetMissing =
    positionError !== null && isNotFoundError(positionError);
  const heldPosition = isAssetMissing ? undefined : position;
  const resolvedSymbol = heldPosition?.symbol ?? symbol.toUpperCase();
  const canLoadAssetHistory =
    portfolio !== undefined &&
    portfolio !== null &&
    !isAssetMissing &&
    !(positionError !== null && position === undefined);

  const aliasesSummary =
    heldPosition?.aliases && heldPosition.aliases.length > 0
      ? t('asset.previousTickers', {
          symbols: heldPosition.aliases
            .map(({ oldSymbol }) => oldSymbol)
            .join(', ')
        })
      : undefined;

  return (
    <div className="space-y-6">
      <PageHeader
        title={heldPosition?.symbol ?? symbol.toUpperCase()}
        isPending={isPending || isPositionPending}
        description={
          heldPosition
            ? aliasesSummary
              ? `${heldPosition.name}${LIST_SEPARATOR}${aliasesSummary}`
              : heldPosition.name
            : undefined
        }
        action={
          portfolio &&
          heldPosition && (
            <div className="flex flex-wrap items-center gap-2 max-sm:w-full">
              <RefreshPortfolioButton portfolio={portfolio} />

              {heldPosition.fixedIncome === undefined && (
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-1.5 max-sm:flex-1"
                  onClick={() => setIsMigratingTicker(true)}
                >
                  <ArrowRightLeft size={16} aria-hidden="true" />

                  {t('asset.migrate.trigger')}
                </Button>
              )}

              <Button
                size="sm"
                className="gap-1.5 max-sm:flex-1"
                onClick={() => setIsAddingTransaction(true)}
              >
                <Plus size={16} aria-hidden="true" />

                {t('asset.addTransaction')}
              </Button>
            </div>
          )
        }
        navigation={
          <Button
            asChild
            variant="link"
            size="sm"
            className="-my-2 h-auto gap-1.5 px-0 py-2 text-muted-foreground sm:my-0 sm:py-0"
          >
            <Link href={APP_ROUTES.Protected.Assets}>
              <ArrowLeft aria-hidden="true" className="size-4" />

              {t('asset.back')}
            </Link>
          </Button>
        }
      />

      {isPending && (
        <LoadingState label={t('overview.loading')} className="h-64" />
      )}

      {isError && !portfolio && (
        <ErrorState message={t('overview.loadFailed')} onRetry={refetch} />
      )}

      {isSuccess && !portfolio && (
        <EmptyState
          icon={Wallet}
          title={t('overview.noPortfolioTitle')}
          message={t('overview.noPortfolio')}
          action={{
            label: t('overview.createPortfolio'),
            href: APP_ROUTES.Protected.Portfolios
          }}
        />
      )}

      {isPositionPending && (
        <LoadingState label={t('asset.loading')}>
          <div className="space-y-6">
            <Skeleton aria-hidden="true" className="h-72 w-full rounded-2xl" />

            <div className="grid gap-6 lg:grid-cols-2">
              <Skeleton
                aria-hidden="true"
                className="h-64 w-full rounded-2xl"
              />

              <Skeleton
                aria-hidden="true"
                className="h-64 w-full rounded-2xl"
              />
            </div>
          </div>
        </LoadingState>
      )}

      {isAssetMissing && (
        <EmptyState
          message={t('asset.notHeld', { symbol: symbol.toUpperCase() })}
          action={{
            label: t('asset.viewAssets'),
            href: APP_ROUTES.Protected.Assets
          }}
        />
      )}

      {positionError !== null && !isAssetMissing && position === undefined && (
        <ErrorState
          message={t('asset.loadFailed')}
          onRetry={positionQuery.refetch}
        />
      )}

      {portfolio && heldPosition && (
        <>
          <FixedIncomeSection
            position={heldPosition}
            onEdit={() => setIsEditingFixedIncome(true)}
          />

          <MarketSection position={heldPosition} query={indicatorsQuery} />

          <div className="grid gap-6 lg:grid-cols-2">
            <PositionSection position={heldPosition} />

            <ReturnsSection type={heldPosition.type} query={indicatorsQuery} />
          </div>

          {heldPosition.fixedIncome === undefined &&
            !NON_FUNDAMENTAL_TYPES.has(heldPosition.type) && (
              <FundamentalsSection query={fundamentalsQuery} />
            )}

          <DialogPresence>
            {isAddingTransaction && (
              <TransactionFormDialog
                key="add-transaction"
                portfolio={portfolio}
                target={{
                  kind: 'create',
                  symbol: heldPosition.symbol,
                  currency: portfolio.baseCurrency
                }}
                onCancel={() => setIsAddingTransaction(false)}
                onSubmit={async (draft) => {
                  await createTransaction({
                    ...draft,
                    assetSymbol: heldPosition.symbol
                  });
                  setIsAddingTransaction(false);
                }}
              />
            )}

            {isMigratingTicker && heldPosition.fixedIncome === undefined && (
              <MigrateTickerDialog
                key="migrate-ticker"
                symbol={heldPosition.symbol}
                onCancel={() => setIsMigratingTicker(false)}
                onConfirm={async (newSymbol) => {
                  await migrateAsset({
                    symbol: heldPosition.symbol,
                    newSymbol
                  });
                  setIsMigratingTicker(false);
                  router.replace(assetDetailRoute(newSymbol));
                }}
              />
            )}

            {isEditingFixedIncome && heldPosition.fixedIncome && (
              <EditFixedIncomeDialog
                key="edit-fixed-income"
                position={heldPosition}
                fixedIncome={heldPosition.fixedIncome}
                onCancel={() => setIsEditingFixedIncome(false)}
                onConfirm={async (fixedIncome) => {
                  await updateFixedIncome({
                    symbol: heldPosition.symbol,
                    fixedIncome
                  });
                  setIsEditingFixedIncome(false);
                }}
              />
            )}
          </DialogPresence>
        </>
      )}

      {canLoadAssetHistory && portfolio && (
        <>
          <PerformanceChart portfolio={portfolio} symbol={resolvedSymbol} />

          <AssetTransactions
            portfolio={portfolio}
            symbol={resolvedSymbol}
            onAddTransaction={
              heldPosition ? () => setIsAddingTransaction(true) : undefined
            }
          />

          <AssetHistory portfolio={portfolio} symbol={resolvedSymbol} />
        </>
      )}
    </div>
  );
};
