import type { FC } from 'react';

import { cn } from '@/lib/utils';

type EmberGaugeProps = Record<'label' | 'text', string> &
  Record<'value' | 'max', number> &
  Partial<Record<'tone', 'negative'>>;

export const EmberGauge: FC<EmberGaugeProps> = ({
  label,
  text,
  value,
  max,
  tone
}) => {
  const percent = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;

  return (
    <div className="space-y-2">
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(percent)}
        aria-valuetext={text}
        className="h-2 rounded-full bg-foreground/10"
      >
        {percent > 0 && (
          <div
            style={{ width: `${percent}%` }}
            className={cn(
              'h-full min-w-2 rounded-full motion-safe:transition-[width] motion-safe:duration-500',
              tone === 'negative'
                ? 'bg-negative'
                : 'bg-linear-to-r from-chart-1 to-ember-tip shadow-ember-soft'
            )}
          />
        )}
      </div>

      <p aria-hidden="true" className="text-sm text-muted-foreground">
        {text}
      </p>
    </div>
  );
};
