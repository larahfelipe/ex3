'use client';

import type { FC } from 'react';

import { useTranslations } from 'use-intl';

import type { PortfolioConcentration } from '@/app/api/v1/portfolio';
import { STATUS_TONES } from '@/common/constants';
import { EmptyState } from '@/components/data-state';
import {
  Metric,
  Percentage,
  PROMINENT_VALUE_CLASS
} from '@/components/financial';
import { SectionHeader } from '@/components/section-header';
import { Card, CardContent, TruncatedText } from '@/components/ui';
import { useFormat } from '@/i18n/format';
import { cn } from '@/lib/utils';

const HHI_LOW_THRESHOLD = 0.15;
const HHI_MODERATE_THRESHOLD = 0.25;
const HHI_FRACTION_DIGITS = 3;

const hhiLevelOf = (hhi: string): 'low' | 'moderate' | 'high' => {
  const value = Number(hhi);

  if (value < HHI_LOW_THRESHOLD) return 'low';
  if (value <= HHI_MODERATE_THRESHOLD) return 'moderate';

  return 'high';
};

const HHI_LEVEL_TONES = {
  low: STATUS_TONES.success,
  moderate: STATUS_TONES.warning,
  high: STATUS_TONES.error
} as const;

export const ConcentrationCard: FC<
  Record<'concentration', PortfolioConcentration>
> = ({ concentration }) => {
  const t = useTranslations('investments.consolidated');
  const { formatDecimal } = useFormat();
  const { largestPosition, topFiveShare, hhi, positionCount } = concentration;
  const hasMetrics =
    positionCount > 0 &&
    (largestPosition !== undefined ||
      topFiveShare !== undefined ||
      hhi !== undefined);
  const hhiLevel = hhi !== undefined ? hhiLevelOf(hhi) : null;

  return (
    <section aria-labelledby="consolidated-concentration" className="min-w-0">
      <Card frame="open" className="min-w-0">
        <SectionHeader
          id="consolidated-concentration"
          title={t('concentrationTitle')}
        />

        <CardContent className="min-w-0">
          {!hasMetrics ? (
            <EmptyState message={t('concentrationEmpty')} />
          ) : (
            <dl className="grid min-w-0 gap-4 md:grid-cols-3">
              <Metric
                label={t('largestPosition')}
                valueClassName={PROMINENT_VALUE_CLASS}
              >
                {largestPosition !== undefined ? (
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-baseline gap-x-2">
                      <span>{largestPosition.symbol}</span>

                      <span className="text-sm font-medium text-muted-foreground tabular-nums">
                        <Percentage value={largestPosition.allocation} />
                      </span>
                    </div>

                    <TruncatedText className="text-xs font-normal text-muted-foreground">
                      {largestPosition.name}
                    </TruncatedText>
                  </div>
                ) : (
                  <Percentage value={undefined} />
                )}
              </Metric>

              <Metric
                label={t('topFiveShare')}
                valueClassName={PROMINENT_VALUE_CLASS}
              >
                <Percentage value={topFiveShare} />
              </Metric>

              <Metric
                label={t('hhi')}
                info={t('hhiInfo')}
                valueClassName={PROMINENT_VALUE_CLASS}
              >
                {hhi !== undefined && hhiLevel !== null ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="tabular-nums">
                      {formatDecimal(hhi, HHI_FRACTION_DIGITS)}
                    </span>

                    <span
                      className={cn(
                        'rounded-full border px-2 py-0.5 text-xs font-medium',
                        HHI_LEVEL_TONES[hhiLevel]
                      )}
                    >
                      {t(`hhiLevels.${hhiLevel}`)}
                    </span>
                  </div>
                ) : (
                  <Percentage value={undefined} />
                )}
              </Metric>
            </dl>
          )}
        </CardContent>
      </Card>
    </section>
  );
};
