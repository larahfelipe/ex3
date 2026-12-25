import type { FC, ReactNode } from 'react';

import { TrendingDown, TrendingUp, type LucideIcon } from 'lucide-react';
import { useTranslations } from 'use-intl';

import {
  signedValueTone,
  signOf,
  type MoneyPartRole,
  type ValueSign
} from '@/common/utils';
import { TextWithInfoTip } from '@/components/info-tip';
import { useFormat } from '@/i18n/format';
import { cn } from '@/lib/utils';
import { PRIVATE_MASK, usePrivacy } from '@/providers/privacy-provider';
import type { Children, DecimalString } from '@/types';

type ValueProps = Partial<Record<'value', DecimalString>>;

type CurrencyValueProps = ValueProps & Partial<Record<'currency', string>>;

type MoneyProps = CurrencyValueProps & Partial<Record<'signed', boolean>>;

type PriceProps = CurrencyValueProps &
  Partial<Record<'exact' | 'sensitive', boolean>>;

type TrendProps = ValueProps & Partial<Record<'hasArrow', boolean>>;

type ProfitLossProps = CurrencyValueProps &
  Partial<Record<'percent', DecimalString>> &
  Partial<Record<'unit' | 'stacked', boolean>>;

type MetricProps = Children &
  Record<'label', string> &
  Partial<Record<'className' | 'valueClassName', string>> &
  Partial<Record<'info', ReactNode>> &
  Partial<Record<'as', 'dl-item' | 'div'>>;

const NO_VALUE = '—';

export const HEADLINE_VALUE_CLASS =
  'font-display text-[1.75rem] leading-tight font-semibold tracking-[-0.02em] tabular-nums sm:text-[2rem]';

export const HERO_VALUE_CLASS =
  'font-display text-[2.25rem] leading-none font-semibold tracking-[-0.035em] tabular-nums min-[375px]:text-[2.75rem] sm:text-[3.5rem]';

export const PROMINENT_VALUE_CLASS =
  'font-display text-lg leading-snug font-semibold tracking-[-0.01em] tabular-nums';

export const METRIC_ROW_CLASS =
  'flex flex-wrap items-baseline gap-x-6 gap-y-4 sm:gap-x-10';

export const SIGNED_FORMAT: Intl.NumberFormatOptions = {
  signDisplay: 'exceptZero'
};

const CHANGE_ARROWS: Record<ValueSign, LucideIcon | undefined> = {
  negative: TrendingDown,
  zero: undefined,
  positive: TrendingUp
};

const ChangeArrow: FC<Record<'value', DecimalString>> = ({ value }) => {
  const Arrow = CHANGE_ARROWS[signOf(value)];

  return (
    Arrow && (
      <Arrow
        aria-hidden="true"
        className="mr-1 inline size-[0.8em] align-[-0.05em]"
      />
    )
  );
};

export const UnavailableValue: FC = () => {
  const t = useTranslations('common.states');

  return (
    <span className="text-muted-foreground">
      <span aria-hidden="true">{NO_VALUE}</span>

      <span className="sr-only">{t('notAvailable')}</span>
    </span>
  );
};

const MaskedValue: FC = () => {
  const t = useTranslations('common.privacy');

  return (
    <span className="tracking-widest select-none">
      <span aria-hidden="true">{PRIVATE_MASK}</span>

      <span className="sr-only">{t('hiddenValue')}</span>
    </span>
  );
};

export const Money: FC<MoneyProps> = ({ value, currency, signed }) => {
  const { formatMoney } = useFormat();
  const { isPrivate } = usePrivacy();

  if (value === undefined || currency === undefined)
    return <UnavailableValue />;

  if (isPrivate) return <MaskedValue />;

  return formatMoney(value, currency, signed ? SIGNED_FORMAT : undefined);
};

const MONEY_PART_CLASSES: Readonly<Record<MoneyPartRole, string>> = {
  unit: 'mr-[0.12em] align-[0.62em] text-[0.42em] font-medium tracking-normal',
  whole: '',
  fraction: 'text-[0.55em] tracking-normal'
};

export const MoneyFigure: FC<CurrencyValueProps> = ({ value, currency }) => {
  const { formatMoneyParts } = useFormat();
  const { isPrivate } = usePrivacy();

  if (value === undefined || currency === undefined)
    return <UnavailableValue />;

  if (isPrivate) return <MaskedValue />;

  const minorPartTone =
    signOf(value) === 'negative' ? 'text-current/80' : 'text-muted-foreground';

  return (
    <span className="whitespace-nowrap">
      {formatMoneyParts(value, currency).map(({ role, text }, index) => (
        <span
          key={index}
          className={cn(
            MONEY_PART_CLASSES[role],
            role !== 'whole' && minorPartTone
          )}
        >
          {text}
        </span>
      ))}
    </span>
  );
};

export const Price: FC<PriceProps> = ({
  value,
  currency,
  exact,
  sensitive
}) => {
  const { formatPrice, formatUnitAmount } = useFormat();
  const { isPrivate } = usePrivacy();

  if (value === undefined || currency === undefined)
    return <UnavailableValue />;

  if (sensitive && isPrivate) return <MaskedValue />;

  return exact
    ? formatPrice(value, currency)
    : formatUnitAmount(value, currency);
};

export const Quantity: FC<ValueProps> = ({ value }) => {
  const { formatQuantity } = useFormat();

  return value === undefined ? <UnavailableValue /> : formatQuantity(value);
};

export const Percentage: FC<ValueProps> = ({ value }) => {
  const { formatPercent } = useFormat();

  return value === undefined ? <UnavailableValue /> : formatPercent(value);
};

export const Trend: FC<TrendProps> = ({ value, hasArrow = true }) => {
  const { formatPercent } = useFormat();

  if (value === undefined) return <UnavailableValue />;

  return (
    <span className={cn('whitespace-nowrap', signedValueTone(value))}>
      {hasArrow && <ChangeArrow value={value} />}

      {formatPercent(value, SIGNED_FORMAT)}
    </span>
  );
};

export const ProfitLoss: FC<ProfitLossProps> = ({
  value,
  percent,
  currency,
  unit,
  stacked = false
}) => {
  const { formatMoney, formatPercent, formatUnitChange } = useFormat();
  const { isPrivate } = usePrivacy();

  if (value === undefined || currency === undefined)
    return <UnavailableValue />;

  return (
    <span
      className={cn(
        stacked
          ? 'inline-flex flex-col items-end gap-y-0.5'
          : 'inline-flex flex-wrap items-baseline gap-x-2 in-[.text-right]:justify-end',
        signedValueTone(value)
      )}
    >
      <span className="whitespace-nowrap">
        <ChangeArrow value={value} />

        {unit ? (
          formatUnitChange(value, currency, SIGNED_FORMAT)
        ) : isPrivate ? (
          <MaskedValue />
        ) : (
          formatMoney(value, currency, SIGNED_FORMAT)
        )}
      </span>

      {percent !== undefined && (
        <span className="text-xs">{formatPercent(percent, SIGNED_FORMAT)}</span>
      )}
    </span>
  );
};

export const Metric: FC<MetricProps> = ({
  label,
  className,
  valueClassName,
  info,
  as = 'dl-item',
  children
}) => {
  const t = useTranslations('common.metric');
  const LabelTag = as === 'div' ? 'p' : 'dt';
  const ValueTag = as === 'div' ? 'div' : 'dd';

  return (
    <div className={cn('min-w-0 space-y-1', className)}>
      <LabelTag className="text-sm text-muted-foreground">
        {info === undefined ? (
          label
        ) : (
          <TextWithInfoTip text={label} label={t('about', { label })}>
            {info}
          </TextWithInfoTip>
        )}
      </LabelTag>

      <ValueTag
        className={cn(
          'font-medium tabular-nums wrap-break-word',
          valueClassName
        )}
      >
        {children}
      </ValueTag>
    </div>
  );
};
