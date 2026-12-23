import { Prisma } from '@prisma/client';
import { DriverAdapterError } from '@prisma/driver-adapter-utils';
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  isDatabaseUnavailable,
  isForeignKeyConstraintViolation,
  isUniqueConstraintViolation,
  isWriteConflict,
  violatedConstraintOf
} from './DatabaseErrors';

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

describe('isUniqueConstraintViolation', () => {
  it('recognizes a unique index refusing a row, from the typed API or raw SQL', () => {
    [
      knownError('P2002'),
      knownError('P2010', {
        kind: 'UniqueConstraintViolation',
        originalCode: '23505'
      })
    ].forEach((error) =>
      assert.equal(isUniqueConstraintViolation(error), true, error.code)
    );
  });

  it('leaves alone every other failure', () => {
    [
      knownError('P2034'),
      knownError('P2010', { kind: 'TransactionWriteConflict' }),
      knownError('P2010', { kind: 'postgres', originalCode: '23503' }),
      knownError('P2003', { kind: 'UniqueConstraintViolation' }),
      new DriverAdapterError({ kind: 'UniqueConstraintViolation' }),
      new Error('duplicate key value violates unique constraint'),
      undefined
    ].forEach((error) =>
      assert.equal(isUniqueConstraintViolation(error), false, String(error))
    );
  });
});

describe('isForeignKeyConstraintViolation', () => {
  it('recognizes a foreign key refusal, from the typed API or raw SQL', () => {
    [
      knownError('P2003'),
      knownError('P2003', {
        kind: 'ForeignKeyConstraintViolation',
        originalCode: '23503'
      }),
      knownError('P2010', {
        kind: 'ForeignKeyConstraintViolation',
        originalCode: '23503'
      })
    ].forEach((error) =>
      assert.equal(isForeignKeyConstraintViolation(error), true, error.code)
    );
  });

  it('leaves alone every other failure', () => {
    [
      knownError('P2002'),
      knownError('P2034'),
      knownError('P2010', { kind: 'UniqueConstraintViolation' }),
      knownError('P2010', { kind: 'postgres', originalCode: '23505' }),
      new DriverAdapterError({ kind: 'ForeignKeyConstraintViolation' }),
      new Error('violates foreign key constraint'),
      undefined
    ].forEach((error) =>
      assert.equal(isForeignKeyConstraintViolation(error), false, String(error))
    );
  });
});

describe('violatedConstraintOf', () => {
  it('names the constraint the adapter reports', () => {
    assert.equal(
      violatedConstraintOf(
        knownError('P2003', {
          kind: 'ForeignKeyConstraintViolation',
          constraint: { index: 'portfolio_goals_portfolioId_fkey' }
        })
      ),
      'portfolio_goals_portfolioId_fkey'
    );
  });

  it('names nothing when the adapter reports no constraint name', () => {
    [
      knownError('P2003'),
      knownError('P2003', { kind: 'ForeignKeyConstraintViolation' }),
      knownError('P2003', {
        kind: 'ForeignKeyConstraintViolation',
        constraint: { fields: ['portfolioId'] }
      }),
      knownError('P2003', {
        kind: 'ForeignKeyConstraintViolation',
        constraint: null
      })
    ].forEach((error) =>
      assert.equal(violatedConstraintOf(error), undefined, String(error))
    );
  });
});

describe('isWriteConflict', () => {
  it('recognizes a serialization failure, from the typed API, raw SQL or the commit', () => {
    [
      knownError('P2034'),
      knownError('P2010', {
        kind: 'TransactionWriteConflict',
        originalCode: '40001'
      }),
      new DriverAdapterError({ kind: 'TransactionWriteConflict' })
    ].forEach((error) =>
      assert.equal(isWriteConflict(error), true, String(error))
    );
  });

  it('leaves alone every other failure', () => {
    [
      knownError('P2002'),
      knownError('P2010', { kind: 'UniqueConstraintViolation' }),
      knownError('P2010', { kind: 'postgres', originalCode: '40P01' }),
      knownError('P2003', { kind: 'TransactionWriteConflict' }),
      new DriverAdapterError({ kind: 'UniqueConstraintViolation' }),
      new Error('could not serialize access'),
      undefined
    ].forEach((error) =>
      assert.equal(isWriteConflict(error), false, String(error))
    );
  });
});
