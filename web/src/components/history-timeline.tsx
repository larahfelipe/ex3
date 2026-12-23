import type { FC } from 'react';

import { ArrowRight, type LucideIcon } from 'lucide-react';
import { useTranslations } from 'use-intl';

import { useFormat } from '@/i18n/format';
import { srOnly } from '@/i18n/rich-text';
import { cn } from '@/lib/utils';
import type { Children } from '@/types';

export type HistoryChange = Record<'field' | 'label' | 'from' | 'to', string>;

export type HistoryMarker = Record<'icon', LucideIcon> & Record<'tone', string>;

type HistoryEntryProps = Children &
  Record<'marker', HistoryMarker> &
  Record<'title' | 'recordedAt', string>;

export const HistoryChanges: FC<
  Record<'changes', ReadonlyArray<HistoryChange>>
> = ({ changes }) => {
  const t = useTranslations('common.history');

  return (
    <dl className="space-y-1 text-sm">
      {changes.map(({ field, label, from, to }) => (
        <div key={field} className="flex flex-wrap gap-x-2">
          <dt className="text-muted-foreground first-letter:uppercase">
            {label}
          </dt>

          <dd className="min-w-0 wrap-anywhere">
            {t.rich('changeValue', {
              from: () => <span className="text-muted-foreground">{from}</span>,
              to: () => <span className="font-medium">{to}</span>,
              arrow: () => (
                <ArrowRight
                  aria-hidden="true"
                  className="mx-1 inline size-3.5 align-[-0.125em] text-muted-foreground"
                />
              ),
              hidden: srOnly
            })}
          </dd>
        </div>
      ))}
    </dl>
  );
};

export const HistoryEntry: FC<HistoryEntryProps> = ({
  marker: { icon: Icon, tone },
  title,
  recordedAt,
  children
}) => {
  const { formatExecutionDay } = useFormat();

  return (
    <li className="group relative grid grid-cols-[1.5rem_minmax(0,1fr)] gap-x-3 pb-4 last:pb-0">
      <span
        aria-hidden="true"
        className="absolute top-7 bottom-1 left-3 w-px -translate-x-1/2 bg-border group-last:hidden"
      />

      <span
        aria-hidden="true"
        className="flex size-6 items-center justify-center rounded-full border bg-surface-elevated"
      >
        <Icon className={cn('size-3.5', tone)} />
      </span>

      <div className="min-w-0 space-y-1 pt-0.5">
        <p className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
          <span className="font-medium">{title}</span>

          <time
            dateTime={recordedAt}
            className="text-xs text-muted-foreground tabular-nums"
          >
            {formatExecutionDay(recordedAt)}
          </time>
        </p>

        {children}
      </div>
    </li>
  );
};
