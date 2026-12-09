'use client';

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FC,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  type RefObject
} from 'react';

import {
  CalendarDays,
  ChartBar,
  ChartCandlestick,
  CircleUserRound,
  CreditCard,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Layers,
  LayoutDashboard,
  Monitor,
  Moon,
  PieChart,
  ReceiptText,
  Repeat,
  Scale,
  Search,
  Split,
  Sun,
  TrendingUp,
  Wallet
} from 'lucide-react';
import { useTranslations } from 'use-intl';

import {
  APP_ROUTES,
  assetDetailRoute,
  billDetailRoute
} from '@/common/constants';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  Input
} from '@/components/ui';
import { useExpenses } from '@/hooks/use-finances';
import { useActivePortfolio, usePositions } from '@/hooks/use-portfolio';
import { useSaveTheme } from '@/hooks/use-user';
import { useFormat } from '@/i18n/format';
import { FIRST_PAGE } from '@/lib/pagination';
import { THEMES, type ThemePreference } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { useNavigation } from '@/providers/navigation-provider';
import { usePrivacy } from '@/providers/privacy-provider';
import { useTheme } from '@/providers/theme-provider';

const OPEN_EVENT = 'ex3:open-command-palette';

export const openCommandPalette = () => {
  window.dispatchEvent(new Event(OPEN_EVENT));
};

export type CommandGroup = 'navigation' | 'positions' | 'bills' | 'actions';

export type CommandItem = {
  id: string;
  group: CommandGroup;
  label: string;
  detail?: string;
  keywords?: string;
  icon: ReactNode;
  onSelect: VoidFunction;
};

export type PaletteFocusController = {
  captureOpener: VoidFunction;
  markNavigating: VoidFunction;
  handleOpenAutoFocus: (
    event: Pick<Event, 'preventDefault'>,
    input: Pick<HTMLElement, 'focus'> | null
  ) => void;
  handleCloseAutoFocus: (event: Pick<Event, 'preventDefault'>) => void;
};

const COMMAND_GROUP_ORDER: ReadonlyArray<CommandGroup> = [
  'navigation',
  'positions',
  'bills',
  'actions'
];

const normalizeQuery = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

export const optionIdOf = (listboxId: string, itemId: string) =>
  `${listboxId}-option-${itemId}`;

export const filterCommandItems = (
  items: ReadonlyArray<CommandItem>,
  query: string
): Array<CommandItem> => {
  const normalized = normalizeQuery(query);

  if (!normalized) return [...items];

  return items.filter((item) => {
    const haystack = normalizeQuery(
      `${item.label} ${item.detail ?? ''} ${item.keywords ?? ''}`
    );

    return haystack.includes(normalized);
  });
};

export const groupCommandItems = (items: ReadonlyArray<CommandItem>) => {
  let offset = 0;

  return COMMAND_GROUP_ORDER.flatMap((group) => {
    const groupItems = items.filter((item) => item.group === group);

    if (groupItems.length === 0) return [];

    const startIndex = offset;

    offset += groupItems.length;

    return [{ group, items: groupItems, startIndex }];
  });
};

export const handleCommandPaletteKeyDown = ({
  event,
  items,
  activeIndex,
  onMove
}: {
  event: Pick<KeyboardEvent, 'key' | 'preventDefault'>;
  items: ReadonlyArray<CommandItem>;
  activeIndex: number;
  onMove: (nextIndex: number) => void;
}) => {
  if (items.length === 0) return;

  if (event.key === 'ArrowDown') {
    event.preventDefault();
    onMove((activeIndex + 1) % items.length);
  } else if (event.key === 'ArrowUp') {
    event.preventDefault();
    onMove((activeIndex - 1 + items.length) % items.length);
  } else if (event.key === 'Enter') {
    event.preventDefault();
    items[activeIndex]?.onSelect();
  }
};

export const createPaletteFocusController = (): PaletteFocusController => {
  let opener: HTMLElement | null = null;
  let isNavigating = false;

  return {
    captureOpener: () => {
      isNavigating = false;

      const { activeElement } = document;

      opener = activeElement instanceof HTMLElement ? activeElement : null;
    },
    markNavigating: () => {
      isNavigating = true;
    },
    handleOpenAutoFocus: (event, input) => {
      event.preventDefault();
      input?.focus();
    },
    handleCloseAutoFocus: (event) => {
      event.preventDefault();

      const target = opener;

      opener = null;

      if (isNavigating) {
        isNavigating = false;

        return;
      }

      if (target && target.isConnected !== false) target.focus();
    }
  };
};

export const registerCommandPaletteListeners = ({
  isOpen,
  onOpen,
  onClose
}: {
  isOpen: boolean;
  onOpen: VoidFunction;
  onClose: VoidFunction;
}) => {
  const onKeyDown = (event: KeyboardEvent) => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();

      if (isOpen) onClose();
      else onOpen();
    }
  };
  const onOpenEvent = () => {
    if (!isOpen) onOpen();
  };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener(OPEN_EVENT, onOpenEvent);

  return () => {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener(OPEN_EVENT, onOpenEvent);
  };
};

const THEME_ICONS: Record<ThemePreference, ReactNode> = {
  dark: <Moon aria-hidden="true" size={16} />,
  light: <Sun aria-hidden="true" size={16} />,
  system: <Monitor aria-hidden="true" size={16} />
};

type CommandPaletteBodyProps = Record<'onClose', VoidFunction> &
  Partial<
    Record<'onNavigate', VoidFunction> &
      Record<'inputRef', RefObject<HTMLInputElement | null>> &
      Record<'initialQuery', string> &
      Record<'initialActiveIndex', number>
  >;

export const CommandPaletteBody: FC<CommandPaletteBodyProps> = ({
  onClose,
  onNavigate,
  inputRef,
  initialQuery = '',
  initialActiveIndex = 0
}) => {
  const { navigate } = useNavigation();
  const t = useTranslations('common.commandPalette');
  const tNav = useTranslations('navigation');
  const tTheme = useTranslations('common.theme');
  const tPrivacy = useTranslations('common.privacy');
  const { formatCalendarDay } = useFormat();

  const { isPrivate, togglePrivacy } = usePrivacy();
  const { switchTheme } = useTheme();
  const { mutateAsync: saveTheme } = useSaveTheme();
  const { data: portfolio } = useActivePortfolio();
  const { data: positionsPage } = usePositions(portfolio, {
    page: FIRST_PAGE,
    pageSize: 20,
    status: 'open'
  });
  const { data: billsPage } = useExpenses({
    page: FIRST_PAGE,
    pageSize: 12,
    status: 'OPEN'
  });

  const [query, setQuery] = useState(initialQuery);
  const [activeIndex, setActiveIndex] = useState(initialActiveIndex);
  const listboxId = useId();

  const navigateTo = useCallback(
    (path: string) => {
      (onNavigate ?? onClose)();
      navigate(path);
    },
    [onClose, onNavigate, navigate]
  );

  const allItems = useMemo<Array<CommandItem>>(() => {
    const routes: Array<CommandItem> = [
      {
        id: 'nav:overview',
        group: 'navigation',
        label: tNav('pages.overview'),
        icon: <LayoutDashboard aria-hidden="true" size={16} />,
        onSelect: () => navigateTo(APP_ROUTES.Protected.Overview)
      },
      {
        id: 'nav:consolidated',
        group: 'navigation',
        label: tNav('pages.consolidated'),
        icon: <Layers aria-hidden="true" size={16} />,
        onSelect: () => navigateTo(APP_ROUTES.Protected.Consolidated)
      },
      {
        id: 'nav:assets',
        group: 'navigation',
        label: tNav('pages.assets'),
        icon: <ChartCandlestick aria-hidden="true" size={16} />,
        onSelect: () => navigateTo(APP_ROUTES.Protected.Assets)
      },
      {
        id: 'nav:import',
        group: 'navigation',
        label: tNav('pages.assetImport'),
        icon: <FileSpreadsheet aria-hidden="true" size={16} />,
        onSelect: () => navigateTo(APP_ROUTES.Protected.AssetImport)
      },
      {
        id: 'nav:portfolios',
        group: 'navigation',
        label: tNav('pages.portfolios'),
        icon: <Wallet aria-hidden="true" size={16} />,
        onSelect: () => navigateTo(APP_ROUTES.Protected.Portfolios)
      },
      {
        id: 'nav:net-worth',
        group: 'navigation',
        label: tNav('pages.netWorth'),
        icon: <Scale aria-hidden="true" size={16} />,
        onSelect: () => navigateTo(APP_ROUTES.Protected.NetWorth)
      },
      {
        id: 'nav:finances',
        group: 'navigation',
        label: tNav('pages.finances'),
        icon: <ReceiptText aria-hidden="true" size={16} />,
        onSelect: () => navigateTo(APP_ROUTES.Protected.Finances)
      },
      {
        id: 'nav:bills',
        group: 'navigation',
        label: tNav('pages.bills'),
        icon: <ReceiptText aria-hidden="true" size={16} />,
        onSelect: () => navigateTo(APP_ROUTES.Protected.FinanceBills)
      },
      {
        id: 'nav:cards',
        group: 'navigation',
        label: tNav('pages.cards'),
        icon: <CreditCard aria-hidden="true" size={16} />,
        onSelect: () => navigateTo(APP_ROUTES.Protected.FinanceCards)
      },
      {
        id: 'nav:income',
        group: 'navigation',
        label: tNav('pages.income'),
        icon: <TrendingUp aria-hidden="true" size={16} />,
        onSelect: () => navigateTo(APP_ROUTES.Protected.FinanceIncome)
      },
      {
        id: 'nav:budgets',
        group: 'navigation',
        label: tNav('pages.budgets'),
        icon: <PieChart aria-hidden="true" size={16} />,
        onSelect: () => navigateTo(APP_ROUTES.Protected.FinanceBudgets)
      },
      {
        id: 'nav:installments',
        group: 'navigation',
        label: tNav('pages.installments'),
        icon: <Split aria-hidden="true" size={16} />,
        onSelect: () => navigateTo(APP_ROUTES.Protected.FinanceInstallments)
      },
      {
        id: 'nav:recurring',
        group: 'navigation',
        label: tNav('pages.recurring'),
        icon: <Repeat aria-hidden="true" size={16} />,
        onSelect: () => navigateTo(APP_ROUTES.Protected.FinanceRecurring)
      },
      {
        id: 'nav:calendar',
        group: 'navigation',
        label: tNav('pages.calendar'),
        icon: <CalendarDays aria-hidden="true" size={16} />,
        onSelect: () => navigateTo(APP_ROUTES.Protected.FinanceCalendar)
      },
      {
        id: 'nav:reports',
        group: 'navigation',
        label: tNav('pages.reports'),
        icon: <ChartBar aria-hidden="true" size={16} />,
        onSelect: () => navigateTo(APP_ROUTES.Protected.FinanceReports)
      },
      {
        id: 'nav:account',
        group: 'navigation',
        label: tNav('pages.account'),
        icon: <CircleUserRound aria-hidden="true" size={16} />,
        onSelect: () => navigateTo(APP_ROUTES.Protected.Account)
      }
    ];

    const positions: Array<CommandItem> = (positionsPage?.items ?? []).map(
      (position) => ({
        id: `position:${position.symbol}`,
        group: 'positions',
        label: position.symbol,
        detail: position.name,
        keywords: `${position.symbol} ${position.name}`,
        icon: <ChartCandlestick aria-hidden="true" size={16} />,
        onSelect: () => navigateTo(assetDetailRoute(position.symbol))
      })
    );

    const bills: Array<CommandItem> = (billsPage?.items ?? []).map((bill) => ({
      id: `bill:${bill.id}`,
      group: 'bills',
      label: bill.description,
      detail: formatCalendarDay(bill.dueDate) ?? bill.dueDate,
      keywords: `${bill.description} ${bill.category} ${bill.dueDate}`,
      icon: <ReceiptText aria-hidden="true" size={16} />,
      onSelect: () => navigateTo(billDetailRoute(bill.id))
    }));

    const actions: Array<CommandItem> = [
      {
        id: 'action:privacy',
        group: 'actions',
        label: isPrivate ? tPrivacy('show') : tPrivacy('hide'),
        detail: tPrivacy('shortcut'),
        icon: isPrivate ? (
          <Eye aria-hidden="true" size={16} />
        ) : (
          <EyeOff aria-hidden="true" size={16} />
        ),
        onSelect: () => {
          togglePrivacy();
          onClose();
        }
      },
      ...THEMES.map((option) => ({
        id: `action:theme:${option}`,
        group: 'actions' as const,
        label: t('switchTheme', { theme: tTheme(`options.${option}`) }),
        icon: THEME_ICONS[option],
        onSelect: () => {
          void switchTheme(option, saveTheme).catch(() => undefined);
          onClose();
        }
      }))
    ];

    return [...routes, ...positions, ...bills, ...actions];
  }, [
    billsPage?.items,
    formatCalendarDay,
    isPrivate,
    navigateTo,
    onClose,
    positionsPage?.items,
    saveTheme,
    switchTheme,
    t,
    tNav,
    tPrivacy,
    tTheme,
    togglePrivacy
  ]);

  const filteredItems = useMemo(
    () => filterCommandItems(allItems, query),
    [allItems, query]
  );

  const clampedIndex =
    filteredItems.length === 0
      ? 0
      : Math.min(activeIndex, filteredItems.length - 1);

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    handleCommandPaletteKeyDown({
      event,
      items: filteredItems,
      activeIndex: clampedIndex,
      onMove: (nextIndex) => {
        setActiveIndex(nextIndex);

        const nextItem = filteredItems[nextIndex];

        if (nextItem)
          document
            .getElementById(optionIdOf(listboxId, nextItem.id))
            ?.scrollIntoView?.({ block: 'nearest' });
      }
    });
  };

  const grouped = useMemo(
    () => groupCommandItems(filteredItems),
    [filteredItems]
  );

  const activeItem = filteredItems[clampedIndex];

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex shrink-0 items-center gap-2 border-b py-2.5 pr-12 pl-3 sm:py-1.5 sm:pr-10">
        <Search
          aria-hidden="true"
          size={16}
          className="shrink-0 text-muted-foreground"
        />

        <div className="min-w-0 flex-1">
          <Input
            ref={inputRef}
            role="combobox"
            aria-expanded
            aria-autocomplete="list"
            aria-controls={listboxId}
            aria-activedescendant={
              activeItem ? optionIdOf(listboxId, activeItem.id) : undefined
            }
            aria-label={t('placeholder')}
            placeholder={t('placeholder')}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={handleKeyDown}
            className="h-11 border-0 bg-transparent px-0 text-ellipsis shadow-none placeholder:text-xs focus-visible:ring-0 min-[360px]:placeholder:text-sm sm:h-9"
          />
        </div>
      </div>

      <div
        id={listboxId}
        role="listbox"
        aria-label={t('title')}
        className={cn(
          'min-h-0 flex-1 overflow-y-auto sm:max-h-80',
          grouped.length > 0 && 'p-2'
        )}
      >
        {grouped.map(({ group, items, startIndex }) => {
          const groupHeadingId = `${listboxId}-group-${group}`;

          return (
            <div
              key={group}
              role="group"
              aria-labelledby={groupHeadingId}
              className="mb-2 space-y-0.5 last:mb-0"
            >
              <div
                id={groupHeadingId}
                role="presentation"
                className="px-2 py-1 text-xs font-medium text-muted-foreground"
              >
                {t(`groups.${group}`)}
              </div>

              {items.map((item, idx) => {
                const flatIndex = startIndex + idx;
                const isSelected = flatIndex === clampedIndex;
                const optionId = optionIdOf(listboxId, item.id);

                return (
                  // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/interactive-supports-focus -- focus stays in the combobox input, which handles keys and tracks the active option via aria-activedescendant
                  <div
                    key={item.id}
                    id={optionId}
                    role="option"
                    aria-selected={isSelected}
                    onMouseEnter={() => setActiveIndex(flatIndex)}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={item.onSelect}
                    className={cn(
                      'flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-md px-2.5 py-2 text-left text-sm transition-colors sm:min-h-9',
                      isSelected
                        ? 'bg-accent text-foreground'
                        : 'text-muted-foreground hover:bg-accent/60 hover:text-foreground'
                    )}
                  >
                    <span className="shrink-0 text-muted-foreground">
                      {item.icon}
                    </span>

                    <span className="min-w-0 flex-1 truncate font-medium text-foreground">
                      {item.label}
                    </span>

                    {item.detail !== undefined && (
                      <span className="max-w-28 shrink-0 truncate text-xs text-muted-foreground sm:max-w-44">
                        {item.detail}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>

      {grouped.length === 0 && (
        <p className="px-3 py-8 text-center text-sm text-muted-foreground">
          {t('empty', { query })}
        </p>
      )}
    </div>
  );
};

export const CommandPalette: FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const focusControllerRef = useRef<PaletteFocusController | null>(null);
  const t = useTranslations('common.commandPalette');

  const getFocusController = useCallback(() => {
    focusControllerRef.current ??= createPaletteFocusController();

    return focusControllerRef.current;
  }, []);

  const open = useCallback(() => {
    getFocusController().captureOpener();
    setIsOpen(true);
  }, [getFocusController]);

  const close = useCallback(() => {
    setIsOpen(false);
  }, []);

  const closeForNavigation = useCallback(() => {
    getFocusController().markNavigating();
    setIsOpen(false);
  }, [getFocusController]);

  useEffect(
    () =>
      registerCommandPaletteListeners({
        isOpen,
        onOpen: open,
        onClose: close
      }),
    [close, isOpen, open]
  );

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogContent
        className="gap-0 overflow-hidden p-0 max-sm:inset-x-3 max-sm:top-[max(1rem,env(safe-area-inset-top,0px))] max-sm:bottom-auto max-sm:max-h-[calc(100dvh-max(2rem,env(safe-area-inset-top,0px)))] max-sm:w-auto max-sm:rounded-2xl max-sm:border-b sm:max-w-lg"
        onOpenAutoFocus={(event) =>
          getFocusController().handleOpenAutoFocus(event, inputRef.current)
        }
        onCloseAutoFocus={(event) =>
          getFocusController().handleCloseAutoFocus(event)
        }
      >
        <DialogTitle className="sr-only">{t('title')}</DialogTitle>

        <DialogDescription className="sr-only">
          {t('description')}
        </DialogDescription>

        {isOpen && (
          <CommandPaletteBody
            inputRef={inputRef}
            onClose={close}
            onNavigate={closeForNavigation}
          />
        )}
      </DialogContent>
    </Dialog>
  );
};
