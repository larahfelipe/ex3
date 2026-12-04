import type { FC } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';

import { APP_STORAGE_KEYS } from '@/common/constants';

import {
  PrivacyProvider,
  readStoredPrivacy,
  registerPrivacyShortcut,
  subscribePrivacy,
  usePrivacy,
  type PrivacyState
} from './privacy-provider';

class FakeHTMLElement {
  tagName: string;
  isContentEditable: boolean;

  constructor(tagName: string, isContentEditable = false) {
    this.tagName = tagName;
    this.isContentEditable = isContentEditable;
  }
}

const createFakeStorage = () => {
  const entries = new Map<string, string>();

  return {
    getItem: (key: string) => entries.get(key) ?? null,
    setItem: (key: string, value: string) => {
      entries.set(key, value);
    },
    removeItem: (key: string) => {
      entries.delete(key);
    },
    clear: () => {
      entries.clear();
    }
  };
};

const createFakeWindow = () => {
  const target = new EventTarget();
  const localStorage = createFakeStorage();

  return Object.assign(target, { localStorage });
};

const dispatchKeyDown = (
  targetWindow: EventTarget,
  options: {
    altKey?: boolean;
    ctrlKey?: boolean;
    metaKey?: boolean;
    key: string;
    code: string;
    target?: EventTarget | null;
  }
) => {
  const event = new Event('keydown', { cancelable: true });

  Object.defineProperties(event, {
    altKey: { value: options.altKey ?? false },
    ctrlKey: { value: options.ctrlKey ?? false },
    metaKey: { value: options.metaKey ?? false },
    key: { value: options.key },
    code: { value: options.code },
    target: { value: options.target ?? null }
  });

  targetWindow.dispatchEvent(event);

  return event;
};

const capturePrivacyContext = (initialPrivate = false) => {
  let state: PrivacyState | undefined;

  const Consumer: FC = () => {
    state = usePrivacy();

    return null;
  };

  renderToStaticMarkup(
    <PrivacyProvider initialPrivate={initialPrivate}>
      <Consumer />
    </PrivacyProvider>
  );

  assert.ok(state);

  return state;
};

describe('PrivacyProvider', () => {
  const originalWindow = globalThis.window;
  const originalHTMLElement = globalThis.HTMLElement;
  let fakeWindow: ReturnType<typeof createFakeWindow>;

  beforeEach(() => {
    fakeWindow = createFakeWindow();
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      writable: true,
      value: fakeWindow
    });
    Object.defineProperty(globalThis, 'HTMLElement', {
      configurable: true,
      writable: true,
      value: FakeHTMLElement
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

  it('toggles privacy mode on macOS Option+P (key "π", code "KeyP")', () => {
    const state = capturePrivacyContext();
    const observed: Array<boolean> = [];
    const unsubscribe = subscribePrivacy(() =>
      observed.push(readStoredPrivacy(false))
    );
    const cleanup = registerPrivacyShortcut(state.togglePrivacy);

    try {
      const first = dispatchKeyDown(fakeWindow, {
        altKey: true,
        key: 'π',
        code: 'KeyP',
        target: new FakeHTMLElement('DIV') as unknown as EventTarget
      });

      assert.equal(first.defaultPrevented, true);
      assert.equal(
        fakeWindow.localStorage.getItem(APP_STORAGE_KEYS.PrivacyMode),
        '1'
      );
      assert.equal(readStoredPrivacy(false), true);

      const second = dispatchKeyDown(fakeWindow, {
        altKey: true,
        key: 'π',
        code: 'KeyP',
        target: new FakeHTMLElement('DIV') as unknown as EventTarget
      });

      assert.equal(second.defaultPrevented, true);
      assert.equal(
        fakeWindow.localStorage.getItem(APP_STORAGE_KEYS.PrivacyMode),
        '0'
      );
      assert.equal(readStoredPrivacy(false), false);
      assert.deepEqual(observed, [true, false]);
    } finally {
      cleanup();
      unsubscribe();
    }
  });

  it('toggles privacy mode on Alt+P (key "p", code "KeyP")', () => {
    const state = capturePrivacyContext();
    const cleanup = registerPrivacyShortcut(state.togglePrivacy);

    try {
      const event = dispatchKeyDown(fakeWindow, {
        altKey: true,
        key: 'p',
        code: 'KeyP',
        target: new FakeHTMLElement('BUTTON') as unknown as EventTarget
      });

      assert.equal(event.defaultPrevented, true);
      assert.equal(readStoredPrivacy(false), true);
    } finally {
      cleanup();
    }
  });

  it('ignores Alt+P inside input and textarea elements', () => {
    const state = capturePrivacyContext();
    const cleanup = registerPrivacyShortcut(state.togglePrivacy);

    try {
      for (const tag of ['INPUT', 'TEXTAREA']) {
        const event = dispatchKeyDown(fakeWindow, {
          altKey: true,
          key: 'p',
          code: 'KeyP',
          target: new FakeHTMLElement(tag) as unknown as EventTarget
        });

        assert.equal(event.defaultPrevented, false);
        assert.equal(
          fakeWindow.localStorage.getItem(APP_STORAGE_KEYS.PrivacyMode),
          null
        );
        assert.equal(readStoredPrivacy(false), false);
      }

      const contentEditableEvent = dispatchKeyDown(fakeWindow, {
        altKey: true,
        key: 'π',
        code: 'KeyP',
        target: new FakeHTMLElement('DIV', true) as unknown as EventTarget
      });

      assert.equal(contentEditableEvent.defaultPrevented, false);
      assert.equal(readStoredPrivacy(false), false);
    } finally {
      cleanup();
    }
  });

  it('persists setPrivacy to localStorage and notifies subscribed consumers', () => {
    const state = capturePrivacyContext();
    const snapshotsA: Array<boolean> = [];
    const snapshotsB: Array<boolean> = [];
    const unsubA = subscribePrivacy(() =>
      snapshotsA.push(readStoredPrivacy(false))
    );
    const unsubB = subscribePrivacy(() =>
      snapshotsB.push(readStoredPrivacy(false))
    );

    try {
      assert.equal(state.isPrivate, false);

      state.setPrivacy(true);
      assert.equal(
        fakeWindow.localStorage.getItem(APP_STORAGE_KEYS.PrivacyMode),
        '1'
      );
      assert.equal(readStoredPrivacy(false), true);

      state.setPrivacy(false);
      assert.equal(
        fakeWindow.localStorage.getItem(APP_STORAGE_KEYS.PrivacyMode),
        '0'
      );
      assert.equal(readStoredPrivacy(false), false);

      assert.deepEqual(snapshotsA, [true, false]);
      assert.deepEqual(snapshotsB, [true, false]);
      assert.equal(capturePrivacyContext(true).isPrivate, true);
    } finally {
      unsubA();
      unsubB();
    }
  });
});
