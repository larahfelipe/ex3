import { useId, type FC } from 'react';

import { HandCoins } from 'lucide-react';
import { useTranslations } from 'use-intl';

import type { CurrencyIncome } from '@/app/api/v1/portfolio';
import type { Portfolio } from '@/app/api/v1/portfolios';
import { APP_ROUTES } from '@/common/constants';
import { EmptyState, LoadingState } from '@/components/data-state';
import { Metric, Money, PROMINENT_VALUE_CLASS } from '@/components/financial';
import { QuerySection } from '@/components/query-section';
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableRowHeader
} from '@/components/ui';
import { useIncome } from '@/hooks/use-portfolio';
import { useFormat } from '@/i18n/format';

type IncomeSummaryProps = Record<'portfolio', Portfolio>;

type CurrencyIncomeSummaryProps = Record<'income', CurrencyIncome> &
  Record<'since', string> &
  Record<'isHeaded', boolean>;

const CurrencyIncomeSummary: FC<CurrencyIncomeSummaryProps> = ({
  income: { currency, total, trailingTotal, byType },
  since,
  isHeaded
}) => {
  const headingId = useId();
  const t = useTranslations('investments.overview.income');
  const tTypes = useTranslations('transactions.types');
  const { currencyNameOf } = useFormat();

  return (
    <div
      role={isHeaded ? 'group' : undefined}
      aria-labelledby={isHeaded ? headingId : undefined}
      className="space-y-3"
    >
      {isHeaded && (
        <h3 id={headingId} className="text-sm font-medium">
          {t('inCurrency', {
            currency,
            name: currencyNameOf(currency)
          })}
        </h3>
      )}

      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <dl className="grid grid-cols-1 content-start gap-4 min-[380px]:grid-cols-2 md:grid-cols-1">
          <Metric
            label={t('trailingTotal')}
            info={t('trailingExplanation', { since })}
            valueClassName={PROMINENT_VALUE_CLASS}
          >
            <Money value={trailingTotal} currency={currency} />
          </Metric>

          <Metric label={t('total')}>
            <Money value={total} currency={currency} />
          </Metric>
        </dl>

        <Table label={t('table', { currency })}>
          <TableCaption className="sr-only">
            {t('caption', { currency })}
          </TableCaption>

          <TableHeader>
            <TableRow>
              <TableHead>{t('type')}</TableHead>

              <TableHead className="text-right">
                <span>{t('trailingTotal')}</span>

                <span className="block text-xs font-normal sm:hidden">
                  {t('total')}
                </span>
              </TableHead>

              <TableHead className="text-right max-sm:hidden">
                {t('total')}
              </TableHead>
            </TableRow>
          </TableHeader>

          <TableBody>
            {byType.map((typeIncome) => (
              <TableRow key={typeIncome.type}>
                <TableRowHeader>{tTypes(typeIncome.type)}</TableRowHeader>

                <TableCell className="text-right whitespace-nowrap tabular-nums">
                  <div className="flex flex-col items-end gap-0.5">
                    <span className="font-medium">
                      <Money
                        value={typeIncome.trailingTotal}
                        currency={currency}
                      />
                    </span>

                    <span className="text-xs text-muted-foreground sm:hidden">
                      <Money value={typeIncome.total} currency={currency} />
                    </span>
                  </div>
                </TableCell>

                <TableCell className="text-right whitespace-nowrap tabular-nums max-sm:hidden">
                  <Money value={typeIncome.total} currency={currency} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
};

export const IncomeSummary: FC<IncomeSummaryProps> = ({ portfolio }) => {
  const incomeQuery = useIncome(portfolio);
  const t = useTranslations('investments.overview.income');
  const tRecent = useTranslations('investments.overview.recentTransactions');
  const { formatSeriesDay } = useFormat();

  return (
    <QuerySection
      title={t('title')}
      query={incomeQuery}
      errorMessage={t('loadFailed')}
      loading={<LoadingState label={t('loading')} className="h-32" />}
      isEmpty={({ byCurrency }) => byCurrency.length === 0}
      empty={
        <EmptyState
          icon={HandCoins}
          message={t('empty')}
          action={{
            label: tRecent('viewAll'),
            href: APP_ROUTES.Protected.Assets
          }}
        />
      }
    >
      {({ trailingFrom, byCurrency }) => (
        <div className="space-y-6">
          {byCurrency.map((income) => (
            <CurrencyIncomeSummary
              key={income.currency}
              income={income}
              since={formatSeriesDay(trailingFrom)}
              isHeaded={byCurrency.length > 1}
            />
          ))}

          <p className="text-xs text-muted-foreground">
            {t('note', { currencyCount: byCurrency.length })}
          </p>
        </div>
      )}
    </QuerySection>
  );
};
