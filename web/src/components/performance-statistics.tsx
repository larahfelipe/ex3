import type { FC } from 'react';

import { useTranslations } from 'use-intl';

import type { PerformanceStatistics as Statistics } from '@/app/api/v1/portfolio';
import { Metric, Percentage, Trend } from '@/components/financial';
import { useFormat } from '@/i18n/format';

type PerformanceStatisticsProps = Record<'statistics', Statistics> &
  Record<'isMoneyWeightedOmitted', boolean>;

const DETAIL_CLASS = 'text-xs font-normal text-muted-foreground';

export const PerformanceStatistics: FC<PerformanceStatisticsProps> = ({
  statistics: { drawdown, annualizedTwr, moneyWeighted, volatility },
  isMoneyWeightedOmitted
}) => {
  const t = useTranslations('investments.performance.statistics');
  const { formatSeriesDay, formatPercent } = useFormat();

  return (
    <section aria-label={t('title')} className="space-y-3 border-t pt-4">
      <dl className="grid grid-cols-[repeat(auto-fill,minmax(10rem,1fr))] gap-4">
        {moneyWeighted !== undefined && (
          <Metric
            label={t('moneyWeighted')}
            info={t('moneyWeightedInfo', {
              since: formatSeriesDay(moneyWeighted.since)
            })}
          >
            <Trend value={moneyWeighted.periodReturn} />

            {moneyWeighted.annualized !== undefined && (
              <span className={`block ${DETAIL_CLASS}`}>
                {t('perYear', {
                  rate: formatPercent(moneyWeighted.annualized)
                })}
              </span>
            )}
          </Metric>
        )}

        {annualizedTwr !== undefined && (
          <Metric
            label={t('annualizedTwr')}
            info={t('annualizedTwrInfo', {
              days: annualizedTwr.days,
              since: formatSeriesDay(annualizedTwr.since)
            })}
          >
            <Trend value={annualizedTwr.annualized} />
          </Metric>
        )}

        <Metric label={t('maxDrawdown')} info={t('maxDrawdownInfo')}>
          <Trend value={drawdown.max} />

          {drawdown.peakOn !== undefined && drawdown.troughOn !== undefined && (
            <span className={`block ${DETAIL_CLASS}`}>
              {drawdown.recoveredOn === undefined
                ? t('drawdownNotRecovered', {
                    peak: formatSeriesDay(drawdown.peakOn),
                    trough: formatSeriesDay(drawdown.troughOn)
                  })
                : t('drawdownRecovered', {
                    peak: formatSeriesDay(drawdown.peakOn),
                    trough: formatSeriesDay(drawdown.troughOn),
                    day: formatSeriesDay(drawdown.recoveredOn)
                  })}
            </span>
          )}
        </Metric>

        <Metric label={t('currentDrawdown')} info={t('currentDrawdownInfo')}>
          <Trend value={drawdown.current} />
        </Metric>

        {volatility !== undefined && (
          <Metric
            label={t('volatility')}
            info={t('volatilityInfo', {
              observations: volatility.observations
            })}
          >
            <Percentage value={volatility.annualized} />
          </Metric>
        )}
      </dl>

      {isMoneyWeightedOmitted && (
        <p className={DETAIL_CLASS}>{t('moneyWeightedNominalOnly')}</p>
      )}
    </section>
  );
};
