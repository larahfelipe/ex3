import { app, envs } from '@/config';
import { ShutdownLimits } from '@/config/Constants';
import { PrismaClient } from '@/infra/database/PrismaClient';
import {
  createFatalErrorHandler,
  createGracefulShutdown
} from '@/infra/lifecycle';
import { log, LogSeverities } from '@/infra/observability';
import { rateLimitStores } from '@/middleware/RateLimitMiddleware';

const SHUTDOWN_SIGNALS = ['SIGTERM', 'SIGINT'] as const;

const releaseResources = async () => {
  rateLimitStores.forEach((store) => store.shutdown());
  await PrismaClient.getInstance().$disconnect();
};

const bootstrap = async () => {
  try {
    const prismaClient = PrismaClient.getInstance();
    await prismaClient.makeConnection();
  } catch (e) {
    log({
      severity: LogSeverities.ERROR,
      event: 'database_unreachable',
      reason: e instanceof Error ? e.message : String(e)
    });
    process.exit(1);
  }

  if (envs.yahooFinanceApiKey === undefined)
    log({
      severity: LogSeverities.WARNING,
      event: 'quote_provider_key_missing'
    });

  if (envs.turnstileSecretKey === undefined)
    log({
      severity: LogSeverities.WARNING,
      event: 'bot_challenge_not_enforced'
    });

  const server = app.listen(envs.port, (error) => {
    if (error) {
      log({
        severity: LogSeverities.ERROR,
        event: 'server_listen_failed',
        port: envs.port,
        reason: error.message
      });
      process.exit(1);
    }

    log({
      severity: LogSeverities.INFO,
      event: 'server_started',
      port: envs.port
    });
  });

  const shutdown = createGracefulShutdown({
    server,
    releaseResources,
    drainTimeoutMs: ShutdownLimits.DRAIN_TIMEOUT_MS,
    deadlineMs: ShutdownLimits.DEADLINE_MS,
    idleSweepIntervalMs: ShutdownLimits.IDLE_SWEEP_INTERVAL_MS
  });

  SHUTDOWN_SIGNALS.forEach((signal) =>
    process.once(signal, (received) => void shutdown(received))
  );
};

process.on('uncaughtException', createFatalErrorHandler());

void bootstrap();
