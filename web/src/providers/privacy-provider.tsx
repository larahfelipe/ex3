'use client';

import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useSyncExternalStore,
  type FC
} from 'react';

import { APP_STORAGE_KEYS } from '@/common/constants';
import type { Children } from '@/types';

export const PRIVATE_MASK = '••••';

export type PrivacyState = {
  isPrivate: boolean;
  togglePrivacy: VoidFunction;
  setPrivacy: (value: boolean) => void;
};

const PrivacyContext = createContext<PrivacyState>({
  isPrivate: false,
  togglePrivacy: () => undefined,
  setPrivacy: () => undefined
});

export const usePrivacy = () => use(PrivacyContext);

const privacyListeners = new Set<VoidFunction>();

let memoryPrivacy: boolean | null = null;

const notifyPrivacyListeners = () => {
  privacyListeners.forEach((listener) => listener());
};

export const subscribePrivacy = (listener: VoidFunction) => {
  privacyListeners.add(listener);

  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === APP_STORAGE_KEYS.PrivacyMode)
      listener();
  };

  window.addEventListener('storage', onStorage);

  return () => {
    privacyListeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
};

export const readStoredPrivacy = (fallback: boolean) => {
  try {
    const stored = window.localStorage.getItem(APP_STORAGE_KEYS.PrivacyMode);

    if (stored === '1') return true;
    if (stored === '0') return false;

    return fallback;
  } catch {
    return memoryPrivacy ?? fallback;
  }
};

export const writeStoredPrivacy = (next: boolean) => {
  try {
    window.localStorage.setItem(APP_STORAGE_KEYS.PrivacyMode, next ? '1' : '0');
    memoryPrivacy = null;
  } catch {
    memoryPrivacy = next;
  }

  notifyPrivacyListeners();
};

const isEditableElement = (target: EventTarget | null) => {
  if (!(target instanceof HTMLElement)) return false;

  const tag = target.tagName;

  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    target.isContentEditable
  );
};

export const registerPrivacyShortcut = (togglePrivacy: VoidFunction) => {
  const onKeyDown = (event: KeyboardEvent) => {
    if (
      event.altKey &&
      !event.ctrlKey &&
      !event.metaKey &&
      event.code === 'KeyP' &&
      !isEditableElement(event.target)
    ) {
      event.preventDefault();
      togglePrivacy();
    }
  };

  window.addEventListener('keydown', onKeyDown);

  return () => window.removeEventListener('keydown', onKeyDown);
};

export const PrivacyProvider: FC<
  Children & Partial<Record<'initialPrivate', boolean>>
> = ({ children, initialPrivate = false }) => {
  const isPrivate = useSyncExternalStore(
    subscribePrivacy,
    () => readStoredPrivacy(initialPrivate),
    () => initialPrivate
  );

  const setPrivacy = useCallback((next: boolean) => {
    writeStoredPrivacy(next);
  }, []);

  const togglePrivacy = useCallback(() => {
    writeStoredPrivacy(!readStoredPrivacy(initialPrivate));
  }, [initialPrivate]);

  useEffect(() => registerPrivacyShortcut(togglePrivacy), [togglePrivacy]);

  const value = useMemo<PrivacyState>(
    () => ({ isPrivate, togglePrivacy, setPrivacy }),
    [isPrivate, togglePrivacy, setPrivacy]
  );

  return <PrivacyContext value={value}>{children}</PrivacyContext>;
};
