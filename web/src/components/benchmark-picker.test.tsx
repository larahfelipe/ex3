import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { SearchInstrumentsResponseData } from '@/app/api/v1/instruments';
import { INSTRUMENT_LIMITS } from '@/common/constants';
import { translatorOf } from '@/i18n/translator';
import { queryKeys } from '@/lib/react-query';
import { renderWithIntl, textOf } from '@/test/intl';
import { withQueryData } from '@/test/queries';

import {
  benchmarkLabelOf,
  BenchmarkPicker,
  BenchmarkPickerPanel,
  benchmarkSymbolOf,
  chosenBenchmarkOf,
  knownBenchmarkKeyOf,
  NO_BENCHMARK
} from './benchmark-picker';
import {
  benchmarkOptionIdOf,
  buildBenchmarkOptions,
  handleBenchmarkInputKeyDown
} from './benchmark-picker-options';

const t = translatorOf('pt-BR', 'investments.performance');
const noop = () => undefined;

const CATALOG_RESULT: SearchInstrumentsResponseData = {
  instruments: [
    {
      id: 'inst-petr4',
      symbol: 'PETR4',
      name: 'Petrobras PN',
      type: 'STOCK',
      market: 'B3',
      currency: 'BRL',
      sector: 'Energy',
      country: 'BR',
      scope: 'CATALOG',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z'
    }
  ],
  listings: [],
  marketSearch: 'SKIPPED'
};

const EMPTY_SEARCH_RESULT: SearchInstrumentsResponseData = {
  instruments: [],
  listings: [],
  marketSearch: 'SKIPPED'
};

const listboxSliceOf = (markup: string) => {
  const start = markup.indexOf('role="listbox"');

  assert.ok(start !== -1, 'expected listbox element');

  const openTagStart = markup.lastIndexOf('<div', start);
  const trailingParagraph = /<p[\s>]/.exec(markup.slice(start));

  return trailingParagraph === null
    ? markup.slice(openTagStart)
    : markup.slice(openTagStart, start + trailingParagraph.index);
};

describe('benchmark picker helpers', () => {
  it('preserves explicit series: prefix for economic benchmarks and uppercases tickers', () => {
    assert.equal(benchmarkSymbolOf('series:cdi'), 'series:CDI');
    assert.equal(benchmarkSymbolOf('SERIES:IPCA'), 'series:IPCA');
    assert.equal(benchmarkSymbolOf('series:selic'), 'series:SELIC');
    assert.equal(benchmarkSymbolOf('petr4'), 'PETR4');
    assert.equal(benchmarkSymbolOf('^bvsp'), '^BVSP');
    assert.equal(benchmarkSymbolOf('none'), undefined);
    assert.equal(benchmarkSymbolOf('  '), undefined);
  });

  it('compares with the benchmark the address names, and with the portfolio default only when it names none', () => {
    assert.equal(chosenBenchmarkOf(null, 'series:CDI'), 'series:CDI');
    assert.equal(chosenBenchmarkOf(null, null), undefined);
    assert.equal(chosenBenchmarkOf('bova11', 'series:CDI'), 'BOVA11');
    assert.equal(chosenBenchmarkOf(NO_BENCHMARK, 'series:CDI'), undefined);
    assert.equal(chosenBenchmarkOf('series:ipca', null), 'series:IPCA');
  });

  it('resolves known labels for both series: and bare economic keys as well as custom tickers', () => {
    assert.equal(knownBenchmarkKeyOf('series:CDI'), 'CDI');
    assert.equal(knownBenchmarkKeyOf('CDI'), 'CDI');
    assert.equal(knownBenchmarkKeyOf('^BVSP'), '^BVSP');
    assert.equal(knownBenchmarkKeyOf('PETR4'), undefined);

    assert.equal(benchmarkLabelOf('series:CDI', t), 'CDI (BCB)');
    assert.equal(benchmarkLabelOf('VOO', t), 'S&P 500 (VOO)');
    assert.equal(
      benchmarkLabelOf('PETR4', t, 'Petrobras'),
      'PETR4\u00a0· Petrobras'
    );
    assert.equal(benchmarkLabelOf(undefined, t), 'Sem comparação');
  });

  it('enforces INSTRUMENT_LIMITS.FixedIncomeSymbolMaxLength for direct custom tickers', () => {
    const validTicker = 'A'.repeat(
      INSTRUMENT_LIMITS.FixedIncomeSymbolMaxLength
    );
    const tooLongTicker = 'A'.repeat(
      INSTRUMENT_LIMITS.FixedIncomeSymbolMaxLength + 1
    );

    const validSections = buildBenchmarkOptions({
      trimmedQuery: validTicker,
      debouncedQuery: validTicker,
      searchResults: EMPTY_SEARCH_RESULT,
      isSearching: false,
      t
    });
    const invalidSections = buildBenchmarkOptions({
      trimmedQuery: tooLongTicker,
      debouncedQuery: tooLongTicker,
      searchResults: EMPTY_SEARCH_RESULT,
      isSearching: false,
      t
    });

    assert.equal(validSections.customOption?.value, validTicker);
    assert.equal(invalidSections.customOption, null);
  });

  it('handles keyboard navigation across ArrowDown, ArrowUp, Home, End, PageUp, PageDown, Enter, and Tab', () => {
    const sections = buildBenchmarkOptions({
      trimmedQuery: '',
      debouncedQuery: null,
      searchResults: undefined,
      isSearching: false,
      t
    });
    let activeIndex = 0;
    const selected: Array<string> = [];
    let closed = false;

    const press = (key: string) => {
      let prevented = false;

      handleBenchmarkInputKeyDown({
        event: {
          key,
          preventDefault: () => {
            prevented = true;
          }
        },
        options: sections.flatOptions,
        activeIndex,
        onMove: (next) => {
          activeIndex = next;
        },
        onSelect: (option) => {
          selected.push(option.value);
        },
        onClose: () => {
          closed = true;
        }
      });

      return prevented;
    };

    assert.equal(press('ArrowDown'), true);
    assert.equal(activeIndex, 1);

    assert.equal(press('End'), true);
    assert.equal(activeIndex, sections.flatOptions.length - 1);

    assert.equal(press('Home'), true);
    assert.equal(activeIndex, 0);

    assert.equal(press('PageDown'), true);
    assert.equal(activeIndex, sections.flatOptions.length - 1);

    assert.equal(press('PageUp'), true);
    assert.equal(activeIndex, 0);

    assert.equal(press('ArrowDown'), true);
    assert.equal(press('ArrowDown'), true);
    assert.equal(press('ArrowUp'), true);
    assert.equal(activeIndex, 1);

    assert.equal(press('Enter'), true);
    assert.deepEqual(selected, ['series:CDI']);

    assert.equal(press('Tab'), true);
    assert.equal(closed, true);
  });
});

describe('BenchmarkPicker WAI-ARIA 1.2 markup', () => {
  it('renders a combobox trigger with aria-haspopup="listbox" and a clear button when a value is selected', () => {
    const markup = renderWithIntl(
      withQueryData(
        [],
        <BenchmarkPicker
          id="benchmark-select"
          aria-describedby="benchmark-hint"
          value="series:CDI"
          onChange={noop}
        />
      )
    );

    assert.match(
      markup,
      /<button[^>]*id="benchmark-select"[^>]*role="combobox"[^>]*aria-haspopup="listbox"[^>]*aria-expanded="false"/
    );
    assert.match(
      markup,
      /<button[^>]*role="combobox"[^>]*aria-describedby="benchmark-hint"/
    );
    assert.match(markup, /CDI \(BCB\)/);
    assert.match(markup, /aria-label="Remover comparação"/);
  });

  it('renders a combobox input, named listbox, labelled groups, option divs with aria-selected, and no buttons inside the listbox', () => {
    const listId = 'bench-list';
    const markup = renderWithIntl(
      withQueryData(
        [],
        <BenchmarkPickerPanel
          listId={listId}
          value="series:CDI"
          onSelect={noop}
          onClose={noop}
        />
      )
    );
    const listbox = listboxSliceOf(markup);
    const expectedActiveId = benchmarkOptionIdOf(listId, 'series:CDI');

    assert.match(
      markup,
      new RegExp(
        `<input[^>]*type="text"[^>]*role="combobox"[^>]*aria-autocomplete="list"[^>]*aria-expanded="true"[^>]*aria-controls="${listId}"[^>]*aria-activedescendant="${expectedActiveId}"[^>]*aria-label="Buscar benchmark no catálogo"`
      )
    );
    assert.match(
      markup,
      new RegExp(`<div id="${listId}" role="listbox" aria-label="Comparar com"`)
    );

    const groupLabelIds = [
      ...listbox.matchAll(/<div role="group" aria-labelledby="([^"]+)"/g)
    ].map(([, id]) => id);

    assert.equal(groupLabelIds.length, 2);

    for (const labelId of groupLabelIds) {
      assert.match(
        listbox,
        new RegExp(`<div id="${labelId}" role="presentation"`)
      );
    }

    const selectedOptions = [
      ...listbox.matchAll(
        /<div id="([^"]+)" role="option" aria-selected="true"/g
      )
    ].map(([, id]) => id);

    assert.deepEqual(selectedOptions, [expectedActiveId]);

    assert.match(
      listbox,
      new RegExp(
        `<div id="${benchmarkOptionIdOf(listId, NO_BENCHMARK)}" role="option" aria-selected="false"`
      )
    );
    assert.doesNotMatch(listbox, /<button\b/);
    assert.doesNotMatch(listbox, /<p\b/);
  });

  it('renders catalog results inside a labelled group and no-match feedback outside the listbox', () => {
    const catalogMarkup = renderWithIntl(
      withQueryData(
        [[queryKeys.instrumentSearch('PETR4'), CATALOG_RESULT]],
        <BenchmarkPickerPanel
          listId="catalog-list"
          value="PETR4"
          initialQuery="PETR4"
          onSelect={noop}
          onClose={noop}
        />
      )
    );
    const catalogListbox = listboxSliceOf(catalogMarkup);

    assert.match(
      catalogListbox,
      /<div role="group" aria-labelledby="catalog-list-group-catalog"/
    );
    assert.match(
      catalogListbox,
      /<div id="catalog-list-group-catalog" role="presentation"[^>]*>Ativos no catálogo<\/div>/
    );
    assert.match(
      catalogListbox,
      /<div id="catalog-list-option-PETR4" role="option" aria-selected="true"/
    );
    assert.doesNotMatch(catalogListbox, /<button\b/);

    const emptyMarkup = renderWithIntl(
      withQueryData(
        [[queryKeys.instrumentSearch('???'), EMPTY_SEARCH_RESULT]],
        <BenchmarkPickerPanel
          listId="empty-list"
          value={undefined}
          initialQuery="???"
          onSelect={noop}
          onClose={noop}
        />
      )
    );

    assert.match(
      emptyMarkup,
      /<div id="empty-list" role="listbox" aria-label="Comparar com"[^>]*><\/div><p[^>]*>Nenhum ativo encontrado para “\?\?\?”<\/p>/
    );
    assert.match(textOf(emptyMarkup), /Nenhum ativo encontrado para “\?\?\?”/);
  });
});
