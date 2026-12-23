import { Prisma } from '@prisma/client';
import type { NextFunction, Request, Response } from 'express';
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  DatabaseMessages,
  Errors,
  MarketDataMessages
} from '@/config/Constants';
import { UnavailableError, ValidationError } from '@/errors';
import type { LogEntry } from '@/infra/observability';

import { createErrorHandlerMiddleware } from './ErrorHandlerMiddleware';

const REQUEST_ID = 'b7c1d2e3-f4a5-4b6c-8d9e-0f1a2b3c4d5e';

const makeRequest = () => ({ requestId: REQUEST_ID }) as Request;

const makeResponse = (headersSent = false) => {
  const sent: Array<Record<'status', number> & Record<'body', unknown>> = [];
  let status = 0;

  const res = {
    headersSent,
    status: (code: number) => {
      status = code;

      return res;
    },
    json: (body: unknown) => {
      sent.push({ status, body });

      return res;
    }
  } as unknown as Response;

  return { res, sent };
};

const run = (e: unknown, response = makeResponse()) => {
  const entries: LogEntry[] = [];
  const req = makeRequest();
  const forwarded: Array<unknown> = [];
  const next = ((error?: unknown) => forwarded.push(error)) as NextFunction;

  createErrorHandlerMiddleware((entry) => entries.push(entry))(
    e,
    req,
    response.res,
    next
  );

  return { entries, forwarded, req, sent: response.sent };
};

describe('errorHandlerMiddleware', () => {
  it('answers an application error with its own status and records the code on the request', () => {
    const { sent, req, entries } = run(
      new ValidationError('Email must be a valid email', [
        { path: 'email', message: 'Email must be a valid email' }
      ])
    );

    assert.deepEqual(sent, [
      {
        status: Errors.VALIDATION.status,
        body: {
          code: Errors.VALIDATION.code,
          message: 'Email must be a valid email',
          details: [{ path: 'email', message: 'Email must be a valid email' }]
        }
      }
    ]);
    assert.equal(req.errorCode, Errors.VALIDATION.code);
    assert.deepEqual(entries, []);
  });

  it('reports an unanticipated failure as a generic internal error and logs it once', () => {
    const driverFailure = new Error('relation "users" does not exist');

    const { sent, entries } = run(driverFailure);

    assert.deepEqual(sent, [
      {
        status: Errors.INTERNAL.status,
        body: {
          code: Errors.INTERNAL.code,
          message: Errors.INTERNAL.message,
          details: []
        }
      }
    ]);
    assert.equal(entries.length, 1);
    assert.partialDeepStrictEqual(entries[0], {
      severity: 'ERROR',
      event: 'request_failed',
      requestId: REQUEST_ID,
      errorName: 'Error',
      errorMessage: 'relation "users" does not exist'
    });
  });

  it('answers an unavailable dependency without logging a failure the dependency reports itself', () => {
    const { sent, req, entries } = run(
      new UnavailableError(MarketDataMessages.UNAVAILABLE)
    );

    assert.deepEqual(sent, [
      {
        status: Errors.UNAVAILABLE.status,
        body: {
          code: Errors.UNAVAILABLE.code,
          message: MarketDataMessages.UNAVAILABLE,
          details: []
        }
      }
    ]);
    assert.equal(req.errorCode, Errors.UNAVAILABLE.code);
    assert.deepEqual(entries, []);
  });

  it('answers a database that gave no connection as unavailable and logs the dependency', () => {
    const { sent, req, entries } = run(
      new Error('timeout exceeded when trying to connect')
    );

    assert.deepEqual(sent, [
      {
        status: Errors.UNAVAILABLE.status,
        body: {
          code: Errors.UNAVAILABLE.code,
          message: Errors.UNAVAILABLE.message,
          details: []
        }
      }
    ]);
    assert.equal(req.errorCode, Errors.UNAVAILABLE.code);
    assert.deepEqual(entries, [
      {
        severity: 'ERROR',
        event: 'dependency_unavailable',
        dependency: 'database',
        reason: 'timeout exceeded when trying to connect',
        requestId: REQUEST_ID
      }
    ]);
  });

  it('answers a foreign key refusal as a conflict and logs the constraint, not a failure', () => {
    const refusal = new Prisma.PrismaClientKnownRequestError(
      'Foreign key constraint violated',
      {
        code: 'P2003',
        clientVersion: '7.10.1',
        meta: {
          driverAdapterError: {
            name: 'DriverAdapterError',
            cause: {
              kind: 'ForeignKeyConstraintViolation',
              originalCode: '23503',
              constraint: { index: 'portfolio_goals_portfolioId_fkey' }
            }
          }
        }
      }
    );

    const { sent, req, entries } = run(refusal);

    assert.deepEqual(sent, [
      {
        status: Errors.CONFLICT.status,
        body: {
          code: Errors.CONFLICT.code,
          message: DatabaseMessages.REFERENCE_CHANGED,
          details: []
        }
      }
    ]);
    assert.equal(req.errorCode, Errors.CONFLICT.code);
    assert.deepEqual(entries, [
      {
        severity: 'WARNING',
        event: 'foreign_key_conflict',
        constraint: 'portfolio_goals_portfolioId_fkey',
        requestId: REQUEST_ID
      }
    ]);
  });

  it('describes a throw that is not an error', () => {
    const { entries } = run('database exploded');

    assert.partialDeepStrictEqual(entries[0], {
      errorName: 'NonError',
      errorMessage: 'database exploded',
      stack: undefined
    });
  });

  it('forwards the failure when the response has already started', () => {
    const response = makeResponse(true);
    const failure = new Error('too late');

    const { sent, forwarded, entries } = run(failure, response);

    assert.deepEqual(sent, []);
    assert.deepEqual(forwarded, [failure]);
    assert.deepEqual(entries, []);
  });
});
