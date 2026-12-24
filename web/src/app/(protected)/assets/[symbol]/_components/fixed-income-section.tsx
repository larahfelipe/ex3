import type { FC } from 'react';

import { Pencil, TriangleAlert } from 'lucide-react';
import { useTranslations } from 'use-intl';

import { Metric, Money } from '@/components/financial';
import { Button } from '@/components/ui';
import { useFormat } from '@/i18n/format';
import { curveStatusNoticesOf } from '@/lib/fixed-income-curve';

import { DetailSection, type PositionSectionProps } from './detail-section';

export const FixedIncomeSection: FC<
  PositionSectionProps & Record<'onEdit', VoidFunction>
> = ({ position, onEdit }) => {
  const t = useTranslations('investments.asset.fixedIncome');
  const tCurveStatus = useTranslations(
    'investments.asset.fixedIncome.curveStatus'
  );
  const format = useFormat();
  const { formatCalendarDay, formatPercent, formatQuantity } = format;
  const fixedIncome = position.fixedIncome;

  if (!fixedIncome) return null;

  const rateLabel = t(`rateFormats.${fixedIncome.indexer}`, {
    rate: formatQuantity(fixedIncome.rate)
  });

  const curveNotices = curveStatusNoticesOf(
    fixedIncome.curveStatus,
    tCurveStatus,
    format
  );

  return (
    <DetailSection
      title={t('title')}
      action={
        <Button
          variant="outline"
          size="sm"
          className="gap-1.5"
          onClick={onEdit}
        >
          <Pencil size={14} aria-hidden="true" />

          {t('editTrigger')}
        </Button>
      }
    >
      {curveNotices.length > 0 && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-warning/30 bg-warning/10 p-3 text-sm"
        >
          <TriangleAlert
            aria-hidden="true"
            className="mt-0.5 size-4 shrink-0 text-warning"
          />

          <div className="min-w-0 space-y-1">
            {curveNotices.map((notice) => (
              <p key={notice}>{notice}</p>
            ))}
          </div>
        </div>
      )}

      <dl className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
        <Metric label={t('remuneration')}>{rateLabel}</Metric>

        <Metric label={t('issueDate')}>
          {formatCalendarDay(fixedIncome.issueDate)}
        </Metric>

        {fixedIncome.applicationDate && (
          <Metric label={t('applicationDate')}>
            {formatCalendarDay(fixedIncome.applicationDate)}
          </Metric>
        )}

        {fixedIncome.maturityDate && (
          <Metric label={t('maturityDate')}>
            {formatCalendarDay(fixedIncome.maturityDate)}
          </Metric>
        )}

        {fixedIncome.liquidity && (
          <Metric label={t('liquidity')}>{fixedIncome.liquidity}</Metric>
        )}

        <Metric label={t('taxation')}>
          {fixedIncome.isTaxExempt
            ? t('taxExempt')
            : fixedIncome.taxEstimate !== undefined
              ? t('taxRegressiveRate', {
                  rate: formatPercent(fixedIncome.taxEstimate.taxRate)
                })
              : t('taxRegressive')}
        </Metric>

        {fixedIncome.taxEstimate && (
          <>
            <Metric label={t('holdingDays')}>
              {t('daysCount', { count: fixedIncome.taxEstimate.holdingDays })}
            </Metric>

            <Metric label={t('estimatedTax')}>
              <Money
                value={fixedIncome.taxEstimate.estimatedTax}
                currency={position.baseCurrency}
              />
            </Metric>

            <Metric label={t('netValue')}>
              <Money
                value={fixedIncome.taxEstimate.netMarketValue}
                currency={position.baseCurrency}
              />
            </Metric>
          </>
        )}
      </dl>
    </DetailSection>
  );
};
