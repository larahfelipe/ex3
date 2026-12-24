import assert from 'node:assert/strict';
import type { ServerResponse } from 'node:http';
import { afterEach, beforeEach, describe, it, mock } from 'node:test';

import type { LogEntry } from '@/infra/observability';

import {
  createGracefulShutdown,
  type DrainableServer
} from './GracefulShutdown';

const DRAIN_TIMEOUT_MS = 7_000;
const DEADLINE_MS = 9_000;
const IDLE_SWEEP_INTERVAL_MS = 250;

type RequestListener = (req: unknown, res: ServerResponse) => void;

const makeServer = () => {
  const calls: string[] = [];
  const requestListeners: RequestListener[] = [];
  let finishClose: () => void = () => undefined;

  const server = {
    close: (callback: () => void) => {
      calls.push('close');
      finishClose = callback;

      return server;
    },
    closeIdleConnections: () => calls.push('closeIdleConnections'),
    closeAllConnections: () => calls.push('closeAllConnections'),
    prependListener: (event: string, listener: RequestListener) => {
      calls.push(`prependListener:${event}`);
      requestListeners.push(listener);

      return server;
    }
  };

  return {
    server: server as unknown as DrainableServer,
    calls,
    requestListeners,
    finishClose: () => finishClose()
  };
};

const flush = () => new Promise<void>((resolve) => setImmediate(resolve));

const setUp = (
  releaseResources: () => Promise<void> = async () => undefined
) => {
  const fake = makeServer();
  const entries: LogEntry[] = [];
  const exits: number[] = [];
  const released: string[] = [];
  let clock = 1_000;

  const shutdown = createGracefulShutdown({
    server: fake.server,
    releaseResources: async () => {
      released.push('released');
      await releaseResources();
    },
    drainTimeoutMs: DRAIN_TIMEOUT_MS,
    deadlineMs: DEADLINE_MS,
    idleSweepIntervalMs: IDLE_SWEEP_INTERVAL_MS,
    logEntry: (entry) => entries.push(entry),
    exit: (code) => exits.push(code),
    now: () => (clock += 40)
  });

  return { ...fake, entries, exits, released, shutdown };
};

describe('createGracefulShutdown', () => {
  beforeEach(() => mock.timers.enable({ apis: ['setTimeout', 'setInterval'] }));

  afterEach(() => mock.timers.reset());

  it('drains the server, then releases the resources and exits cleanly', async () => {
    const { calls, entries, exits, finishClose, released, shutdown } = setUp();

    const done = shutdown('SIGTERM');

    assert.deepEqual(released, []);
    assert.deepEqual(calls, [
      'prependListener:request',
      'close',
      'closeIdleConnections'
    ]);

    finishClose();
    await done;

    assert.deepEqual(released, ['released']);
    assert.deepEqual(exits, [0]);
    assert.deepEqual(entries, [
      {
        severity: 'INFO',
        event: 'server_shutdown_started',
        signal: 'SIGTERM'
      },
      { severity: 'INFO', event: 'server_shutdown_completed', durationMs: 40 }
    ]);
  });

  it('closes keep-alive sockets as their in-flight requests finish', () => {
    const { calls, shutdown } = setUp();

    void shutdown('SIGTERM');
    mock.timers.tick(IDLE_SWEEP_INTERVAL_MS * 3);

    assert.equal(
      calls.filter((call) => call === 'closeIdleConnections').length,
      4
    );
    assert.equal(calls.includes('closeAllConnections'), false);
  });

  it('asks the clients of requests that arrive while draining to reconnect', () => {
    const { requestListeners, shutdown } = setUp();
    const headers = new Map<string, string>();
    const res = {
      setHeader: (name: string, value: string) => headers.set(name, value)
    } as unknown as ServerResponse;

    void shutdown('SIGTERM');
    requestListeners.forEach((listener) => listener({}, res));

    assert.equal(headers.get('Connection'), 'close');
  });

  it('cuts the connections still open when the drain window ends', async () => {
    const { calls, exits, finishClose, shutdown } = setUp();

    const done = shutdown('SIGTERM');
    mock.timers.tick(DRAIN_TIMEOUT_MS);

    assert.equal(calls.at(-1), 'closeAllConnections');

    finishClose();
    await done;

    assert.deepEqual(exits, [0]);
  });

  it('stops sweeping once the server has closed', async () => {
    const { calls, finishClose, shutdown } = setUp();

    const done = shutdown('SIGTERM');
    finishClose();
    await done;
    const callsAtClose = calls.length;
    mock.timers.tick(DRAIN_TIMEOUT_MS + DEADLINE_MS);

    assert.equal(calls.length, callsAtClose);
  });

  it('runs once however many signals arrive', async () => {
    const { calls, exits, finishClose, shutdown } = setUp();

    const first = shutdown('SIGTERM');
    const second = shutdown('SIGINT');

    assert.equal(first, second);

    finishClose();
    await first;

    assert.equal(calls.filter((call) => call === 'close').length, 1);
    assert.deepEqual(exits, [0]);
  });

  it('exits with a failure when releasing a resource fails', async () => {
    const { entries, exits, finishClose, shutdown } = setUp(async () => {
      throw new Error('Connection terminated');
    });

    const done = shutdown('SIGINT');
    finishClose();
    await done;
    mock.timers.tick(DEADLINE_MS);

    assert.deepEqual(exits, [1]);
    assert.deepEqual(entries.at(-1), {
      severity: 'ERROR',
      event: 'server_shutdown_failed',
      reason: 'Connection terminated'
    });
  });

  it('exits with a failure when the shutdown outlives its deadline', async () => {
    const { entries, exits, finishClose, shutdown } = setUp(
      () => new Promise(() => undefined)
    );

    void shutdown('SIGTERM');
    finishClose();
    await flush();
    mock.timers.tick(DEADLINE_MS - 1);

    assert.deepEqual(exits, []);

    mock.timers.tick(1);

    assert.deepEqual(exits, [1]);
    assert.deepEqual(entries.at(-1), {
      severity: 'ERROR',
      event: 'server_shutdown_failed',
      reason: 'Shutdown did not finish within 9000 ms'
    });
  });
});
