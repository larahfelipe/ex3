import { Prisma } from '@prisma/client';
import { isDriverAdapterError } from '@prisma/driver-adapter-utils';

/** Can't reach, timed out, server closed the connection, pool timed out. */
const UNAVAILABLE_ERROR_CODES = new Set(['P1001', 'P1002', 'P1017', 'P2024']);

const UNAVAILABLE_ADAPTER_KINDS = new Set([
  'ConnectionClosed',
  'DatabaseNotReachable',
  'SocketTimeout',
  'TooManyConnections'
]);

/** admin_shutdown, crash_shutdown, cannot_connect_now: a restart or failover. */
const UNAVAILABLE_SQLSTATES = new Set(['57P01', '57P02', '57P03']);

/**
 * `@prisma/adapter-pg` converts socket and server errors, but rethrows as is
 * the plain errors `pg` and `pg-pool` raise for a connection that times out or
 * drops. Their messages are the only thing telling them apart, so
 * `DatabaseErrors.integration.ts` reproduces each one against the installed
 * versions.
 */
const UNAVAILABLE_DRIVER_MESSAGES = new Set([
  'timeout exceeded when trying to connect',
  'Connection terminated due to connection timeout',
  'Connection terminated unexpectedly',
  'Query read timeout'
]);

type AdapterErrorCause = Partial<Record<'kind' | 'originalCode', unknown>>;

const isUnavailableCause = (cause: AdapterErrorCause | undefined) =>
  (typeof cause?.kind === 'string' &&
    UNAVAILABLE_ADAPTER_KINDS.has(cause.kind)) ||
  (typeof cause?.originalCode === 'string' &&
    UNAVAILABLE_SQLSTATES.has(cause.originalCode));

const adapterErrorCauseOf = (error: Prisma.PrismaClientKnownRequestError) =>
  (
    error.meta as
      { driverAdapterError?: { cause?: AdapterErrorCause } } | undefined
  )?.driverAdapterError?.cause;

/**
 * True when the database could not be reached, gave no connection in time,
 * dropped one or left a query unanswered: a condition of the infrastructure that a retry may clear, not a
 * fault in the request or the code.
 */
export const isDatabaseUnavailable = (error: unknown): error is Error => {
  if (error instanceof Prisma.PrismaClientInitializationError) return true;

  if (error instanceof Prisma.PrismaClientKnownRequestError)
    return (
      UNAVAILABLE_ERROR_CODES.has(error.code) ||
      isUnavailableCause(adapterErrorCauseOf(error))
    );

  if (!(error instanceof Error)) return false;

  if (isDriverAdapterError(error)) return isUnavailableCause(error.cause);

  return UNAVAILABLE_DRIVER_MESSAGES.has(error.message);
};
