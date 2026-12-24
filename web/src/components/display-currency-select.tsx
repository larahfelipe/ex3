'use client';

import { useId, type FC } from 'react';

import { useSearchParams } from 'next/navigation';

import { OFFERED_CURRENCIES } from '@/common/constants';
import { updateUrlQuery } from '@/common/utils';
import {
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui';

const CURRENCY_PARAM = 'currency';

export const useDisplayCurrencyParam = () => {
  const searchParams = useSearchParams();
  const raw = searchParams?.get(CURRENCY_PARAM)?.toUpperCase();
  const requestedCurrency =
    OFFERED_CURRENCIES.find((code) => code === raw) ?? null;

  const setCurrency = (nextCurrency: string) => {
    const params = new URLSearchParams(searchParams ?? undefined);

    params.set(CURRENCY_PARAM, nextCurrency);
    updateUrlQuery(params);
  };

  return [requestedCurrency, setCurrency] as const;
};

type DisplayCurrencySelectProps = {
  label: string;
  value: string;
  onChange: (currency: string) => void;
};

export const DisplayCurrencySelect: FC<DisplayCurrencySelectProps> = ({
  label,
  value,
  onChange
}) => {
  const id = useId();

  return (
    <div className="flex min-w-0 items-center gap-2 max-sm:flex-1">
      <Label
        htmlFor={id}
        className="text-sm font-normal text-muted-foreground sm:whitespace-nowrap"
      >
        {label}
      </Label>

      <Select value={value} onValueChange={onChange}>
        <SelectTrigger
          id={id}
          aria-label={label}
          className="h-(--control-height) w-28 max-sm:w-auto max-sm:min-w-20 max-sm:flex-1"
        >
          <SelectValue placeholder={value} />
        </SelectTrigger>

        <SelectContent>
          {OFFERED_CURRENCIES.map((code) => (
            <SelectItem key={code} value={code}>
              {code}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
};
