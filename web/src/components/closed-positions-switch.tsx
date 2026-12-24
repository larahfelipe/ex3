'use client';

import { useId, type FC } from 'react';

import { useTranslations } from 'use-intl';

import type { Portfolio } from '@/app/api/v1/portfolios';
import { Label, Switch } from '@/components/ui';
import { useSavePortfolioPreference } from '@/hooks/use-portfolio';
import { cn } from '@/lib/utils';

type ClosedPositionsSwitchProps = Record<'portfolio', Portfolio> &
  Partial<Record<'className', string>>;

export const ClosedPositionsSwitch: FC<ClosedPositionsSwitchProps> = ({
  portfolio,
  className
}) => {
  const t = useTranslations('investments.positions');
  const id = useId();
  const { mutate } = useSavePortfolioPreference(portfolio);

  return (
    <div
      className={cn(
        'flex min-h-(--control-height) items-center gap-2',
        className
      )}
    >
      <Switch
        id={id}
        checked={portfolio.hideClosedPositions}
        onCheckedChange={(hideClosedPositions) =>
          mutate({ hideClosedPositions })
        }
      />

      <Label
        htmlFor={id}
        className="cursor-pointer text-sm font-normal whitespace-nowrap"
      >
        {t('hideClosed')}
      </Label>
    </div>
  );
};
