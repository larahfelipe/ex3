import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { describe, it } from 'node:test';
import { promisify } from 'node:util';

import type { LogEntry } from '@/infra/observability';

import { createFatalErrorHandler } from './FatalErrors';

const execFileAsync = promisify(execFile);

const VALID_JWT_SECRET = 'a'.repeat(32);
const VALID_DATABASE_URL = 'postgresql://user:pass@localhost:5432/ex3';

const crashWith = (failure: string) =>
  execFileAsync(
    process.execPath,
    [
      '--import',
      'tsx',
      '-e',
      `const { createFatalErrorHandler } = require('./src/infra/lifecycle');
       process.on('uncaughtException', createFatalErrorHandler());
       setImmediate(() => { ${failure} });`
    ],
    {
      cwd: process.cwd(),
      env: {
        PATH: process.env.PATH,
        NODE_ENV: 'development',
        DATABASE_URL: VALID_DATABASE_URL,
        JWT_SECRET: VALID_JWT_SECRET
      }
    }
  ).then(
    () => assert.fail('the process should have crashed'),
    (e: Error & { code: number; stdout: string; stderr: string }) => e
  );

const makeHandler = () => {
  const entries: LogEntry[] = [];
  const exitCodes: number[] = [];
  const handle = createFatalErrorHandler({
    logEntry: (entry) => entries.push(entry),
    exit: (code) => exitCodes.push(code)
  });

  return { entries, exitCodes, handle };
};

describe('createFatalErrorHandler', () => {
  it('logs the crash with its origin, message and stack, then exits with 1', () => {
    const { entries, exitCodes, handle } = makeHandler();
    const error = new Error('boom');

    handle(error, 'unhandledRejection');

    assert.deepEqual(entries, [
      {
        severity: 'ERROR',
        event: 'process_crashed',
        origin: 'unhandledRejection',
        reason: 'boom',
        stack: error.stack
      }
    ]);
    assert.deepEqual(exitCodes, [1]);
  });

  it('describes a thrown value that is not an error, with no stack', () => {
    const { entries, handle } = makeHandler();

    handle('plain string', 'uncaughtException');
    handle(Object.create(null), 'uncaughtException');

    assert.deepEqual(
      entries.map((entry) => 'reason' in entry && entry.reason),
      ["'plain string'", '[Object: null prototype] {}']
    );
    assert.ok(entries.every((entry) => !('stack' in entry)));
  });

  it('still exits when writing the log fails', () => {
    const exitCodes: number[] = [];
    const handle = createFatalErrorHandler({
      logEntry: () => {
        throw new Error('EPIPE');
      },
      exit: (code) => exitCodes.push(code)
    });

    assert.throws(() => handle(new Error('boom'), 'uncaughtException'), {
      message: 'EPIPE'
    });
    assert.deepEqual(exitCodes, [1]);
  });

  describe('in a real process', () => {
    for (const { failure, origin } of [
      { failure: "throw new Error('boom');", origin: 'uncaughtException' },
      {
        failure: "Promise.reject(new Error('boom'));",
        origin: 'unhandledRejection'
      }
    ])
      it(`reports ${origin} as one JSON line on stderr and exits with 1`, async () => {
        const { code, stdout, stderr } = await crashWith(failure);
        const lines = stderr.split('\n').filter(Boolean);

        assert.equal(code, 1);
        assert.equal(stdout, '');
        assert.equal(lines.length, 1);
        assert.deepEqual(
          (({ event, severity, origin: reported, reason }) => ({
            event,
            severity,
            origin: reported,
            reason
          }))(JSON.parse(lines[0])),
          {
            event: 'process_crashed',
            severity: 'ERROR',
            origin,
            reason: 'boom'
          }
        );
      });
  });
});
