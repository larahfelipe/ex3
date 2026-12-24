import type { FC } from 'react';
import type { UseFormRegisterReturn } from 'react-hook-form';

import { Check } from 'lucide-react';
import { useTranslations } from 'use-intl';

import type { PortfolioColor } from '@/app/api/v1/portfolios';
import { PORTFOLIO_COLOR_SWATCHES, PORTFOLIO_COLORS } from '@/common/constants';
import { ChoiceField } from '@/components/form-field';
import { cn } from '@/lib/utils';

export const NO_PORTFOLIO_COLOR = 'none';

type ColorOption = PortfolioColor | typeof NO_PORTFOLIO_COLOR;

type PortfolioColorPickerProps = Record<'selected', string> &
  Record<'registration', UseFormRegisterReturn<'color'>>;

const COLOR_OPTIONS: ReadonlyArray<ColorOption> = [
  NO_PORTFOLIO_COLOR,
  ...PORTFOLIO_COLORS
];

const isColorOption = (value: string): value is ColorOption =>
  COLOR_OPTIONS.some((option) => option === value);

export const PortfolioColorPicker: FC<PortfolioColorPickerProps> = ({
  selected,
  registration
}) => {
  const t = useTranslations('portfolios.form');
  const tColors = useTranslations('portfolios.colors');

  return (
    <ChoiceField
      legend={t('color')}
      hint={t('colorHint', {
        color: tColors(isColorOption(selected) ? selected : NO_PORTFOLIO_COLOR)
      })}
    >
      <div className="flex flex-wrap gap-1.5 sm:gap-1">
        {COLOR_OPTIONS.map((option) => (
          <label key={option} className="cursor-pointer">
            <input
              type="radio"
              value={option}
              className="peer sr-only"
              {...registration}
            />

            <span
              aria-hidden="true"
              className="flex size-11 items-center justify-center rounded-full border-2 border-transparent p-0.5 transition-colors peer-checked:border-foreground peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus peer-not-checked:hover:border-muted-foreground/50 peer-checked:[&_svg]:opacity-100 sm:size-8"
            >
              <span
                className={cn(
                  'flex size-full items-center justify-center rounded-full',
                  option === NO_PORTFOLIO_COLOR
                    ? 'border border-dashed border-muted-foreground/70 text-foreground'
                    : cn(PORTFOLIO_COLOR_SWATCHES[option], 'text-background')
                )}
              >
                <Check
                  strokeWidth={3}
                  className="size-4 opacity-0 transition-opacity sm:size-3.5"
                />
              </span>
            </span>

            <span className="sr-only">{tColors(option)}</span>
          </label>
        ))}
      </div>
    </ChoiceField>
  );
};
