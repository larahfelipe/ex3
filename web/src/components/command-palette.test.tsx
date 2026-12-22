import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';

import type { GetExpensesResponseData } from '@/app/api/v1/finances';
import type { GetPortfolioPositionsResponseData } from '@/app/api/v1/portfolio';
import type {
  GetPortfoliosResponseData,
  Portfolio
} from '@/app/api/v1/portfolios';
import { LISTED_PORTFOLIOS_PAGE } from '@/hooks/use-portfolio';
import type { Locale } from '@/i18n/config';
import { calendarDayOf, currentInstant } from '@/lib/dates';
import { FIRST_PAGE } from '@/lib/pagination';
import { queryKeys } from '@/lib/react-query';
import { expenseOf } from '@/test/fixtures/finance-notifications';
import { DEFAULT_PORTFOLIO_SETTINGS } from '@/test/fixtures/portfolios';
import { renderWithIntl, textOf } from '@/test/intl';
import { withQueryData } from '@/test/queries';
import { withRouter } from '@/test/router';

import {
  CommandPaletteBody,
  createPaletteFocusController,
  filterCommandItems,
  handleCommandPaletteKeyDown,
  openCommandPalette,
  registerCommandPaletteListeners,
  type CommandItem
} from './command-palette';

const PORTFOLIO: Portfolio = {
  id: 'portfolio-1',
  name: 'Carteira principal',
  baseCurrency: 'BRL',
  ...DEFAULT_PORTFOLIO_SETTINGS,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z'
};

const PORTFOLIOS_PAGE: GetPortfoliosResponseData = {
  portfolios: [PORTFOLIO],
  pagination: { page: 1, limit: 100, total: 1, totalPages: 1 }
};

const POSITIONS_PAGE: GetPortfolioPositionsResponseData = {
  page: FIRST_PAGE,
  pageSize: 20,
  total: 1,
  totalPages: 1,
  statusCounts: { open: 1, closed: 0 },
  items: [
    {
      symbol: 'PETR4',
      name: 'Petrobras PN',
      quantity: '100',
      baseCurrency: 'BRL'
    }
  ]
};

const EXPENSES_PAGE: GetExpensesResponseData = {
  page: FIRST_PAGE,
  pageSize: 12,
  total: 1,
  totalPages: 1,
  items: [
    expenseOf({
      id: 'bill-december',
      description: 'Conta de luz',
      category: 'UTILITIES',
      dueDate: '2026-12-07'
    })
  ]
};

const noop = () => undefined;

const renderPaletteBody = ({
  locale = 'pt-BR',
  initialQuery = '',
  initialActiveIndex = 0
}: {
  locale?: Locale;
  initialQuery?: string;
  initialActiveIndex?: number;
} = {}) => {
  const today = calendarDayOf(currentInstant());

  return renderWithIntl(
    withRouter(
      withQueryData(
        [
          [queryKeys.portfolioPage(LISTED_PORTFOLIOS_PAGE), PORTFOLIOS_PAGE],
          [
            queryKeys.positions(PORTFOLIO.id, {
              page: FIRST_PAGE,
              pageSize: 20,
              status: 'open'
            }),
            POSITIONS_PAGE
          ],
          [
            queryKeys.expenses(
              { page: FIRST_PAGE, pageSize: 12, status: 'OPEN' },
              today
            ),
            EXPENSES_PAGE
          ]
        ],
        <CommandPaletteBody
          onClose={noop}
          initialQuery={initialQuery}
          initialActiveIndex={initialActiveIndex}
        />
      )
    ),
    locale
  );
};

const listboxSliceOf = (markup: string) => {
  const match = /<div[^>]*role="listbox"[^>]*>([\s\S]*)$/.exec(markup);

  assert.ok(match, 'expected listbox element');

  return match[0];
};

describe('CommandPaletteBody ARIA structure and formatting', () => {
  it('renders a valid WAI-ARIA listbox with labelled groups, option divs, and no ul/li or nested buttons', () => {
    const markup = renderPaletteBody();
    const listbox = listboxSliceOf(markup);

    const comboboxControls = /role="combobox"[^>]*aria-controls="([^"]+)"/.exec(
      markup
    )?.[1];
    const activeDescendant =
      /role="combobox"[^>]*aria-activedescendant="([^"]+)"/.exec(markup)?.[1];
    const listboxId = /<div id="([^"]+)" role="listbox"/.exec(markup)?.[1];

    assert.ok(comboboxControls);
    assert.equal(listboxId, comboboxControls);
    assert.ok(activeDescendant);

    const groupLabelIds = [
      ...listbox.matchAll(/<div role="group" aria-labelledby="([^"]+)"/g)
    ].map(([, id]) => id);

    assert.equal(groupLabelIds.length, 4);

    for (const labelId of groupLabelIds) {
      assert.match(
        listbox,
        new RegExp(
          `<div id="${labelId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}" role="presentation"`
        )
      );
    }

    const selectedOptions = [
      ...listbox.matchAll(
        /<div id="([^"]+)" role="option" aria-selected="true"/g
      )
    ].map(([, id]) => id);

    assert.deepEqual(selectedOptions, [activeDescendant]);

    assert.doesNotMatch(listbox, /<ul\b/);
    assert.doesNotMatch(listbox, /<li\b/);
    assert.doesNotMatch(listbox, /<button\b/);
  });

  it('expands the search input across the header so the placeholder is not clipped by intrinsic input width', () => {
    const markup = renderPaletteBody();
    const headerInput =
      /<div class="min-w-0 flex-1"><div class="relative flex w-full min-w-0 items-center">(<input[^>]+>)/.exec(
        markup
      )?.[1];

    assert.ok(headerInput, 'expected full-width flex container around input');
    assert.match(headerInput, /role="combobox"/);
    assert.match(
      headerInput,
      /class="[^"]*\bw-full\b[^"]*\bmin-w-0\b[^"]*\btext-ellipsis\b[^"]*"/
    );
  });

  it('renders localized bill due dates while keeping raw ISO dates searchable', () => {
    const ptMarkup = renderPaletteBody({
      locale: 'pt-BR',
      initialQuery: '2026-12-07'
    });
    const ptText = textOf(ptMarkup);

    assert.match(ptText, /Conta de luz/);
    assert.match(ptText, /07\/12\/2026/);
    assert.doesNotMatch(ptText, /2026-12-07/);

    const enMarkup = renderPaletteBody({
      locale: 'en-US',
      initialQuery: 'Conta de luz'
    });
    const enText = textOf(enMarkup);

    assert.match(enText, /12\/07\/2026/);
    assert.doesNotMatch(enText, /2026-12-07/);
  });

  it('updates aria-activedescendant and aria-selected when active index advances', () => {
    const firstMarkup = renderPaletteBody({
      initialQuery: 'Usar tema',
      initialActiveIndex: 0
    });
    const secondMarkup = renderPaletteBody({
      initialQuery: 'Usar tema',
      initialActiveIndex: 1
    });

    const firstActive = /aria-activedescendant="([^"]+)"/.exec(
      firstMarkup
    )?.[1];
    const secondActive = /aria-activedescendant="([^"]+)"/.exec(
      secondMarkup
    )?.[1];

    assert.ok(firstActive?.endsWith('-option-action:theme:dark'));
    assert.ok(secondActive !== undefined);
    assert.ok(secondActive.endsWith('-option-action:theme:light'));
    assert.match(
      secondMarkup,
      new RegExp(
        `id="${secondActive.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}" role="option" aria-selected="true"`
      )
    );
    assert.match(
      secondMarkup,
      /option-action:theme:dark" role="option" aria-selected="false"/
    );
  });
});

describe('CommandPalette search and keyboard interaction', () => {
  it('filters items and handles ArrowDown, ArrowUp, and Enter selection', () => {
    const selected: Array<string> = [];
    const items: Array<CommandItem> = [
      {
        id: 'nav:overview',
        group: 'navigation',
        label: 'Visão geral',
        icon: null,
        onSelect: () => selected.push('nav:overview')
      },
      {
        id: 'bill:1',
        group: 'bills',
        label: 'Conta de água',
        detail: '07/12/2026',
        keywords: 'UTILITIES 2026-12-07',
        icon: null,
        onSelect: () => selected.push('bill:1')
      },
      {
        id: 'action:theme:light',
        group: 'actions',
        label: 'Usar tema Claro',
        icon: null,
        onSelect: () => selected.push('action:theme:light')
      }
    ];

    assert.deepEqual(
      filterCommandItems(items, 'agua').map(({ id }) => id),
      ['bill:1']
    );
    assert.deepEqual(
      filterCommandItems(items, '2026-12-07').map(({ id }) => id),
      ['bill:1']
    );
    assert.deepEqual(
      filterCommandItems(items, 'claro tema').map(({ id }) => id),
      ['action:theme:light']
    );

    let activeIndex = 0;
    const press = (key: string) => {
      let prevented = false;

      handleCommandPaletteKeyDown({
        event: {
          key,
          preventDefault: () => {
            prevented = true;
          }
        },
        items,
        activeIndex,
        onMove: (next) => {
          activeIndex = next;
        }
      });

      return prevented;
    };

    assert.equal(press('ArrowDown'), true);
    assert.equal(activeIndex, 1);

    assert.equal(press('PageDown'), true);
    assert.equal(activeIndex, 2);

    assert.equal(press('PageUp'), true);
    assert.equal(activeIndex, 0);

    assert.equal(press('ArrowDown'), true);
    assert.equal(activeIndex, 1);

    assert.equal(press('Enter'), true);
    assert.deepEqual(selected, ['bill:1']);
  });
});

class FakeFocusableElement {
  isConnected = true;
  private onFocus: (element: FakeFocusableElement) => void;

  constructor(onFocus: (element: FakeFocusableElement) => void) {
    this.onFocus = onFocus;
  }

  focus() {
    this.onFocus(this);
  }
}

describe('CommandPalette focus return', () => {
  const originalWindow = globalThis.window;
  const originalDocument = globalThis.document;
  const originalHTMLElement = globalThis.HTMLElement;
  let fakeWindow: EventTarget;
  let fakeDocument: { activeElement: FakeFocusableElement | null };

  beforeEach(() => {
    fakeWindow = new EventTarget();
    fakeDocument = { activeElement: null };

    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      writable: true,
      value: fakeWindow
    });
    Object.defineProperty(globalThis, 'document', {
      configurable: true,
      writable: true,
      value: fakeDocument
    });
    Object.defineProperty(globalThis, 'HTMLElement', {
      configurable: true,
      writable: true,
      value: FakeFocusableElement
    });
  });

  afterEach(() => {
    if (originalWindow === undefined) {
      Reflect.deleteProperty(globalThis, 'window');
    } else {
      Object.defineProperty(globalThis, 'window', {
        configurable: true,
        writable: true,
        value: originalWindow
      });
    }

    if (originalDocument === undefined) {
      Reflect.deleteProperty(globalThis, 'document');
    } else {
      Object.defineProperty(globalThis, 'document', {
        configurable: true,
        writable: true,
        value: originalDocument
      });
    }

    if (originalHTMLElement === undefined) {
      Reflect.deleteProperty(globalThis, 'HTMLElement');
    } else {
      Object.defineProperty(globalThis, 'HTMLElement', {
        configurable: true,
        writable: true,
        value: originalHTMLElement
      });
    }
  });

  const makeElement = () =>
    new FakeFocusableElement((el) => {
      fakeDocument.activeElement = el;
    });

  it('restores focus to the exact opener button after opening via openCommandPalette and pressing Escape', () => {
    const openerButton = makeElement();
    const paletteInput = makeElement();
    const controller = createPaletteFocusController();
    let isOpen = false;

    const cleanup = registerCommandPaletteListeners({
      isOpen,
      onOpen: () => {
        controller.captureOpener();
        isOpen = true;
      },
      onClose: () => {
        isOpen = false;
      }
    });

    try {
      openerButton.focus();
      assert.equal(document.activeElement, openerButton);

      openCommandPalette();
      assert.equal(isOpen, true);

      const openEvent = new Event('open', { cancelable: true });
      controller.handleOpenAutoFocus(openEvent, paletteInput);
      assert.equal(openEvent.defaultPrevented, true);
      assert.equal(document.activeElement, paletteInput);

      isOpen = false;
      const closeEvent = new Event('escape', { cancelable: true });
      controller.handleCloseAutoFocus(closeEvent);
      assert.equal(closeEvent.defaultPrevented, true);
      assert.equal(document.activeElement, openerButton);
    } finally {
      cleanup();
    }
  });

  it('restores focus to the exact originating element after opening via Ctrl+K and pressing Escape', () => {
    const openerButton = makeElement();
    const paletteInput = makeElement();
    const controller = createPaletteFocusController();
    let isOpen = false;

    const cleanup = registerCommandPaletteListeners({
      isOpen,
      onOpen: () => {
        controller.captureOpener();
        isOpen = true;
      },
      onClose: () => {
        isOpen = false;
      }
    });

    try {
      openerButton.focus();
      assert.equal(document.activeElement, openerButton);

      const keyEvent = new Event('keydown', { cancelable: true });
      Object.defineProperties(keyEvent, {
        ctrlKey: { value: true },
        metaKey: { value: false },
        key: { value: 'k' }
      });
      fakeWindow.dispatchEvent(keyEvent);

      assert.equal(keyEvent.defaultPrevented, true);
      assert.equal(isOpen, true);

      controller.handleOpenAutoFocus(
        new Event('open', { cancelable: true }),
        paletteInput
      );
      assert.equal(document.activeElement, paletteInput);

      isOpen = false;
      controller.handleCloseAutoFocus(
        new Event('escape', { cancelable: true })
      );
      assert.equal(document.activeElement, openerButton);
    } finally {
      cleanup();
    }
  });

  it('does not pull focus back to the opener when closing for navigation', () => {
    const openerButton = makeElement();
    const paletteInput = makeElement();
    const controller = createPaletteFocusController();

    openerButton.focus();
    controller.captureOpener();
    controller.handleOpenAutoFocus(
      new Event('open', { cancelable: true }),
      paletteInput
    );
    assert.equal(document.activeElement, paletteInput);

    controller.markNavigating();
    controller.handleCloseAutoFocus(new Event('close', { cancelable: true }));

    assert.notEqual(document.activeElement, openerButton);
  });
});
