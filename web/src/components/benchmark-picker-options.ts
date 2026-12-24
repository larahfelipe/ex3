import type { SearchInstrumentsResponseData } from '@/app/api/v1/instruments';
import { INSTRUMENT_LIMITS, LIST_SEPARATOR } from '@/common/constants';
import type { Translator } from '@/i18n/translator';
import type { Maybe } from '@/types';

export const NO_BENCHMARK = 'none';
export const ECONOMIC_SERIES_PREFIX = 'series:';

export const ECONOMIC_BENCHMARK_SHORTCUTS = [
  'series:CDI',
  'series:IPCA',
  'series:SELIC'
] as const;

export const MARKET_BENCHMARK_SHORTCUTS = [
  '^BVSP',
  '^GSPC',
  'BOVA11',
  'IVVB11',
  'VOO'
] as const;

export type KnownBenchmarkKey =
  'CDI' | 'IPCA' | 'SELIC' | 'BOVA11' | 'VOO' | '^BVSP' | '^GSPC' | 'IVVB11';

const KNOWN_BENCHMARK_KEYS: ReadonlySet<string> = new Set<KnownBenchmarkKey>([
  'CDI',
  'IPCA',
  'SELIC',
  'BOVA11',
  'VOO',
  '^BVSP',
  '^GSPC',
  'IVVB11'
]);

const CUSTOM_TICKER_PATTERN = new RegExp(
  `^[\\^A-Z0-9.-]{1,${INSTRUMENT_LIMITS.FixedIncomeSymbolMaxLength}}$`
);

export type BenchmarkOption = {
  key: string;
  value: string;
  label: string;
  description?: string;
  emphasized?: boolean;
};

export type BenchmarkOptionGroup = {
  id: 'economic' | 'market' | 'catalog';
  label: string;
  options: Array<BenchmarkOption>;
};

export type BenchmarkOptionSections = {
  noneOption: BenchmarkOption | null;
  groups: Array<BenchmarkOptionGroup>;
  customOption: BenchmarkOption | null;
  flatOptions: Array<BenchmarkOption>;
};

export const benchmarkOptionIdOf = (listId: string, optionValue: string) =>
  `${listId}-option-${optionValue}`;

export const knownBenchmarkKeyOf = (
  symbol: Maybe<string>
): KnownBenchmarkKey | undefined => {
  if (!symbol) return undefined;

  const trimmed = symbol.trim();
  const key = trimmed.toLowerCase().startsWith(ECONOMIC_SERIES_PREFIX)
    ? trimmed.slice(ECONOMIC_SERIES_PREFIX.length).toUpperCase()
    : trimmed.toUpperCase();

  return KNOWN_BENCHMARK_KEYS.has(key) ? (key as KnownBenchmarkKey) : undefined;
};

export const benchmarkSymbolOf = (symbol: Maybe<string>) => {
  const trimmed = symbol?.trim();

  if (!trimmed || trimmed.toUpperCase() === NO_BENCHMARK.toUpperCase())
    return undefined;

  if (trimmed.toLowerCase().startsWith(ECONOMIC_SERIES_PREFIX)) {
    const rest = trimmed.slice(ECONOMIC_SERIES_PREFIX.length).toUpperCase();

    return rest === '' ? undefined : `${ECONOMIC_SERIES_PREFIX}${rest}`;
  }

  return trimmed.toUpperCase();
};

export const chosenBenchmarkOf = (
  param: Maybe<string>,
  portfolioBenchmark: Maybe<string>
) => benchmarkSymbolOf(param ?? portfolioBenchmark);

export const benchmarkLabelOf = (
  value: Maybe<string>,
  t: Translator<'investments.performance'>,
  resolvedName?: string
) => {
  if (!value) return t('benchmarks.none');

  const knownKey = knownBenchmarkKeyOf(value);

  if (knownKey !== undefined) return t(`benchmarks.${knownKey}`);

  return resolvedName ? `${value}${LIST_SEPARATOR}${resolvedName}` : value;
};

export const initialActiveIndexOf = (value: string | undefined) => {
  const defaultValues: ReadonlyArray<string> = [
    NO_BENCHMARK,
    ...ECONOMIC_BENCHMARK_SHORTCUTS,
    ...MARKET_BENCHMARK_SHORTCUTS
  ];
  const index = defaultValues.indexOf(value ?? NO_BENCHMARK);

  return index >= 0 ? index : 0;
};

export const buildBenchmarkOptions = ({
  trimmedQuery,
  debouncedQuery,
  searchResults,
  isSearching,
  t
}: {
  trimmedQuery: string;
  debouncedQuery: string | null;
  searchResults: SearchInstrumentsResponseData | undefined;
  isSearching: boolean;
  t: Translator<'investments.performance'>;
}): BenchmarkOptionSections => {
  const normalizedFilter = trimmedQuery.toLowerCase();

  const matchesShortcut = (shortcut: string) => {
    if (normalizedFilter === '') return true;

    const label = benchmarkLabelOf(shortcut, t).toLowerCase();

    return (
      shortcut.toLowerCase().includes(normalizedFilter) ||
      label.includes(normalizedFilter)
    );
  };

  const noneOption: BenchmarkOption | null =
    trimmedQuery === ''
      ? {
          key: NO_BENCHMARK,
          value: NO_BENCHMARK,
          label: t('benchmarks.none')
        }
      : null;

  const economicShortcuts =
    ECONOMIC_BENCHMARK_SHORTCUTS.filter(matchesShortcut);
  const marketShortcuts = MARKET_BENCHMARK_SHORTCUTS.filter(matchesShortcut);

  const seenSymbols = new Set<string>([...MARKET_BENCHMARK_SHORTCUTS]);
  const catalogInstruments =
    debouncedQuery !== null && searchResults
      ? searchResults.instruments.filter((instrument) => {
          const upper = instrument.symbol.toUpperCase();

          if (seenSymbols.has(upper)) return false;
          seenSymbols.add(upper);

          return true;
        })
      : [];

  const groups: Array<BenchmarkOptionGroup> = [];

  if (economicShortcuts.length > 0)
    groups.push({
      id: 'economic',
      label: t('benchmarkEconomicGroup'),
      options: economicShortcuts.map((shortcut) => ({
        key: shortcut,
        value: shortcut,
        label: benchmarkLabelOf(shortcut, t)
      }))
    });

  if (marketShortcuts.length > 0)
    groups.push({
      id: 'market',
      label: t('benchmarkMarketGroup'),
      options: marketShortcuts.map((shortcut) => ({
        key: shortcut,
        value: shortcut,
        label: benchmarkLabelOf(shortcut, t)
      }))
    });

  if (catalogInstruments.length > 0)
    groups.push({
      id: 'catalog',
      label: t('benchmarkCatalogGroup'),
      options: catalogInstruments.map((instrument) => ({
        key: instrument.id,
        value: instrument.symbol,
        label: instrument.symbol,
        description: instrument.name
      }))
    });

  const upperQuery = trimmedQuery.toUpperCase();
  const canUseDirectTicker =
    !isSearching &&
    upperQuery !== '' &&
    CUSTOM_TICKER_PATTERN.test(upperQuery) &&
    !seenSymbols.has(upperQuery);

  const customOption: BenchmarkOption | null = canUseDirectTicker
    ? {
        key: `custom:${upperQuery}`,
        value: upperQuery,
        label: t('benchmarkUseCustom', { symbol: upperQuery }),
        emphasized: true
      }
    : null;

  const flatOptions = [
    ...(noneOption ? [noneOption] : []),
    ...groups.flatMap((group) => group.options),
    ...(customOption ? [customOption] : [])
  ];

  return { noneOption, groups, customOption, flatOptions };
};

export const handleBenchmarkInputKeyDown = ({
  event,
  options,
  activeIndex,
  onMove,
  onSelect,
  onClose
}: {
  event: Pick<KeyboardEvent, 'key' | 'preventDefault'>;
  options: ReadonlyArray<BenchmarkOption>;
  activeIndex: number;
  onMove: (nextIndex: number) => void;
  onSelect: (option: BenchmarkOption) => void;
  onClose: VoidFunction;
}) => {
  const lastIndex = options.length - 1;

  switch (event.key) {
    case 'ArrowDown':
      event.preventDefault();
      if (lastIndex >= 0) onMove(Math.min(activeIndex + 1, lastIndex));
      break;
    case 'ArrowUp':
      event.preventDefault();
      if (lastIndex >= 0) onMove(Math.max(activeIndex - 1, 0));
      break;
    case 'Home':
    case 'PageUp':
      event.preventDefault();
      if (lastIndex >= 0) onMove(0);
      break;
    case 'End':
    case 'PageDown':
      event.preventDefault();
      if (lastIndex >= 0) onMove(lastIndex);
      break;
    case 'Enter':
      event.preventDefault();
      if (activeIndex >= 0 && options[activeIndex])
        onSelect(options[activeIndex]);
      break;
    case 'Tab':
      event.preventDefault();
      onClose();
      break;
  }
};
