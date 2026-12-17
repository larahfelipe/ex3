import { Prisma } from '@prisma/client';
import { DriverAdapterError } from '@prisma/driver-adapter-utils';
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { isDatabaseUnavailable } from './DatabaseErrors';

const CLIENT_VERSION = '7.10.1';

const knownError = (code: string, cause?: Record<string, unknown>) =>
  new Prisma.PrismaClientKnownRequestError('Query failed', {
    code,
    clientVersion: CLIENT_VERSION,
    ...(cause && {
      meta: { driverAdapterError: { name: 'DriverAdapterError', cause } }
    })
  });

describe('isDatabaseUnavailable', () => {
  it('recognizes the codes Prisma gives a connection it could not use', () => {
    ['P1001', 'P1002', 'P1017', 'P2024'].forEach((code) =>
      assert.equal(isDatabaseUnavailable(knownError(code)), true, code)
    );
  });

  it('recognizes a raw query that failed on the connection, not on the SQL', () => {
    assert.equal(
      isDatabaseUnavailable(
        knownError('P2010', { kind: 'DatabaseNotReachable', port: 5432 })
      ),
      true
    );
    assert.equal(
      isDatabaseUnavailable(
        knownError('P2010', { kind: 'postgres', originalCode: '57P01' })
      ),
      true
    );
  });

  it('recognizes an adapter error thrown as is', () => {
    assert.equal(
      isDatabaseUnavailable(
        new DriverAdapterError({ kind: 'TooManyConnections', cause: 'full' })
      ),
      true
    );
  });

  it('recognizes a client that never connected', () => {
    assert.equal(
      isDatabaseUnavailable(
        new Prisma.PrismaClientInitializationError(
          "Can't reach database server",
          CLIENT_VERSION
        )
      ),
      true
    );
  });

  it('leaves alone the failures that a retry does not clear', () => {
    [
      knownError('P2002'),
      knownError('P2010', { kind: 'postgres', originalCode: '42P01' }),
      knownError('P2010', { kind: 'UniqueConstraintViolation' }),
      new DriverAdapterError({ kind: 'TransactionWriteConflict' }),
      new Error('relation "users" does not exist'),
      new Error('Connection terminated'),
      'timeout exceeded when trying to connect',
      undefined
    ].forEach((error) =>
      assert.equal(isDatabaseUnavailable(error), false, String(error))
    );
  });
});
