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

const UNIQUE_CONSTRAINT_VIOLATION = 'P2002';
const FOREIGN_KEY_CONSTRAINT_VIOLATION = 'P2003';
const TRANSACTION_WRITE_CONFLICT = 'P2034';
/** A raw query failed; the adapter's error says why. */
const RAW_QUERY_FAILED = 'P2010';

const ADAPTER_UNIQUE_CONSTRAINT_VIOLATION = 'UniqueConstraintViolation';
const ADAPTER_FOREIGN_KEY_CONSTRAINT_VIOLATION =
  'ForeignKeyConstraintViolation';
const ADAPTER_WRITE_CONFLICT = 'TransactionWriteConflict';

type AdapterErrorCause = Partial<
  Record<'kind' | 'originalCode' | 'constraint', unknown>
>;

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

const rawQueryFailedWith = (
  error: Prisma.PrismaClientKnownRequestError,
  kind: string
) =>
  error.code === RAW_QUERY_FAILED && adapterErrorCauseOf(error)?.kind === kind;

/** True for a unique index refusing a row, from the typed API or raw SQL. */
export const isUniqueConstraintViolation = (
  error: unknown
): error is Prisma.PrismaClientKnownRequestError =>
  error instanceof Prisma.PrismaClientKnownRequestError &&
  (error.code === UNIQUE_CONSTRAINT_VIOLATION ||
    rawQueryFailedWith(error, ADAPTER_UNIQUE_CONSTRAINT_VIOLATION));

/**
 * True for a foreign key refusing a row whose parent is gone, or the delete of
 * a parent still referenced, from the typed API or raw SQL.
 */
export const isForeignKeyConstraintViolation = (
  error: unknown
): error is Prisma.PrismaClientKnownRequestError =>
  error instanceof Prisma.PrismaClientKnownRequestError &&
  (error.code === FOREIGN_KEY_CONSTRAINT_VIOLATION ||
    rawQueryFailedWith(error, ADAPTER_FOREIGN_KEY_CONSTRAINT_VIOLATION));

export const violatedConstraintOf = (
  error: Prisma.PrismaClientKnownRequestError
) => {
  const constraint = adapterErrorCauseOf(error)?.constraint;

  if (typeof constraint !== 'object' || constraint === null) return undefined;

  const { index } = constraint as Partial<Record<'index', unknown>>;

  return typeof index === 'string' ? index : undefined;
};

/**
 * True when Postgres aborted a transaction that could not be serialized with a
 * concurrent one, from the typed API, raw SQL or the commit itself.
 */
export const isWriteConflict = (error: unknown) => {
  if (error instanceof Prisma.PrismaClientKnownRequestError)
    return (
      error.code === TRANSACTION_WRITE_CONFLICT ||
      rawQueryFailedWith(error, ADAPTER_WRITE_CONFLICT)
    );

  return (
    error instanceof Error &&
    isDriverAdapterError(error) &&
    error.cause.kind === ADAPTER_WRITE_CONFLICT
  );
};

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
