'use client';

import type * as React from 'react';
import {
  DayPicker,
  getDefaultClassNames,
  useDayPicker,
  type ChevronProps,
  type DropdownProps
} from 'react-day-picker';
import { enUS, ptBR } from 'react-day-picker/locale';

import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp
} from 'lucide-react';
import { useLocale } from 'use-intl';

import type { Locale } from '@/i18n/config';
import { useFormat } from '@/i18n/format';
import { startOfMonthInYear, startOfMonthNumbered } from '@/lib/dates';
import { cn } from '@/lib/utils';

import { buttonVariants } from './button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from './select';
import { Tooltip, TooltipContent, TooltipTrigger } from './tooltip';

type CalendarProps = React.ComponentProps<typeof DayPicker> &
  Partial<Record<'numberOfMonths', 1>>;

type CalendarDropdownProps = DropdownProps & {
  onValueChange: (value: number) => void;
};

const DAY_PICKER_LOCALES = {
  'pt-BR': ptBR,
  'en-US': enUS
} satisfies Record<Locale, CalendarProps['locale']>;

const CHEVRONS = {
  left: ChevronLeft,
  right: ChevronRight,
  up: ChevronUp,
  down: ChevronDown
} as const;

const CalendarNavButton = ({
  'aria-label': label,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement>) =>
  label ? (
    <Tooltip>
      <TooltipTrigger asChild>
        <button aria-label={label} {...props} />
      </TooltipTrigger>

      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  ) : (
    <button {...props} />
  );

const CalendarChevron = ({ orientation = 'left', className }: ChevronProps) => {
  const Icon = CHEVRONS[orientation];

  return <Icon aria-hidden="true" className={cn('size-4', className)} />;
};

const CalendarDropdown = ({
  options = [],
  value,
  disabled,
  'aria-label': label,
  onValueChange
}: CalendarDropdownProps) => {
  const selected = options.find((option) => option.value === value);

  return (
    <Select
      disabled={disabled}
      value={selected === undefined ? undefined : String(selected.value)}
      onValueChange={(chosen) => onValueChange(Number(chosen))}
    >
      <SelectTrigger
        aria-label={label}
        className="h-10 w-auto gap-1 border-transparent bg-transparent px-2 text-sm font-medium hover:border-transparent hover:bg-accent hover:text-accent-foreground data-[state=open]:bg-accent data-[state=open]:text-accent-foreground sm:h-8 [&>svg]:transition-opacity hover:[&>svg]:opacity-100 data-[state=open]:[&>svg]:opacity-100 disabled:border-transparent"
      >
        <SelectValue />
      </SelectTrigger>

      <SelectContent className="max-h-64">
        {options.map((option) => (
          <SelectItem
            key={option.value}
            value={String(option.value)}
            disabled={option.disabled}
          >
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
};

const CalendarMonthsDropdown = (props: DropdownProps) => {
  const { months, goToMonth } = useDayPicker();

  return (
    <CalendarDropdown
      {...props}
      onValueChange={(month) =>
        goToMonth(startOfMonthNumbered(months[0].date, month))
      }
    />
  );
};

const CalendarYearsDropdown = (props: DropdownProps) => {
  const { months, goToMonth } = useDayPicker();

  return (
    <CalendarDropdown
      {...props}
      onValueChange={(year) =>
        goToMonth(startOfMonthInYear(months[0].date, year))
      }
    />
  );
};

const Calendar = ({
  className,
  classNames,
  formatters,
  showOutsideDays = true,
  ...props
}: CalendarProps) => {
  const defaultClassNames = getDefaultClassNames();
  const locale = useLocale();
  const { formatShortMonth } = useFormat();

  return (
    <DayPicker
      locale={DAY_PICKER_LOCALES[locale]}
      showOutsideDays={showOutsideDays}
      className={cn('text-sm', className)}
      classNames={{
        root: defaultClassNames.root,
        months: 'relative flex flex-col gap-4',
        month: 'flex w-full flex-col gap-3',
        nav: 'pointer-events-none absolute inset-x-0 top-0 flex h-10 items-center justify-between sm:h-9',
        button_previous: cn(
          buttonVariants({ variant: 'ghost', size: 'icon' }),
          'pointer-events-auto size-10 aria-disabled:opacity-50 sm:size-9 pointer-coarse:size-11'
        ),
        button_next: cn(
          buttonVariants({ variant: 'ghost', size: 'icon' }),
          'pointer-events-auto size-10 aria-disabled:opacity-50 sm:size-9 pointer-coarse:size-11'
        ),
        month_caption:
          'flex h-10 items-center justify-center px-11 sm:h-9 sm:px-10',
        caption_label:
          'flex h-8 items-center gap-1 rounded-md px-2 font-medium',
        dropdowns: 'flex items-center gap-1',
        month_grid: 'w-full border-collapse',
        weekdays: 'grid grid-cols-7',
        weekday:
          'w-9 text-center text-[0.8rem] font-normal text-muted-foreground min-[360px]:w-10 sm:w-9',
        week: 'mt-1 grid w-full grid-cols-7',
        day: 'p-0 text-center',
        day_button: cn(
          buttonVariants({ variant: 'ghost', size: 'icon' }),
          'size-9 font-normal tabular-nums min-[360px]:size-10 sm:size-9'
        ),
        selected:
          '[&>button]:bg-primary [&>button]:text-primary-foreground [&>button]:hover:bg-primary [&>button]:hover:text-primary-foreground',
        today: '[&>button]:font-semibold [&>button]:underline',
        outside: 'text-muted-foreground',
        disabled: 'text-muted-foreground opacity-50',
        hidden: 'invisible',
        ...classNames
      }}
      formatters={{ formatMonthDropdown: formatShortMonth, ...formatters }}
      components={{
        Chevron: CalendarChevron,
        MonthsDropdown: CalendarMonthsDropdown,
        NextMonthButton: CalendarNavButton,
        PreviousMonthButton: CalendarNavButton,
        YearsDropdown: CalendarYearsDropdown
      }}
      {...props}
    />
  );
};

export { Calendar };
