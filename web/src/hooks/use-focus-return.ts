'use client';

import { useCallback, useRef } from 'react';

const FIELD_SELECTOR =
  'input:not([type="hidden"]):not(:disabled), textarea:not(:disabled), select:not(:disabled), [role="combobox"]:not([aria-disabled="true"])';

type AutoFocusHandlers = Partial<
  Record<'onOpenAutoFocus' | 'onCloseAutoFocus', (event: Event) => void>
>;

export const useFocusReturn = ({
  onOpenAutoFocus,
  onCloseAutoFocus
}: AutoFocusHandlers = {}) => {
  const opener = useRef<HTMLElement | null>(null);

  const handleOpenAutoFocus = useCallback(
    (event: Event) => {
      const { activeElement } = document;
      const menuTriggerId = activeElement
        ?.closest('[role="menu"]')
        ?.getAttribute('aria-labelledby');
      const menuTrigger = menuTriggerId
        ? document.getElementById(menuTriggerId)
        : null;

      opener.current =
        menuTrigger ??
        (activeElement instanceof HTMLElement ? activeElement : null);

      onOpenAutoFocus?.(event);
    },
    [onOpenAutoFocus]
  );

  const handleCloseAutoFocus = useCallback(
    (event: Event) => {
      onCloseAutoFocus?.(event);

      if (event.defaultPrevented) return;

      event.preventDefault();

      if (
        document.activeElement?.closest('[role="dialog"], [role="alertdialog"]')
      )
        return;

      opener.current?.focus();
    },
    [onCloseAutoFocus]
  );

  return {
    onOpenAutoFocus: handleOpenAutoFocus,
    onCloseAutoFocus: handleCloseAutoFocus
  };
};

export const focusContentWithoutFields = (event: Event) => {
  const content = event.currentTarget;

  if (
    !(content instanceof HTMLElement) ||
    content.querySelector(FIELD_SELECTOR)
  )
    return;

  event.preventDefault();
  content.focus();
};
