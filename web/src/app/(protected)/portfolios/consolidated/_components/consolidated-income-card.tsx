'use client';

import type { FC } from 'react';

import { useTranslations } from 'use-intl';

import type { PortfolioIncome } from '@/app/api/v1/portfolio';
import { EmptyState } from '@/components/data-state';
import { Metric, Money } from '@/components/financial';
import { SectionHeader } from '@/components/section-header';
import { Card, CardContent } from '@/components/ui';
import { useFormat } from '@/i18n/format';

export const ConsolidatedIncomeCard: FC<Record<'income', PortfolioIncome>> = ({
  income
}) => {
  const t = useTranslations('investments');
  const { currencyNameOf } = useFormat();

  return (
    <section aria-labelledby="consolidated-income" className="min-w-0">
      <Card frame="open" className="min-w-0">
        <SectionHeader
          id="consolidated-income"
          title={t('consolidated.incomeTitle')}
        />

        <CardContent className="min-w-0 space-y-4">
          {income.byCurrency.length === 0 ? (
            <EmptyState message={t('consolidated.incomeEmpty')} />
          ) : (
            <>
              <div className="grid min-w-0 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {income.byCurrency.map((group) => (
                  <div
                    key={group.currency}
                    className="min-w-0 space-y-2 rounded-lg border p-4"
                  >
                    <p className="text-sm font-medium">
                      {t('overview.income.inCurrency', {
                        currency: group.currency,
                        name: currencyNameOf(group.currency)
                      })}
                    </p>

                    <dl className="flex flex-wrap gap-x-6 gap-y-2">
                      <Metric label={t('overview.income.trailingTotal')}>
                        <Money
                          value={group.trailingTotal}
                          currency={group.currency}
                        />
                      </Metric>

                      <Metric label={t('overview.income.total')}>
                        <Money value={group.total} currency={group.currency} />
                      </Metric>
                    </dl>
                  </div>
                ))}
              </div>

              <p className="text-xs text-muted-foreground">
                {t('consolidated.incomeNote')}
              </p>
            </>
          )}
        </CardContent>
      </Card>
    </section>
  );
};
