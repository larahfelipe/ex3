import { useEffect, useId, type FC } from 'react';

import { useSearchParams } from 'next/navigation';

import { useTranslations } from 'use-intl';

import { updateUrlQuery } from '@/common/utils';
import {
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui';
import { cn } from '@/lib/utils';
import type { Maybe } from '@/types';

type CurrencyPickerProps = Record<'value', string> &
  Record<'currencies', ReadonlyArray<string>> &
  Record<'onChange', (currency: string) => void> &
  Partial<Record<'className', string>> &
  Partial<Record<'hideLabel', boolean>>;

const CURRENCY_PARAM = 'currency';

const CURRENCY_PATTERN = /^[A-Z]{3}$/;

const paramsWithCurrency = (current: URLSearchParams, currency: string) => {
  const params = new URLSearchParams(current);

  params.set(CURRENCY_PARAM, currency);

  return params;
};

export const useCurrencyParam = () => {
  const searchParams = useSearchParams();
  const requested = searchParams.get(CURRENCY_PARAM)?.toUpperCase();
  const currency =
    requested !== undefined && CURRENCY_PATTERN.test(requested)
      ? requested
      : null;

  const setCurrency = (next: string) =>
    updateUrlQuery(paramsWithCurrency(searchParams, next));

  return [currency, setCurrency] as const;
};

export const useAdoptedCurrency = (
  requested: Maybe<string>,
  answer:
    (Record<'currency', string> & Record<'currencies', string[]>) | undefined
) => {
  const searchParams = useSearchParams();
  const adopted =
    requested === null &&
    answer !== undefined &&
    answer.currencies.length > 0 &&
    !answer.currencies.includes(answer.currency)
      ? answer.currencies[0]
      : null;

  useEffect(() => {
    if (adopted === null) return;

    window.history.replaceState(
      {},
      '',
      `?${paramsWithCurrency(searchParams, adopted)}`
    );
  }, [adopted, searchParams]);
};

export const CurrencyPicker: FC<CurrencyPickerProps> = ({
  value,
  currencies,
  onChange,
  className,
  hideLabel = false
}) => {
  const t = useTranslations('common.form');
  const pickerId = useId();
  const offered = currencies.includes(value)
    ? currencies
    : [value, ...currencies];

  if (offered.length < 2) return null;

  return (
    <div className={cn('flex items-center gap-2', className)}>
      <Label
        htmlFor={pickerId}
        className={
          hideLabel ? 'sr-only' : 'text-sm font-normal text-muted-foreground'
        }
      >
        {t('currency')}
      </Label>

      <Select value={value} onValueChange={onChange}>
        <SelectTrigger id={pickerId} className="h-(--control-height) w-24">
          <SelectValue />
        </SelectTrigger>

        <SelectContent>
          {offered.map((currency) => (
            <SelectItem key={currency} value={currency}>
              {currency}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
};
