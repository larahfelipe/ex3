import type { ErrorRequestHandler } from 'express';

import { Errors } from '@/config/Constants';
import { ApplicationError, UnavailableError } from '@/errors';
import { isDatabaseUnavailable } from '@/infra/database/DatabaseErrors';
import { log, LogSeverities, type LogSink } from '@/infra/observability';

type BodyParserError = Error & { type?: string; status?: number };

const toApplicationError = (e: unknown): ApplicationError => {
  if (e instanceof ApplicationError) return e;

  if (isDatabaseUnavailable(e)) return new UnavailableError();

  const { type, status } = (e ?? {}) as BodyParserError;

  if (type === 'entity.too.large')
    return new ApplicationError(
      Errors.PAYLOAD_TOO_LARGE.message,
      Errors.PAYLOAD_TOO_LARGE.status,
      Errors.PAYLOAD_TOO_LARGE.code
    );

  if (type === 'entity.parse.failed' || status === Errors.VALIDATION.status)
    return new ApplicationError(
      Errors.VALIDATION.message,
      Errors.VALIDATION.status,
      Errors.VALIDATION.code
    );

  return new ApplicationError(
    Errors.INTERNAL.message,
    Errors.INTERNAL.status,
    Errors.INTERNAL.code
  );
};

export const createErrorHandlerMiddleware =
  (logEntry: LogSink = log): ErrorRequestHandler =>
  (e, req, res, next) => {
    if (res.headersSent) {
      next(e);
      return;
    }

    const { status, code, message, details } = toApplicationError(e);

    req.errorCode = code;

    if (isDatabaseUnavailable(e))
      logEntry({
        severity: LogSeverities.ERROR,
        event: 'dependency_unavailable',
        dependency: 'database',
        reason: e.message,
        requestId: req.requestId
      });
    else if (
      !(e instanceof ApplicationError) &&
      status >= Errors.INTERNAL.status
    )
      logEntry({
        severity: LogSeverities.ERROR,
        event: 'request_failed',
        requestId: req.requestId,
        errorName: e instanceof Error ? e.name : 'NonError',
        errorMessage: e instanceof Error ? e.message : String(e),
        stack: e instanceof Error ? e.stack : undefined
      });

    res.status(status).json({ code, message, details });
  };

export const errorHandlerMiddleware = createErrorHandlerMiddleware();
