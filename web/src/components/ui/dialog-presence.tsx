'use client';

import * as React from 'react';

import type { Children } from '@/types';

type PresenceItemState = Record<'isPresent', boolean> &
  Partial<Record<'safeToRemove', VoidFunction>>;

type DialogPresenceState = Record<'isClosing', boolean> &
  Record<'onContentMountChange', (isMounted: boolean) => void>;

type StoredEntry = {
  entryKey: string;
  baseKey: string;
  element: React.ReactElement;
  isPresent: boolean;
};

type PresenceStore = {
  entries: ReadonlyArray<StoredEntry>;
  generations: ReadonlyMap<string, number>;
};

const PresenceItemContext = React.createContext<PresenceItemState | null>(null);

const DialogPresenceContext = React.createContext<DialogPresenceState | null>(
  null
);

const keyOf = (element: React.ReactElement) => String(element.key ?? '');

const syncStore = (
  store: PresenceStore,
  incoming: ReadonlyArray<React.ReactElement>
): PresenceStore | null => {
  const incomingByKey = new Map(
    incoming.map((element) => [keyOf(element), element])
  );
  let hasStructuralChange = false;
  const matchedKeys = new Set<string>();
  const nextEntries: Array<StoredEntry> = [];

  for (const entry of store.entries) {
    if (!entry.isPresent) {
      nextEntries.push(entry);
      continue;
    }

    const updated = incomingByKey.get(entry.baseKey);

    if (updated === undefined) {
      hasStructuralChange = true;
      nextEntries.push({ ...entry, isPresent: false });
    } else {
      matchedKeys.add(entry.baseKey);
      nextEntries.push(
        updated === entry.element ? entry : { ...entry, element: updated }
      );
    }
  }

  let nextGenerations: Map<string, number> | null = null;

  for (const element of incoming) {
    const baseKey = keyOf(element);

    if (matchedKeys.has(baseKey)) continue;

    hasStructuralChange = true;
    nextGenerations ??= new Map(store.generations);

    const generation = (nextGenerations.get(baseKey) ?? 0) + 1;

    nextGenerations.set(baseKey, generation);
    nextEntries.push({
      entryKey: `${baseKey}~${generation}`,
      baseKey,
      element,
      isPresent: true
    });
  }

  if (!hasStructuralChange) return null;

  return {
    entries: nextEntries,
    generations: nextGenerations ?? store.generations
  };
};

const initialStoreOf = (
  elements: ReadonlyArray<React.ReactElement>
): PresenceStore => {
  const generations = new Map<string, number>();
  const entries = elements.map((element) => {
    const baseKey = keyOf(element);
    const generation = (generations.get(baseKey) ?? 0) + 1;

    generations.set(baseKey, generation);

    return {
      entryKey: `${baseKey}~${generation}`,
      baseKey,
      element,
      isPresent: true
    };
  });

  return { entries, generations };
};

const PresenceBoundary = ({
  entryKey,
  isPresent,
  onRemove,
  children
}: Children &
  Record<'entryKey', string> &
  Record<'isPresent', boolean> &
  Record<'onRemove', (entryKey: string) => void>) => {
  const value = React.useMemo<PresenceItemState>(
    () => ({
      isPresent,
      safeToRemove: () => onRemove(entryKey)
    }),
    [entryKey, isPresent, onRemove]
  );

  return (
    <PresenceItemContext value={value}>
      <React.Suspense fallback={null}>{children}</React.Suspense>
    </PresenceItemContext>
  );
};

const DialogPresence = ({ children }: Children) => {
  const parentPresence = React.use(PresenceItemContext);
  const isParentPresent = parentPresence?.isPresent ?? true;
  const incoming = React.Children.toArray(children).filter(
    React.isValidElement
  );
  const effectiveIncoming = isParentPresent ? incoming : [];

  const [store, setStore] = React.useState<PresenceStore>(() =>
    initialStoreOf(effectiveIncoming)
  );

  const synced = syncStore(store, effectiveIncoming);
  const activeStore = synced ?? store;

  if (synced !== null) setStore(synced);

  const removeEntry = React.useCallback((entryKey: string) => {
    setStore((current) => {
      const remaining = current.entries.filter(
        (entry) => entry.entryKey !== entryKey
      );

      return remaining.length === current.entries.length
        ? current
        : { ...current, entries: remaining };
    });
  }, []);

  const incomingByKey = new Map(
    effectiveIncoming.map((element) => [keyOf(element), element])
  );

  return (
    <>
      {activeStore.entries.map((entry) => {
        const element = entry.isPresent
          ? (incomingByKey.get(entry.baseKey) ?? entry.element)
          : entry.element;

        return (
          <PresenceBoundary
            key={entry.entryKey}
            entryKey={entry.entryKey}
            isPresent={isParentPresent && entry.isPresent}
            onRemove={removeEntry}
          >
            {element}
          </PresenceBoundary>
        );
      })}
    </>
  );
};

const withDialogPresence = <Props extends Partial<Record<'open', boolean>>>(
  Root: React.ComponentType<Props>
) => {
  const PresentRoot = (props: Props) => {
    const presence = React.use(PresenceItemContext);
    const isPresent = presence?.isPresent ?? true;
    const safeToRemove = presence?.safeToRemove;
    const [isContentMounted, setIsContentMounted] = React.useState(false);
    const open = isPresent ? props.open : false;
    const state = React.useMemo(
      () => ({
        isClosing: open === false,
        onContentMountChange: setIsContentMounted
      }),
      [open]
    );

    React.useEffect(() => {
      if (!isPresent && !isContentMounted) safeToRemove?.();
    }, [isPresent, isContentMounted, safeToRemove]);

    return (
      <DialogPresenceContext value={state}>
        <Root {...props} open={open} />
      </DialogPresenceContext>
    );
  };

  return PresentRoot;
};

const DialogContentSignal = ({
  onBeforeFocus
}: Record<'onBeforeFocus', VoidFunction>) => {
  const onContentMountChange = React.use(
    DialogPresenceContext
  )?.onContentMountChange;

  React.useLayoutEffect(() => {
    onBeforeFocus();
  }, [onBeforeFocus]);

  React.useEffect(() => {
    onContentMountChange?.(true);

    return () => onContentMountChange?.(false);
  }, [onContentMountChange]);

  return null;
};

const useIsDialogClosing = () =>
  React.use(DialogPresenceContext)?.isClosing ?? false;

export {
  DialogContentSignal,
  DialogPresence,
  useIsDialogClosing,
  withDialogPresence
};
