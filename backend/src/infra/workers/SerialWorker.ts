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

type SerialWorkerOptions = {
  name: string;
  workerFile: string;
  timeoutMs: number;
  maxHeapMb: number;
  logEntry?: LogSink;
};

const OUT_OF_MEMORY = 'ERR_WORKER_OUT_OF_MEMORY';

const isOutOfMemory = (error: unknown) =>
  error instanceof Error && 'code' in error && error.code === OUT_OF_MEMORY;

/**
 * Runs a CPU-bound task in a worker thread, so it never blocks the event loop.
 * The worker module reads its input from `workerData` and posts one message
 * with its output. One worker runs at a time and the next starts only once the
 * last has exited, so the memory peak is one task's; the others wait their
 * turn. A task past its heap or its time is ended with a `WorkerLimitError`.
 */
export const createSerialWorker = <Input, Output>({
  name,
  workerFile,
  timeoutMs,
  maxHeapMb,
  logEntry = log
}: SerialWorkerOptions) => {
  let turn: Promise<unknown> = Promise.resolve();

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

  return (input: Input) => {
    const run = turn.then(() => runOnce(input));

    turn = run.catch(() => undefined);

    return run;
  };
};
