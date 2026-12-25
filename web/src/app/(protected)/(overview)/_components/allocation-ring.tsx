import { useId, useMemo, type CSSProperties, type FC } from 'react';

import { useTranslations } from 'use-intl';

import type { PortfolioAllocation } from '@/app/api/v1/portfolio';
import { Money, UnavailableValue } from '@/components/financial';
import { useFormat } from '@/i18n/format';
import { cn } from '@/lib/utils';
import { PRIVATE_MASK, usePrivacy } from '@/providers/privacy-provider';

import type { AllocationGroup } from './allocation-groups';

type RingArc = Record<'key' | 'className', string> &
  Record<'start' | 'length', number>;

const RING_CIRCUMFERENCE = 100;
const RING_RADIUS = RING_CIRCUMFERENCE / (2 * Math.PI);
const RING_THICKNESS = 4.5;
const RING_GAP = 0.8;
const SMALLEST_ARC = 0.4;
const RING_CENTER = RING_RADIUS + RING_THICKNESS / 2;
const RING_SIZE = 2 * RING_CENTER;
const RING_VIEW_BOX = `0 0 ${RING_SIZE} ${RING_SIZE}`;
export const RING_SIZE_CLASS_NAME = 'size-40 shrink-0 @lg:size-48';

export const ringArcsOf = (
  groups: Array<Pick<AllocationGroup, 'key' | 'allocation' | 'color'>>
): RingArc[] =>
  groups.reduce<RingArc[]>((ringArcs, { key, allocation, color }) => {
    const length = Number(allocation ?? 0) * RING_CIRCUMFERENCE;

    if (length <= 0) return ringArcs;

    const previousArc = ringArcs.at(-1);

    return [
      ...ringArcs,
      {
        key,
        className: color.arc,
        start:
          previousArc === undefined
            ? 0
            : previousArc.start + previousArc.length,
        length
      }
    ];
  }, []);

type AllocationRingProps = Record<'groups', AllocationGroup[]> &
  Pick<PortfolioAllocation, 'totalValue' | 'baseCurrency'> &
  Partial<Record<'activeKey', string | null>>;

export const AllocationRing: FC<AllocationRingProps> = ({
  groups,
  totalValue,
  baseCurrency,
  activeKey = null
}) => {
  const t = useTranslations('investments.metrics');
  const { formatCompactMoney } = useFormat();
  const { isPrivate } = usePrivacy();
  const maskId = useId();
  const arcs = useMemo(() => ringArcsOf(groups), [groups]);
  const gap = arcs.length > 1 ? RING_GAP : 0;

  return (
    <div className={cn('relative', RING_SIZE_CLASS_NAME)}>
      <svg
        aria-hidden="true"
        viewBox={RING_VIEW_BOX}
        className="size-full -rotate-90"
      >
        <mask
          id={maskId}
          maskUnits="userSpaceOnUse"
          x={0}
          y={0}
          width={RING_SIZE}
          height={RING_SIZE}
        >
          <circle
            cx={RING_CENTER}
            cy={RING_CENTER}
            r={RING_RADIUS}
            fill="none"
            stroke="white"
            strokeWidth={RING_THICKNESS + 0.5}
            strokeDasharray={`${RING_CIRCUMFERENCE} 0`}
            className="animate-ring-sweep"
            style={{ '--ring-length': RING_CIRCUMFERENCE } as CSSProperties}
          />
        </mask>

        <circle
          cx={RING_CENTER}
          cy={RING_CENTER}
          r={RING_RADIUS}
          fill="none"
          strokeWidth={RING_THICKNESS}
          className="stroke-muted"
        />

        <g mask={`url(#${maskId})`} fill="none" strokeWidth={RING_THICKNESS}>
          {arcs.map(({ key, className, start, length }) => {
            const drawn = Math.max(length - gap, SMALLEST_ARC);

            return (
              <circle
                key={key}
                cx={RING_CENTER}
                cy={RING_CENTER}
                r={RING_RADIUS}
                strokeDasharray={`${drawn} ${RING_CIRCUMFERENCE - drawn}`}
                strokeDashoffset={-(start + (length - drawn) / 2)}
                className={
                  activeKey === null
                    ? className
                    : cn(
                        className,
                        'transition-opacity duration-150',
                        activeKey !== key && 'opacity-30'
                      )
                }
              />
            );
          })}
        </g>
      </svg>

      <p className="absolute inset-0 flex animate-in flex-col items-center justify-center px-5 text-center duration-500 ease-out fade-in-0 zoom-in-95 @lg:px-6">
        <span className="text-xs text-muted-foreground">{t('totalValue')}</span>

        <span className="text-lg font-semibold tracking-tight tabular-nums @lg:text-xl">
          {totalValue === undefined ? (
            <UnavailableValue />
          ) : (
            <>
              <span aria-hidden="true">
                {isPrivate
                  ? PRIVATE_MASK
                  : formatCompactMoney(totalValue, baseCurrency)}
              </span>

              <span className="sr-only">
                <Money value={totalValue} currency={baseCurrency} />
              </span>
            </>
          )}
        </span>
      </p>
    </div>
  );
};
