import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient as _PrismaClient, Prisma } from '@prisma/client';

import { DatabaseLimits } from '@/config/Constants';
import { envs } from '@/config/Envs';
import { log, LogSeverities } from '@/infra/observability';

import { isUniqueConstraintViolation, isWriteConflict } from './DatabaseErrors';

const SERIALIZABLE_MAX_ATTEMPTS = 3;

export class PrismaClient extends _PrismaClient {
  private static INSTANCE: PrismaClient;
  private _isConnected: boolean;

  private constructor() {
    super({
      adapter: new PrismaPg(
        {
          connectionString: envs.dbAccessUrl,
          connectionTimeoutMillis: DatabaseLimits.CONNECTION_TIMEOUT_MS,
          query_timeout: DatabaseLimits.QUERY_TIMEOUT_MS
        },
        {
          onPoolError: (error) =>
            log({
              severity: LogSeverities.WARNING,
              event: 'database_connection_lost',
              reason: error.message
            })
        }
      )
    });
    this._isConnected = false;
  }

  static getInstance() {
    if (!PrismaClient.INSTANCE) PrismaClient.INSTANCE = new PrismaClient();

    return PrismaClient.INSTANCE;
  }

  static isUniqueConstraintViolation(
    error: unknown
  ): error is Prisma.PrismaClientKnownRequestError {
    return isUniqueConstraintViolation(error);
  }

  isConnected() {
    return this._isConnected;
  }

  async runSerializable<Result>(
    operation: (transactionClient: Prisma.TransactionClient) => Promise<Result>,
    { timeout }: Partial<Record<'timeout', number>> = {}
  ): Promise<Result> {
    for (let attempt = 1; ; attempt += 1) {
      try {
        return await this.$transaction(operation, {
          isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
          ...(timeout !== undefined && { timeout })
        });
      } catch (error) {
        const isRetryableConflict =
          isWriteConflict(error) && attempt < SERIALIZABLE_MAX_ATTEMPTS;

        if (!isRetryableConflict) throw error;
      }
    }
  }

  async makeConnection() {
    await this.$connect();
    await this.$queryRaw`SELECT 1`;

    this._isConnected = true;
    log({ severity: LogSeverities.INFO, event: 'database_connected' });
  }
}
