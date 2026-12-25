import type { FC } from 'react';

import Link from 'next/link';

import { CircleAlert, Clock } from 'lucide-react';
import { useTranslations } from 'use-intl';

import type {
  Change,
  CurrencyAmount,
  PeriodTotals
} from '@/app/api/v1/finances';
import { LIST_SEPARATOR } from '@/common/constants';
import { ProgressGauge } from '@/components/progress-gauge';
import { useFormat, type Format } from '@/i18n/format';
import type { Translator } from '@/i18n/translator';
import { compareDecimals, isNonzeroDecimal } from '@/lib/decimal';
import { cn } from '@/lib/utils';
import type { DecimalString } from '@/types';

type AlertTone = 'negative' | 'warning';

const ALERT_TONES: Record<AlertTone, string> = {
  negative: 'border-negative/40 bg-negative/5',
  warning: 'border-warning/40 bg-warning/5'
};

const ALERT_ICONS = {
  negative: { Icon: CircleAlert, className: 'text-negative' },
  warning: { Icon: Clock, className: 'text-warning' }
} as const;

export const totalsText = (
  totals: ReadonlyArray<CurrencyAmount>,
  { formatMoney }: Format
) =>
  totals
    .map(({ amount, currency }) => formatMoney(amount, currency))
    .join(LIST_SEPARATOR);

export const AlertTotals: FC<
  Record<'tone', AlertTone> &
    Record<'title', string> &
    Record<'totals', ReadonlyArray<CurrencyAmount>> &
    Partial<Record<'href', string>>
> = ({ tone, title, totals, href }) => {
  const format = useFormat();
  const { Icon, className } = ALERT_ICONS[tone];
  const content = (
    <>
      <Icon
        aria-hidden="true"
        className={cn('mt-0.5 size-4 shrink-0', className)}
      />

      <span className="min-w-0 space-y-0.5">
        <span className="block text-sm font-semibold">{title}</span>

        <span className="block text-sm text-muted-foreground tabular-nums wrap-anywhere">
          {totalsText(totals, format)}
        </span>
      </span>
    </>
  );
  const boxClass = cn(
    'flex items-start gap-3 rounded-lg border px-4 py-3',
    ALERT_TONES[tone]
  );

  return href === undefined ? (
    <div className={boxClass}>{content}</div>
  ) : (
    <Link
      href={href}
      className={cn(
        boxClass,
        'ring-offset-background transition-colors outline-hidden hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2'
      )}
    >
      {content}
    </Link>
  );
};

const UNSIGNED: Intl.NumberFormatOptions = { signDisplay: 'never' };

const LARGEST_SHOWN_CHANGE = '1';

const isShownPercent = (
  percent: Change['percent']
): percent is NonNullable<Change['percent']> =>
  percent !== null &&
  compareDecimals(percent.replace(/^-/, ''), LARGEST_SHOWN_CHANGE) <= 0;

export const changeTextOf = (
  { amount, percent }: Change,
  currency: string,
  period: string,
  t: Translator<'finances.summary'>,
  { formatMoney, formatPercent }: Format
) => {
  if (!isNonzeroDecimal(amount)) return t('same', { period });

  const money = formatMoney(amount, currency, UNSIGNED);
  const amountText = isShownPercent(percent)
    ? t('withPercent', {
        amount: money,
        percent: formatPercent(percent, UNSIGNED)
      })
    : money;

  return amount.startsWith('-')
    ? t('less', { amount: amountText, period })
    : t('more', { amount: amountText, period });
};

export const SettledGauge: FC<
  Pick<PeriodTotals, 'settled'> &
    Record<'scheduled', DecimalString> &
    Record<'currency', string>
> = ({ settled, scheduled, currency }) => {
  const t = useTranslations('finances.summary');
  const { formatMoney } = useFormat();

  if (!isNonzeroDecimal(scheduled)) return null;

  return (
    <ProgressGauge
      label={t('settledLabel')}
      text={t('settled', {
        settled: formatMoney(settled, currency),
        scheduled: formatMoney(scheduled, currency)
      })}
      value={Number(settled)}
      max={Number(scheduled)}
    />
  );
};
