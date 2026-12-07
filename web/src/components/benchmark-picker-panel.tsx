'use client';

import { useEffect, useState, type FC, type RefObject } from 'react';

import { Check, Search } from 'lucide-react';
import { useTranslations } from 'use-intl';

import { INSTRUMENT_LIMITS } from '@/common/constants';
import { useInstrumentSearch } from '@/hooks/use-instruments';
import { cn } from '@/lib/utils';

import {
  benchmarkOptionIdOf,
  buildBenchmarkOptions,
  handleBenchmarkInputKeyDown,
  initialActiveIndexOf,
  NO_BENCHMARK,
  type BenchmarkOption
} from './benchmark-picker-options';

const SEARCH_DEBOUNCE_MS = 300;

type BenchmarkOptionItemProps = {
  option: BenchmarkOption;
  optionId: string;
  isSelected: boolean;
  isActive: boolean;
  onActivate: VoidFunction;
  onSelect: VoidFunction;
};

const BenchmarkOptionItem: FC<BenchmarkOptionItemProps> = ({
  option,
  optionId,
  isSelected,
  isActive,
  onActivate,
  onSelect
}) => (
  // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/interactive-supports-focus -- focus stays in the combobox search input, which handles keys and identifies the active option via aria-activedescendant
  <div
    id={optionId}
    role="option"
    aria-selected={isSelected}
    data-active={isActive || undefined}
    className={cn(
      'flex min-h-11 w-full cursor-default items-center justify-between gap-2 rounded-sm px-2 py-2 text-left select-none data-active:bg-accent data-active:text-accent-foreground sm:min-h-8 sm:py-1.5',
      option.emphasized && 'font-medium'
    )}
    onPointerMove={onActivate}
    onPointerDown={(event) => event.preventDefault()}
    onClick={onSelect}
  >
    {option.description === undefined ? (
      <span>{option.label}</span>
    ) : (
      <span className="min-w-0">
        <span className="block font-medium">{option.label}</span>

        <span className="block truncate text-xs text-muted-foreground">
          {option.description}
        </span>
      </span>
    )}

    {isSelected && <Check aria-hidden="true" className="size-4 shrink-0" />}
  </div>
);

type BenchmarkPickerPanelProps = {
  listId: string;
  value: string | undefined;
  inputRef?: RefObject<HTMLInputElement | null>;
  initialQuery?: string;
  onSelect: (nextValue: string) => void;
  onClose: VoidFunction;
};

export const BenchmarkPickerPanel: FC<BenchmarkPickerPanelProps> = ({
  listId,
  value,
  inputRef,
  initialQuery = '',
  onSelect,
  onClose
}) => {
  const t = useTranslations('investments.performance');
  const [queryInput, setQueryInput] = useState(initialQuery);
  const [debouncedQuery, setDebouncedQuery] = useState<string | null>(() => {
    const trimmed = initialQuery.trim();

    return trimmed === '' ? null : trimmed;
  });
  const [activeIndex, setActiveIndex] = useState(() =>
    initialActiveIndexOf(value)
  );

  const trimmedQuery = queryInput.trim();

  useEffect(() => {
    const target = trimmedQuery === '' ? null : trimmedQuery;

    if (target === debouncedQuery) return;

    const timeout = setTimeout(
      () => setDebouncedQuery(target),
      SEARCH_DEBOUNCE_MS
    );

    return () => clearTimeout(timeout);
  }, [trimmedQuery, debouncedQuery]);

  const { data: searchResults, isFetching } =
    useInstrumentSearch(debouncedQuery);

  const isSearching =
    trimmedQuery !== '' && (trimmedQuery !== debouncedQuery || isFetching);

  const sections = buildBenchmarkOptions({
    trimmedQuery,
    debouncedQuery,
    searchResults,
    isSearching,
    t
  });

  const clampedActiveIndex =
    sections.flatOptions.length === 0
      ? -1
      : Math.min(activeIndex, sections.flatOptions.length - 1);
  const activeOption =
    clampedActiveIndex >= 0
      ? sections.flatOptions[clampedActiveIndex]
      : undefined;

  const indexByValue = new Map(
    sections.flatOptions.map((option, index) => [option.value, index])
  );

  const moveTo = (index: number) => {
    const target = sections.flatOptions[index];

    setActiveIndex(index);

    if (target)
      document
        .getElementById(benchmarkOptionIdOf(listId, target.value))
        ?.scrollIntoView?.({ block: 'nearest' });
  };

  const renderOption = (option: BenchmarkOption) => {
    const optionIndex = indexByValue.get(option.value) ?? -1;
    const isSelected =
      option.value === NO_BENCHMARK
        ? value === undefined
        : value === option.value;

    return (
      <BenchmarkOptionItem
        key={option.key}
        option={option}
        optionId={benchmarkOptionIdOf(listId, option.value)}
        isSelected={isSelected}
        isActive={optionIndex === clampedActiveIndex}
        onActivate={() => setActiveIndex(optionIndex)}
        onSelect={() => onSelect(option.value)}
      />
    );
  };

  return (
    <>
      <div className="flex items-center gap-2 border-b px-3">
        <Search
          aria-hidden="true"
          className="size-4 shrink-0 text-muted-foreground"
        />

        <input
          ref={inputRef}
          type="text"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded
          aria-controls={listId}
          aria-activedescendant={
            activeOption
              ? benchmarkOptionIdOf(listId, activeOption.value)
              : undefined
          }
          aria-label={t('benchmarkSearchLabel')}
          autoComplete="off"
          spellCheck={false}
          maxLength={INSTRUMENT_LIMITS.FixedIncomeSymbolMaxLength}
          placeholder={t('benchmarkSearch')}
          value={queryInput}
          className="h-(--control-height) w-full min-w-0 bg-transparent text-base outline-hidden placeholder:text-muted-foreground sm:text-sm"
          onChange={({ target }) => {
            setQueryInput(target.value);
            setActiveIndex(0);
            document.getElementById(listId)?.scrollTo?.({ top: 0 });
          }}
          onKeyDown={(event) =>
            handleBenchmarkInputKeyDown({
              event,
              options: sections.flatOptions,
              activeIndex: clampedActiveIndex,
              onMove: moveTo,
              onSelect: (option) => onSelect(option.value),
              onClose
            })
          }
        />
      </div>

      <div
        id={listId}
        role="listbox"
        aria-label={t('compareWith')}
        className={cn(
          'popover-list max-h-[max(6rem,min(18rem,calc(var(--radix-popover-content-available-height)-3rem)))] space-y-1 overflow-y-auto text-sm',
          sections.flatOptions.length > 0 && 'p-1'
        )}
      >
        {sections.noneOption && renderOption(sections.noneOption)}

        {sections.groups.map((group) => {
          const groupId = `${listId}-group-${group.id}`;

          return (
            <div
              key={group.id}
              role="group"
              aria-labelledby={groupId}
              className="space-y-0.5 pt-1"
            >
              <div
                id={groupId}
                role="presentation"
                className="px-2 py-1 text-xs font-medium text-muted-foreground"
              >
                {group.label}
              </div>

              {group.options.map(renderOption)}
            </div>
          );
        })}

        {sections.customOption && renderOption(sections.customOption)}
      </div>

      {isSearching && (
        <p
          role="status"
          className="px-2 py-3 text-center text-xs text-muted-foreground"
        >
          {t('benchmarkSearching')}
        </p>
      )}

      {!isSearching &&
        trimmedQuery !== '' &&
        sections.flatOptions.length === 0 && (
          <p className="px-2 py-3 text-center text-xs text-muted-foreground">
            {t('benchmarkNoMatches', { query: trimmedQuery })}
          </p>
        )}
    </>
  );
};
