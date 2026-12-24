'use client';

import { useId, useRef, useState, type FC, type KeyboardEvent } from 'react';

import { ChevronsUpDown, X } from 'lucide-react';
import { useTranslations } from 'use-intl';

import {
  IconButton,
  Popover,
  PopoverContent,
  PopoverTrigger,
  SELECT_TRIGGER_CLASS
} from '@/components/ui';
import { cn } from '@/lib/utils';

import {
  benchmarkLabelOf,
  benchmarkSymbolOf,
  chosenBenchmarkOf,
  ECONOMIC_BENCHMARK_SHORTCUTS,
  ECONOMIC_SERIES_PREFIX,
  knownBenchmarkKeyOf,
  MARKET_BENCHMARK_SHORTCUTS,
  NO_BENCHMARK,
  type KnownBenchmarkKey
} from './benchmark-picker-options';
import { BenchmarkPickerPanel } from './benchmark-picker-panel';

export {
  benchmarkLabelOf,
  BenchmarkPickerPanel,
  benchmarkSymbolOf,
  chosenBenchmarkOf,
  ECONOMIC_BENCHMARK_SHORTCUTS,
  ECONOMIC_SERIES_PREFIX,
  knownBenchmarkKeyOf,
  MARKET_BENCHMARK_SHORTCUTS,
  NO_BENCHMARK,
  type KnownBenchmarkKey
};

type BenchmarkPickerProps = {
  id: string;
  'aria-describedby'?: string;
  value: string | undefined;
  resolvedName?: string;
  className?: string;
  onChange: (nextValue: string) => void;
};

export const BenchmarkPicker: FC<BenchmarkPickerProps> = ({
  id,
  'aria-describedby': describedBy,
  value,
  resolvedName,
  className,
  onChange
}) => {
  const t = useTranslations('investments.performance');
  const searchInputRef = useRef<HTMLInputElement>(null);
  const listId = useId();
  const [isOpen, setIsOpen] = useState(false);

  const selectBenchmark = (nextValue: string) => {
    onChange(nextValue);
    setIsOpen(false);
  };

  const openFromKey = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (isOpen) return;

    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      setIsOpen(true);
    }
  };

  const activeLabel = benchmarkLabelOf(value, t, resolvedName);

  return (
    <div className={cn('flex min-w-0 items-center gap-1', className)}>
      <Popover modal open={isOpen} onOpenChange={setIsOpen}>
        <PopoverTrigger asChild>
          <button
            id={id}
            type="button"
            role="combobox"
            aria-haspopup="listbox"
            aria-expanded={isOpen}
            aria-controls={isOpen ? listId : undefined}
            aria-describedby={describedBy}
            className={cn(
              SELECT_TRIGGER_CLASS,
              'h-(--control-height) w-auto min-w-0 gap-2 text-left max-sm:flex-1 sm:max-w-60'
            )}
            onKeyDown={openFromKey}
          >
            <span className="min-w-0 truncate">{activeLabel}</span>

            <ChevronsUpDown
              aria-hidden="true"
              className="size-4 shrink-0 opacity-50"
            />
          </button>
        </PopoverTrigger>

        <PopoverContent
          align="start"
          aria-label={t('compareWith')}
          className="w-72 max-w-[calc(100vw-1rem)] p-0"
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            if (!window.matchMedia('(pointer: coarse)').matches)
              searchInputRef.current?.focus();
          }}
        >
          <BenchmarkPickerPanel
            listId={listId}
            value={value}
            inputRef={searchInputRef}
            onSelect={selectBenchmark}
            onClose={() => setIsOpen(false)}
          />
        </PopoverContent>
      </Popover>

      {value !== undefined && (
        <IconButton
          icon={X}
          variant="ghost"
          size="icon-sm"
          label={t('benchmarkClear')}
          onClick={() => onChange(NO_BENCHMARK)}
        />
      )}
    </div>
  );
};
