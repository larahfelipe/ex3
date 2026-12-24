import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it, mock } from 'node:test';

import { createLongPress, LONG_PRESS } from './long-press';

const AT = { x: 100, y: 100 };

const pressOf = () => {
  const events: Array<'shown' | 'ended'> = [];
  const press = createLongPress({
    onLongPress: () => events.push('shown'),
    onEnd: () => events.push('ended')
  });

  return { press, events };
};

describe('a long press on a tooltip trigger', () => {
  beforeEach(() => mock.timers.enable({ apis: ['setTimeout'] }));
  afterEach(() => mock.timers.reset());

  it('shows the tooltip once the finger has been held for the delay, not before', () => {
    const { press, events } = pressOf();

    press.start(1, AT, () => true);
    mock.timers.tick(LONG_PRESS.DelayMs - 1);
    assert.deepEqual(events, []);

    mock.timers.tick(1);
    assert.deepEqual(events, ['shown']);
  });

  it('leaves a quick tap and its click alone', () => {
    const { press, events } = pressOf();

    press.start(1, AT, () => true);
    mock.timers.tick(LONG_PRESS.DelayMs - 1);
    press.release(1);
    mock.timers.tick(LONG_PRESS.DelayMs + LONG_PRESS.LingerMs);

    assert.deepEqual(events, []);
    assert.equal(press.takeClick(), false);
  });

  it('gives up when the finger moves past the slop, as a scroll does, but not within it', () => {
    const { press, events } = pressOf();

    press.start(1, AT, () => true);
    press.move(1, { x: AT.x + 6, y: AT.y + 8 });
    mock.timers.tick(LONG_PRESS.DelayMs);
    assert.deepEqual(events, ['shown']);

    press.cancel();
    events.length = 0;
    press.start(1, AT, () => true);
    press.move(1, { x: AT.x + 7, y: AT.y + 8 });
    mock.timers.tick(LONG_PRESS.DelayMs);
    assert.deepEqual(events, []);
    assert.equal(press.takeClick(), false);
  });

  it('follows only the finger that started it', () => {
    const { press, events } = pressOf();

    press.start(1, AT, () => true);
    press.move(2, { x: AT.x + 50, y: AT.y });
    press.release(2);
    mock.timers.tick(LONG_PRESS.DelayMs);

    assert.deepEqual(events, ['shown']);
    assert.equal(press.isPressing(), true);
  });

  it('shows nothing, and keeps the click, when the trigger cannot show its tooltip then', () => {
    const { press, events } = pressOf();

    press.start(1, AT, () => false);
    mock.timers.tick(LONG_PRESS.DelayMs);
    press.release(1);
    mock.timers.tick(LONG_PRESS.LingerMs);

    assert.deepEqual(events, []);
    assert.equal(press.takeClick(), false);
  });

  it('swallows the one click that follows a long press, then hides after the linger', () => {
    const { press, events } = pressOf();

    press.start(1, AT, () => true);
    mock.timers.tick(LONG_PRESS.DelayMs);
    press.release(1);

    assert.equal(press.isPressing(), false);
    assert.equal(press.takeClick(), true);
    assert.equal(press.takeClick(), false);

    mock.timers.tick(LONG_PRESS.LingerMs - 1);
    assert.deepEqual(events, ['shown']);

    mock.timers.tick(1);
    assert.deepEqual(events, ['shown', 'ended']);
  });

  it('stops swallowing clicks once the tooltip has hidden, if no click came', () => {
    const { press } = pressOf();

    press.start(1, AT, () => true);
    mock.timers.tick(LONG_PRESS.DelayMs);
    press.release(1);
    mock.timers.tick(LONG_PRESS.LingerMs);

    assert.equal(press.takeClick(), false);
  });

  it('hides at once when the browser cancels the press', () => {
    const { press, events } = pressOf();

    press.start(1, AT, () => true);
    mock.timers.tick(LONG_PRESS.DelayMs);
    press.cancel();

    assert.deepEqual(events, ['shown', 'ended']);
    assert.equal(press.takeClick(), false);
    assert.equal(press.isPressing(), false);
  });

  it('drops the pending hide and the swallowed click when a new press starts', () => {
    const { press, events } = pressOf();

    press.start(1, AT, () => true);
    mock.timers.tick(LONG_PRESS.DelayMs);
    press.release(1);
    press.start(2, AT, () => true);
    press.release(2);
    mock.timers.tick(LONG_PRESS.LingerMs);

    assert.deepEqual(events, ['shown']);
    assert.equal(press.takeClick(), false);
  });

  it('fires nothing after it is disposed', () => {
    const { press, events } = pressOf();

    press.start(1, AT, () => true);
    press.dispose();
    mock.timers.tick(LONG_PRESS.DelayMs + LONG_PRESS.LingerMs);

    assert.deepEqual(events, []);
  });
});
