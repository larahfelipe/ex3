import { Worker } from 'node:worker_threads';

import { log, LogSeverities, type LogSink } from '@/infra/observability';

export type WorkerLimit = 'memory' | 'time';

export class WorkerLimitError extends Error {
  readonly limit: WorkerLimit;

  constructor(limit: WorkerLimit) {
    super(`The worker ran past its ${limit} limit`);
    this.limit = limit;
  }
}

/** Refuses a task while its key already has as many as it may hold. */
export class WorkerBusyError extends Error {
  constructor() {
    super('The worker already holds as many tasks as this key may queue');
  }
}

type SerialWorkerOptions = {
  name: string;
  workerFile: string;
  timeoutMs: number;
  maxHeapMb: number;
  /** Tasks a key may have waiting or running; unbounded by default. */
  maxPendingPerKey?: number;
  logEntry?: LogSink;
};

type Task<Input, Output> = {
  input: Input;
  resolve: (output: Output) => void;
  reject: (reason: unknown) => void;
};

const OUT_OF_MEMORY = 'ERR_WORKER_OUT_OF_MEMORY';

const isOutOfMemory = (error: unknown) =>
  error instanceof Error && 'code' in error && error.code === OUT_OF_MEMORY;

/**
 * Runs a CPU-bound task in a worker thread, so it never blocks the event loop.
 * The worker module reads its input from `workerData` and posts one message
 * with its output. One worker runs at a time and the next starts only once the
 * last has exited, so the memory peak is one task's; the others wait their
 * turn. Each task names a key, such as its user, and the keys with tasks
 * waiting take turns, so one key's queue holds up another's by one task at
 * most; a key past `maxPendingPerKey` is refused with a `WorkerBusyError`. A
 * task past its heap or its time is ended with a `WorkerLimitError`.
 */
export const createSerialWorker = <Input, Output>({
  name,
  workerFile,
  timeoutMs,
  maxHeapMb,
  maxPendingPerKey = Number.POSITIVE_INFINITY,
  logEntry = log
}: SerialWorkerOptions) => {
  /** Keys in the order they take turns, each with the tasks it has waiting. */
  const waiting = new Map<string, Array<Task<Input, Output>>>();
  const pendingByKey = new Map<string, number>();
  let running: { key: string; queued: Array<Task<Input, Output>> } | null =
    null;

  const limitReached = (limit: WorkerLimit) => {
    logEntry({
      severity: LogSeverities.WARNING,
      event: 'worker_aborted',
      worker: name,
      limit
    });

    return new WorkerLimitError(limit);
  };

  const runOnce = (input: Input) =>
    new Promise<Output>((resolve, reject) => {
      const worker = new Worker(workerFile, {
        workerData: input,
        resourceLimits: { maxOldGenerationSizeMb: maxHeapMb }
      });
      let settle: (() => void) | undefined;

      const deadline = setTimeout(() => {
        settle ??= () => reject(limitReached('time'));
        void worker.terminate();
      }, timeoutMs);

      worker.once('message', (output: Output) => {
        settle ??= () => resolve(output);
      });
      worker.once('error', (error: unknown) => {
        settle ??= () =>
          reject(
            isOutOfMemory(error)
              ? limitReached('memory')
              : error instanceof Error
                ? error
                : new Error(`The ${name} worker failed`)
          );
      });
      worker.once('exit', (code) => {
        clearTimeout(deadline);
        (
          settle ??
          (() =>
            reject(
              new Error(`The ${name} worker exited with ${code} unanswered`)
            ))
        )();
      });
    });

  const runNext = () => {
    if (running !== null) return;

    const next = waiting.entries().next();

    if (next.done) return;

    const [key, [task, ...queued]] = next.value;

    waiting.delete(key);

    if (task === undefined) return;

    running = { key, queued };

    void runOnce(task.input)
      .then(task.resolve, task.reject)
      .finally(() => {
        const pending = (pendingByKey.get(key) ?? 1) - 1;

        if (pending === 0) pendingByKey.delete(key);
        else pendingByKey.set(key, pending);

        if (running !== null && running.queued.length > 0)
          waiting.set(key, running.queued);

        running = null;
        runNext();
      });
  };

  return (input: Input, key = '') => {
    const pending = pendingByKey.get(key) ?? 0;

    if (pending >= maxPendingPerKey)
      return Promise.reject(new WorkerBusyError());

    pendingByKey.set(key, pending + 1);

    return new Promise<Output>((resolve, reject) => {
      const task = { input, resolve, reject };

      const queue = running?.key === key ? running.queued : waiting.get(key);

      if (queue === undefined) waiting.set(key, [task]);
      else queue.push(task);

      runNext();
    });
  };
};
