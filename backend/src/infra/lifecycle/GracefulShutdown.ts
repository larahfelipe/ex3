import type { IncomingMessage, Server, ServerResponse } from 'node:http';

import { log, LogSeverities, type LogSink } from '@/infra/observability';

export type DrainableServer = Pick<
  Server,
  'close' | 'closeAllConnections' | 'closeIdleConnections' | 'prependListener'
>;

type ShutdownOptions = {
  server: DrainableServer;
  releaseResources: () => Promise<void>;
  drainTimeoutMs: number;
  deadlineMs: number;
  idleSweepIntervalMs: number;
  logEntry?: LogSink;
  exit?: (code: number) => void;
  now?: () => number;
};

const closeAfterResponse = (_req: IncomingMessage, res: ServerResponse) => {
  res.setHeader('Connection', 'close');
};

/**
 * `server.close()` stops accepting connections but waits for the open ones,
 * and a keep-alive socket that finishes its in-flight response stays open and
 * keeps taking requests. So idle sockets are closed on a short sweep, requests
 * that still arrive are answered with `Connection: close`, and whatever is
 * left when the drain window ends is cut. The deadline bounds the whole
 * sequence below the orchestrator's kill timeout, even if releasing a resource
 * hangs.
 */
export const createGracefulShutdown = ({
  server,
  releaseResources,
  drainTimeoutMs,
  deadlineMs,
  idleSweepIntervalMs,
  logEntry = log,
  exit = (code) => process.exit(code),
  now = Date.now
}: ShutdownOptions) => {
  let shutdown: Promise<void> | undefined;

  const drain = () =>
    new Promise<void>((resolve) => {
      server.prependListener('request', closeAfterResponse);

      const sweep = setInterval(
        () => server.closeIdleConnections(),
        idleSweepIntervalMs
      );
      const cut = setTimeout(
        () => server.closeAllConnections(),
        drainTimeoutMs
      );

      server.close(() => {
        clearInterval(sweep);
        clearTimeout(cut);
        resolve();
      });
      server.closeIdleConnections();
    });

  const run = async (signal: NodeJS.Signals) => {
    const startedAt = now();
    const deadline = setTimeout(() => {
      logEntry({
        severity: LogSeverities.ERROR,
        event: 'server_shutdown_failed',
        reason: `Shutdown did not finish within ${deadlineMs} ms`
      });
      exit(1);
    }, deadlineMs);

    logEntry({
      severity: LogSeverities.INFO,
      event: 'server_shutdown_started',
      signal
    });

    try {
      await drain();
      await releaseResources();
    } catch (e) {
      clearTimeout(deadline);
      logEntry({
        severity: LogSeverities.ERROR,
        event: 'server_shutdown_failed',
        reason: e instanceof Error ? e.message : String(e)
      });
      exit(1);

      return;
    }

    clearTimeout(deadline);
    logEntry({
      severity: LogSeverities.INFO,
      event: 'server_shutdown_completed',
      durationMs: now() - startedAt
    });
    exit(0);
  };

  return (signal: NodeJS.Signals) => {
    shutdown ??= run(signal);

    return shutdown;
  };
};
