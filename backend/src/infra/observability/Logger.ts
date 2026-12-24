import { envs } from '@/config/Envs';

export const LogSeverities = {
  INFO: 'INFO',
  WARNING: 'WARNING',
  ERROR: 'ERROR'
} as const;

export type LogSeverity = (typeof LogSeverities)[keyof typeof LogSeverities];

export type LogEvent =
  | { event: 'server_started'; port: number }
  | { event: 'server_listen_failed'; port: number; reason: string }
  | { event: 'server_shutdown_started'; signal: string }
  | { event: 'server_shutdown_completed'; durationMs: number }
  | { event: 'server_shutdown_failed'; reason: string }
  | {
      event: 'process_crashed';
      origin: NodeJS.UncaughtExceptionOrigin;
      reason: string;
      stack?: string;
    }
  | { event: 'database_connected' }
  | { event: 'database_unreachable'; reason: string }
  | { event: 'database_connection_lost'; reason: string }
  | { event: 'quote_provider_key_missing' }
  | { event: 'bot_challenge_not_enforced' }
  | { event: 'bot_challenge_unavailable'; reason: string }
  | {
      event: 'quote_provider_unavailable';
      reason: string;
      limit?: 'rate' | 'quota';
      retryInMs: number;
    }
  | { event: 'quote_provider_request_failed'; reason: string }
  | {
      event: 'economic_series_provider_unavailable';
      series: string;
      reason: string;
    }
  | { event: 'quote_provider_fallback_served'; count: number }
  | { event: 'worker_aborted'; worker: string; limit: 'memory' | 'time' }
  | {
      event: 'valuation_incomplete';
      portfolioId: string;
      heldPositionCount: number;
      valuedPositionCount: number;
      missingQuotes: Array<Record<'symbol' | 'reason', string>>;
      missingRates: Array<Record<'currency' | 'reason', string>>;
    }
  | {
      event: 'dependency_unavailable';
      dependency: 'database';
      reason: string;
      requestId?: string;
    }
  | { event: 'foreign_key_conflict'; constraint?: string; requestId?: string }
  | {
      event: 'rate_limit_store_failed';
      operation: 'decrement' | 'get' | 'increment' | 'reset' | 'sweep';
      reason: string;
    }
  | {
      event: 'http_request';
      requestId: string;
      method: string;
      route: string;
      status: number;
      durationMs: number;
      userId?: string;
      errorCode?: string;
    }
  | {
      event: 'request_failed';
      requestId?: string;
      errorName: string;
      errorMessage: string;
      stack?: string;
    };

export type LogEntry = LogEvent & { severity: LogSeverity };

export type LogSink = (entry: LogEntry) => void;

const CLIENT_ERROR_FLOOR = 400;
const SERVER_ERROR_FLOOR = 500;

export const severityOfStatus = (status: number): LogSeverity => {
  if (status >= SERVER_ERROR_FLOOR) return LogSeverities.ERROR;

  return status >= CLIENT_ERROR_FLOOR
    ? LogSeverities.WARNING
    : LogSeverities.INFO;
};

export const formatLogEntry = (entry: LogEntry, occurredAt: Date) =>
  JSON.stringify({ timestamp: occurredAt.toISOString(), ...entry });

const isSilenced = envs.nodeEnv === 'test';

export const log: LogSink = (entry) => {
  if (isSilenced) return;

  const line = `${formatLogEntry(entry, new Date())}\n`;

  if (entry.severity === LogSeverities.ERROR) process.stderr.write(line);
  else process.stdout.write(line);
};
