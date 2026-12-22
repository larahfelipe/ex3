import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, it } from 'node:test';

import type { LogEntry } from '@/infra/observability';

import {
  createSerialWorker,
  WorkerBusyError,
  WorkerLimitError
} from './SerialWorker';

type FixtureInput = Record<'mode', string> &
  Partial<Record<'counters', SharedArrayBuffer>>;

const TIMEOUT_MS = 15_000;
const MAX_HEAP_MB = 256;

const fixtureDirectory = mkdtempSync(join(tmpdir(), 'serial-worker-'));
const FIXTURE_WORKER = join(fixtureDirectory, 'worker.cjs');

writeFileSync(
  FIXTURE_WORKER,
  `const { parentPort, workerData } = require('node:worker_threads');
const { mode, counters } = workerData;

if (mode === 'hang') setInterval(() => undefined, 1_000);
if (mode === 'memory') {
  const kept = [];
  for (;;) kept.push(new Array(100_000).fill(kept.length));
}
if (mode === 'throw') throw new Error('boom');
if (mode === 'exit') process.exit(3);
if (mode === 'count') {
  const shared = new Int32Array(counters);
  const active = Atomics.add(shared, 0, 1) + 1;
  if (active > Atomics.load(shared, 1)) Atomics.store(shared, 1, active);
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 50);
  Atomics.sub(shared, 0, 1);
}
if (mode !== 'hang') parentPort.postMessage({ answered: mode });
`
);

after(() => rmSync(fixtureDirectory, { recursive: true, force: true }));

const makeWorker = ({
  timeoutMs = TIMEOUT_MS,
  maxHeapMb = MAX_HEAP_MB,
  maxPendingPerKey = Number.POSITIVE_INFINITY
} = {}) => {
  const entries: LogEntry[] = [];
  const run = createSerialWorker<FixtureInput, Record<'answered', string>>({
    name: 'fixture',
    workerFile: FIXTURE_WORKER,
    timeoutMs,
    maxHeapMb,
    maxPendingPerKey,
    logEntry: (entry) => entries.push(entry)
  });

  return { run, entries };
};

const limitOf = (limit: string) => (error: unknown) =>
  error instanceof WorkerLimitError && error.limit === limit;

describe('createSerialWorker', () => {
  it('answers with what the worker posts, for the input it was given', async () => {
    const { run, entries } = makeWorker();

    assert.deepEqual(await run({ mode: 'answer' }), { answered: 'answer' });
    assert.deepEqual(entries, []);
  });

  it('runs one worker at a time, starting the next once the last exits', async () => {
    const { run } = makeWorker();
    const counters = new SharedArrayBuffer(8);

    await Promise.all(
      Array.from({ length: 3 }, () => run({ mode: 'count', counters }))
    );

    assert.equal(new Int32Array(counters)[1], 1);
  });

  it('lets the keys with tasks waiting take turns', async () => {
    const { run } = makeWorker();
    const answered: Array<string> = [];
    const task = (mode: string, key: string) =>
      run({ mode }, key).then(({ answered: mode }) => answered.push(mode));

    await Promise.all([
      task('a1', 'a'),
      task('a2', 'a'),
      task('a3', 'a'),
      task('b1', 'b'),
      task('c1', 'c'),
      task('b2', 'b')
    ]);

    assert.deepEqual(answered, ['a1', 'b1', 'c1', 'a2', 'b2', 'a3']);
  });

  it('refuses a task past what its key may hold, not those of other keys', async () => {
    const { run } = makeWorker({ maxPendingPerKey: 2 });
    const held = [run({ mode: 'a1' }, 'a'), run({ mode: 'a2' }, 'a')];

    await assert.rejects(
      run({ mode: 'a3' }, 'a'),
      (error) => error instanceof WorkerBusyError
    );
    assert.deepEqual(await run({ mode: 'b1' }, 'b'), { answered: 'b1' });
    await Promise.all(held);
    assert.deepEqual(await run({ mode: 'a4' }, 'a'), { answered: 'a4' });
  });

  it('frees the place of a key whose task failed', async () => {
    const { run } = makeWorker({ maxPendingPerKey: 1 });

    await assert.rejects(run({ mode: 'throw' }, 'a'), /boom/);
    assert.deepEqual(await run({ mode: 'answer' }, 'a'), {
      answered: 'answer'
    });
  });

  it('ends a worker past its time, logging the limit', async () => {
    const { run, entries } = makeWorker({ timeoutMs: 100 });

    await assert.rejects(run({ mode: 'hang' }), limitOf('time'));
    assert.deepEqual(entries, [
      {
        severity: 'WARNING',
        event: 'worker_aborted',
        worker: 'fixture',
        limit: 'time'
      }
    ]);
  });

  it('ends a worker past its heap, logging the limit', async () => {
    const { run, entries } = makeWorker({ maxHeapMb: 32 });

    await assert.rejects(run({ mode: 'memory' }), limitOf('memory'));
    assert.deepEqual(entries, [
      {
        severity: 'WARNING',
        event: 'worker_aborted',
        worker: 'fixture',
        limit: 'memory'
      }
    ]);
  });

  it('passes on a crash or an exit with no answer, and goes on to the next task', async () => {
    const { run, entries } = makeWorker();
    const outcomes = await Promise.allSettled([
      run({ mode: 'throw' }),
      run({ mode: 'exit' }),
      run({ mode: 'answer' })
    ]);

    assert.deepEqual(
      outcomes.map((outcome) =>
        outcome.status === 'rejected'
          ? (outcome.reason as Error).message
          : outcome.value.answered
      ),
      ['boom', 'The fixture worker exited with 3 unanswered', 'answer']
    );
    assert.deepEqual(entries, []);
  });
});
