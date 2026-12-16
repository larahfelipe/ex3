'use client';

import { useCallback, useEffect, useRef, useState, type FC } from 'react';

import dynamic from 'next/dynamic';

import { useTranslations } from 'use-intl';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle
} from '@/components/ui';

import {
  createPaletteFocusController,
  registerCommandPaletteListeners,
  type PaletteFocusController
} from './command-palette-helpers';

export { CommandPaletteBody } from './command-palette-body';
export {
  createPaletteFocusController,
  filterCommandItems,
  groupCommandItems,
  handleCommandPaletteKeyDown,
  openCommandPalette,
  optionIdOf,
  registerCommandPaletteListeners,
  type CommandGroup,
  type CommandItem,
  type PaletteFocusController
} from './command-palette-helpers';

const LazyCommandPaletteBody = dynamic(
  () =>
    import('./command-palette-body').then((module) => ({
      default: module.CommandPaletteBody
    })),
  { ssr: false }
);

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
          <LazyCommandPaletteBody
            inputRef={inputRef}
            onClose={close}
            onNavigate={closeForNavigation}
          />
        )}
      </DialogContent>
    </Dialog>
  );
};
