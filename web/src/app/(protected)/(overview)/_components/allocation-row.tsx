import type { FC } from 'react';

import Link from 'next/link';

import { useTranslations } from 'use-intl';

import type { PortfolioAllocation } from '@/app/api/v1/portfolio';
import { STATUS_TONES } from '@/common/constants';
import {
  Money,
  Percentage,
  SIGNED_FORMAT,
  UnavailableValue
} from '@/components/financial';
import {
  TableCell,
  TableRow,
  TableRowHeader,
  TruncatedText
} from '@/components/ui';
import { useFormat } from '@/i18n/format';
import { isNonzeroDecimal } from '@/lib/decimal';
import { cn } from '@/lib/utils';

import type { AllocationGroup } from './allocation-groups';

type AllocationRowProps = Record<'group', AllocationGroup> &
  Pick<PortfolioAllocation, 'baseCurrency'> &
  Record<'comparesTargets', boolean> &
  Partial<Record<'isDimmed', boolean>> &
  Partial<Record<'onHighlight', (highlighted: boolean) => void>>;

export const AllocationRow: FC<AllocationRowProps> = ({
  group: {
    label,
    description,
    href,
    marketValue,
    allocation,
    target,
    tolerance,
    gap,
    gapValue,
    isOutsideBand,
    classAllocation,
    classLabel,
    isPlanned,
    portfolioTarget,
    color
  },
  baseCurrency,
  comparesTargets,
  isDimmed = false,
  onHighlight
}) => {
  const t = useTranslations('investments.allocation');
  const { formatPercentagePoints } = useFormat();
  const isAssetOfClass = classLabel !== undefined;
  const hasTarget = !isAssetOfClass || isPlanned === true;

  return (
    <TableRow
      className={cn(
        'transition-opacity duration-150',
        isDimmed && 'opacity-50'
      )}
      onMouseEnter={() => onHighlight?.(true)}
      onMouseLeave={() => onHighlight?.(false)}
      onFocus={() => onHighlight?.(true)}
      onBlur={() => onHighlight?.(false)}
    >
      <TableRowHeader>
        <div className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className={cn(
              'size-2.5 shrink-0 rounded-full',
              allocation !== undefined &&
                isNonzeroDecimal(allocation) &&
                color.swatch
            )}
          />

          <div className="flex min-w-0 flex-col">
            {href === undefined ? (
              <span className="font-medium">{label}</span>
            ) : (
              <Link
                href={href}
                className="w-fit rounded-sm font-medium underline-offset-4 ring-offset-background hover:underline focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2"
              >
                {label}
              </Link>
            )}

            {comparesTargets ? (
              <span className="flex flex-col text-xs text-muted-foreground tabular-nums">
                {description !== undefined && (
                  <TruncatedText className="line-clamp-1">
                    {description}
                  </TruncatedText>
                )}

                <span>
                  <Money value={marketValue} currency={baseCurrency} />
                </span>

                {!hasTarget ? (
                  <span>
                    {t.rich('targets.shareOfPortfolio', {
                      share: () => <Percentage value={allocation} />
                    })}
                  </span>
                ) : isAssetOfClass ? (
                  <>
                    <span>
                      {t.rich('targets.shareNowOfClass', {
                        share: () => <Percentage value={classAllocation} />,
                        type: classLabel
                      })}
                    </span>

                    <span className="inline-flex flex-wrap items-baseline gap-1">
                      {t.rich('targets.targetOfClass', {
                        share: () => <Percentage value={target} />,
                        type: classLabel
                      })}

                      {tolerance !== undefined && (
                        <span>
                          {t('targets.toleranceBand', {
                            points: formatPercentagePoints(tolerance)
                          })}
                        </span>
                      )}
                    </span>

                    {portfolioTarget !== undefined && (
                      <span>
                        {t.rich('targets.portfolioTarget', {
                          share: () => <Percentage value={portfolioTarget} />
                        })}
                      </span>
                    )}
                  </>
                ) : (
                  <>
                    <span>
                      {t.rich('targets.shareNow', {
                        share: () => <Percentage value={allocation} />
                      })}
                    </span>

                    <span className="inline-flex flex-wrap items-baseline gap-1">
                      {t.rich('targets.targetOf', {
                        share: () => <Percentage value={target} />
                      })}

                      {tolerance !== undefined && (
                        <span>
                          {t('targets.toleranceBand', {
                            points: formatPercentagePoints(tolerance)
                          })}
                        </span>
                      )}
                    </span>
                  </>
                )}

                {isOutsideBand && (
                  <span
                    className={cn(
                      'mt-0.5 w-fit rounded-full border px-1.5 py-0.5 text-[0.6875rem] font-medium',
                      STATUS_TONES.warning
                    )}
                  >
                    {t('targets.outsideBand')}
                  </span>
                )}
              </span>
            ) : (
              description !== undefined && (
                <TruncatedText className="line-clamp-1 text-xs text-muted-foreground">
                  {description}
                </TruncatedText>
              )
            )}
          </div>
        </div>
      </TableRowHeader>

      {comparesTargets ? (
        <TableCell className="text-right">
          {!hasTarget ? (
            <span className="text-xs text-muted-foreground">
              {t('targets.noTarget')}
            </span>
          ) : gap === undefined ? (
            <UnavailableValue />
          ) : (
            <div className="flex flex-col items-end">
              <span className="font-medium whitespace-nowrap">
                {t('targets.points', {
                  points: formatPercentagePoints(gap, SIGNED_FORMAT)
                })}
              </span>

              <span className="text-xs whitespace-nowrap text-muted-foreground">
                <Money value={gapValue} currency={baseCurrency} signed />
              </span>
            </div>
          )}
        </TableCell>
      ) : (
        <>
          <TableCell className="text-right font-medium whitespace-nowrap tabular-nums">
            <Percentage value={allocation} />

            <span className="hidden text-xs font-normal text-muted-foreground @max-2xs:block">
              <Money value={marketValue} currency={baseCurrency} />
            </span>
          </TableCell>

          <TableCell className="text-right whitespace-nowrap tabular-nums @max-2xs:hidden">
            <Money value={marketValue} currency={baseCurrency} />
          </TableCell>
        </>
      )}
    </TableRow>
  );
};
