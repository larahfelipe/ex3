import type { ReactNode } from 'react';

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
  isCurrent?: boolean;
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

  const tokens = normalized.split(/\s+/);

  return items.filter((item) => {
    const haystack = normalizeQuery(
      `${item.label} ${item.detail ?? ''} ${item.keywords ?? ''}`
    );

    return tokens.every((token) => haystack.includes(token));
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
  } else if (event.key === 'PageDown') {
    event.preventDefault();
    onMove(items.length - 1);
  } else if (event.key === 'PageUp') {
    event.preventDefault();
    onMove(0);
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
