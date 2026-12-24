import { inspect } from 'node:util';

import { log, LogSeverities, type LogSink } from '@/infra/observability';

type FatalErrorOptions = {
  logEntry?: LogSink;
  exit?: (code: number) => void;
};

/**
 * Takes over Node's report of an uncaught exception or unhandled rejection, a
 * multi-line stack trace on `stderr`, so the crash reaches the log collector as
 * one structured line like every other event. The process still ends with
 * code 1: its state is unknown, so nothing else runs, not even the graceful
 * shutdown.
 */
export const createFatalErrorHandler =
  ({
    logEntry = log,
    exit = (code) => process.exit(code)
  }: FatalErrorOptions = {}) =>
  (error: unknown, origin: NodeJS.UncaughtExceptionOrigin) => {
    try {
      logEntry({
        severity: LogSeverities.ERROR,
        event: 'process_crashed',
        origin,
        reason: error instanceof Error ? error.message : inspect(error),
        ...(error instanceof Error &&
          error.stack !== undefined && { stack: error.stack })
      });
    } finally {
      exit(1);
    }
  };
