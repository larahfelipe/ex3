'use client';

import {
  useCallback,
  useId,
  useMemo,
  useRef,
  useState,
  type FC,
  type KeyboardEvent as ReactKeyboardEvent,
  type RefObject
} from 'react';

import {
  CalendarDays,
  ChartBar,
  ChartCandlestick,
  Check,
  CircleUserRound,
  CreditCard,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Languages,
  Layers,
  LayoutDashboard,
  Loader2,
  PieChart,
  ReceiptText,
  Repeat,
  Scale,
  Search,
  Split,
  TrendingUp,
  Wallet,
  X
} from 'lucide-react';
import { toast } from 'sonner';
import { useLocale, useTranslations } from 'use-intl';

import {
  APP_ROUTES,
  assetDetailRoute,
  billDetailRoute
} from '@/common/constants';
import { THEME_ICONS } from '@/components/theme-select';
import { IconButton, Input } from '@/components/ui';
import { useExpenses } from '@/hooks/use-finances';
import { useActivePortfolio, usePositions } from '@/hooks/use-portfolio';
import { useSaveLocale, useSaveTheme } from '@/hooks/use-user';
import { LOCALE_NAMES, LOCALES } from '@/i18n/config';
import { useFormat } from '@/i18n/format';
import { FIRST_PAGE } from '@/lib/pagination';
import { THEMES } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { useOptionalLocaleSwitch } from '@/providers/locale-provider';
import { useNavigation } from '@/providers/navigation-provider';
import { usePrivacy } from '@/providers/privacy-provider';
import { useTheme } from '@/providers/theme-provider';

import {
  filterCommandItems,
  groupCommandItems,
  handleCommandPaletteKeyDown,
  optionIdOf,
  type CommandItem
} from './command-palette-helpers';

const KEY_ARROWS = '↑↓';
const KEY_ENTER = '↵';
const KEY_ESC = 'Esc';

export type CommandPaletteBodyProps = Record<'onClose', VoidFunction> &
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
  const tActions = useTranslations('common.actions');
  const tNav = useTranslations('navigation');
  const tTheme = useTranslations('common.theme');
  const tLanguage = useTranslations('common.language');
  const tPrivacy = useTranslations('common.privacy');
  const tCategories = useTranslations('finances.categories');
  const { formatCalendarDay } = useFormat();

  const { isPrivate, togglePrivacy } = usePrivacy();
  const { theme, switchTheme } = useTheme();
  const locale = useLocale();
  const localeSwitch = useOptionalLocaleSwitch();
  const { mutateAsync: saveTheme } = useSaveTheme();
  const { mutateAsync: saveLocale } = useSaveLocale();
  const { data: portfolio } = useActivePortfolio();
  const { data: positionsPage, isPending: isLoadingPositions } = usePositions(
    portfolio,
    {
      page: FIRST_PAGE,
      pageSize: 20,
      status: 'open'
    }
  );
  const { data: billsPage, isPending: isLoadingBills } = useExpenses({
    page: FIRST_PAGE,
    pageSize: 12,
    status: 'OPEN'
  });

  const [query, setQuery] = useState(initialQuery);
  const [activeIndex, setActiveIndex] = useState(initialActiveIndex);
  const isPointerActiveRef = useRef(false);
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
        keywords: `${position.symbol} ${position.name} ${position.baseCurrency}`,
        icon: <ChartCandlestick aria-hidden="true" size={16} />,
        onSelect: () => navigateTo(assetDetailRoute(position.symbol))
      })
    );

    const bills: Array<CommandItem> = (billsPage?.items ?? []).map((bill) => ({
      id: `bill:${bill.id}`,
      group: 'bills',
      label: bill.description,
      detail: formatCalendarDay(bill.dueDate) ?? bill.dueDate,
      keywords: `${bill.description} ${bill.category} ${tCategories(bill.category)} ${bill.dueDate}`,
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
      ...THEMES.map((option) => {
        const ThemeIcon = THEME_ICONS[option];

        return {
          id: `action:theme:${option}`,
          group: 'actions' as const,
          label: t('switchTheme', { theme: tTheme(`options.${option}`) }),
          isCurrent: theme === option,
          icon: <ThemeIcon aria-hidden="true" size={16} />,
          onSelect: () => {
            void switchTheme(option, saveTheme).catch(() =>
              toast.error(tTheme('failed'))
            );
            onClose();
          }
        };
      }),
      ...LOCALES.map((option) => ({
        id: `action:locale:${option}`,
        group: 'actions' as const,
        label: t('switchLanguage', { language: LOCALE_NAMES[option] }),
        keywords: `${option} ${LOCALE_NAMES[option]}`,
        isCurrent: locale === option,
        icon: <Languages aria-hidden="true" size={16} />,
        onSelect: () => {
          void localeSwitch
            ?.switchLocale(option, saveLocale)
            .catch(() => toast.error(tLanguage('failed')));
          onClose();
        }
      }))
    ];

    return [...routes, ...positions, ...bills, ...actions];
  }, [
    billsPage?.items,
    formatCalendarDay,
    isPrivate,
    locale,
    localeSwitch,
    navigateTo,
    onClose,
    positionsPage?.items,
    saveLocale,
    saveTheme,
    switchTheme,
    t,
    tCategories,
    tLanguage,
    tNav,
    tPrivacy,
    tTheme,
    theme,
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
    isPointerActiveRef.current = false;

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
  const isLoadingEntities =
    (portfolio !== undefined && isLoadingPositions) || isLoadingBills;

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

        {query.length > 0 && (
          <IconButton
            icon={X}
            label={tActions('clearSearch')}
            className="text-muted-foreground"
            onClick={() => {
              setQuery('');
              setActiveIndex(0);
              inputRef?.current?.focus();
            }}
          />
        )}
      </div>

      <div
        id={listboxId}
        role="listbox"
        aria-label={t('title')}
        onPointerMove={() => {
          isPointerActiveRef.current = true;
        }}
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
                    onMouseEnter={() => {
                      if (isPointerActiveRef.current) setActiveIndex(flatIndex);
                    }}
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

                    {item.isCurrent && (
                      <span className="inline-flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
                        <Check aria-hidden="true" className="size-3.5" />

                        <span className="sr-only">{t('current')}</span>
                      </span>
                    )}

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

      <p aria-live="polite" className="sr-only">
        {query.trim() === ''
          ? ''
          : t('results', { count: filteredItems.length })}
      </p>

      <div className="hidden shrink-0 items-center justify-between gap-3 border-t px-3 py-2 text-xs text-muted-foreground sm:flex">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1">
            <kbd className="rounded border bg-muted px-1.5 py-0.5 text-[0.6875rem] font-medium">
              {KEY_ARROWS}
            </kbd>

            <span>{t('hints.navigate')}</span>
          </span>

          <span className="inline-flex items-center gap-1">
            <kbd className="rounded border bg-muted px-1.5 py-0.5 text-[0.6875rem] font-medium">
              {KEY_ENTER}
            </kbd>

            <span>{t('hints.open')}</span>
          </span>

          <span className="inline-flex items-center gap-1">
            <kbd className="rounded border bg-muted px-1.5 py-0.5 text-[0.6875rem] font-medium">
              {KEY_ESC}
            </kbd>

            <span>{t('hints.close')}</span>
          </span>
        </div>

        {isLoadingEntities && (
          <span className="inline-flex items-center gap-1.5">
            <Loader2 aria-hidden="true" className="size-3 animate-spin" />

            <span>{t('loadingMore')}</span>
          </span>
        )}
      </div>
    </div>
  );
};
