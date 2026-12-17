import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { after, describe, it } from 'node:test';
import { pathToFileURL } from 'node:url';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

const VALID_JWT_SECRET = 'a'.repeat(32);
const VALID_DATABASE_URL = 'postgresql://user:pass@localhost:5432/ex3';

const loadEnvsModule = (envs: NodeJS.ProcessEnv) =>
  execFileAsync(
    process.execPath,
    ['--import', 'tsx', '-e', "require('./src/config/Envs');"],
    {
      cwd: process.cwd(),
      env: { PATH: process.env.PATH, NODE_ENV: 'development', ...envs }
    }
  );

const ENVS_MODULE = resolve('src/config/Envs.ts');
const TSCONFIG = resolve('tsconfig.json');
const TSX_LOADER = pathToFileURL(require.resolve('tsx')).href;

const envFileDirectory = mkdtempSync(join(tmpdir(), 'envs-'));

writeFileSync(
  join(envFileDirectory, '.env'),
  [
    `DATABASE_URL=${VALID_DATABASE_URL}`,
    `JWT_SECRET="${VALID_JWT_SECRET}"`,
    'PORT=2222 # from the file'
  ].join('\n')
);

after(() => rmSync(envFileDirectory, { recursive: true, force: true }));

const portWithEnvFile = async (envs: NodeJS.ProcessEnv) => {
  const { stdout } = await execFileAsync(
    process.execPath,
    [
      '--import',
      TSX_LOADER,
      '-e',
      `console.log(require(${JSON.stringify(ENVS_MODULE)}).envs.port);`
    ],
    {
      cwd: envFileDirectory,
      env: { PATH: process.env.PATH, TSX_TSCONFIG_PATH: TSCONFIG, ...envs }
    }
  );

  return stdout.trim();
};

describe('the .env in the working directory', () => {
  it('fills in what the environment leaves out', async () => {
    assert.equal(await portWithEnvFile({ NODE_ENV: 'development' }), '2222');
  });

  it('never replaces what the environment defines', async () => {
    assert.equal(
      await portWithEnvFile({ NODE_ENV: 'development', PORT: '1111' }),
      '1111'
    );
  });

  it('is not read under test', async () => {
    await assert.rejects(
      portWithEnvFile({ NODE_ENV: 'test' }),
      (e: Error & { stderr: string }) => {
        assert.match(e.stderr, /JWT_SECRET/);
        return true;
      }
    );
  });
});

describe('envs startup', () => {
  it('starts up with a valid environment', async () => {
    const { stderr } = await loadEnvsModule({
      DATABASE_URL: VALID_DATABASE_URL,
      JWT_SECRET: VALID_JWT_SECRET
    });

    assert.equal(stderr, '');
  });

  it('fails startup when JWT_SECRET is absent', async () => {
    await assert.rejects(
      loadEnvsModule({ DATABASE_URL: VALID_DATABASE_URL, JWT_SECRET: '' }),
      (e: Error & { stderr: string }) => {
        assert.match(e.stderr, /EnvValidationError/);
        assert.match(e.stderr, /JWT_SECRET/);
        return true;
      }
    );
  });

  it('has no hard-coded JWT secret fallback', async () => {
    await assert.rejects(
      loadEnvsModule({ DATABASE_URL: VALID_DATABASE_URL, JWT_SECRET: '' }),
      (e: Error & { stdout: string }) => {
        assert.equal(e.stdout, '');
        return true;
      }
    );
  });
});
