import assert from 'node:assert/strict';
import { Agent, createServer, get, type IncomingMessage } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, it } from 'node:test';

import { createGracefulShutdown } from './GracefulShutdown';

const SLOW_RESPONSE_MS = 300;
const IDLE_SWEEP_INTERVAL_MS = 20;

type Reply = { status: number; connection?: string; body: string };

const startServer = async () => {
  const server = createServer((req, res) => {
    if (req.url === '/hang') return;

    const delay = req.url === '/slow' ? SLOW_RESPONSE_MS : 0;

    setTimeout(() => res.end('ok'), delay);
  });

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));

  return { server, port: (server.address() as AddressInfo).port };
};

const request = (port: number, path: string, agent: Agent) =>
  new Promise<Reply>((resolve, reject) => {
    get({ host: '127.0.0.1', port, path, agent }, (res: IncomingMessage) => {
      let body = '';

      res.on('data', (chunk: Buffer) => (body += chunk.toString()));
      res.on('end', () =>
        resolve({
          status: res.statusCode ?? 0,
          connection: res.headers.connection,
          body
        })
      );
    }).on('error', reject);
  });

describe('createGracefulShutdown with a real server', () => {
  const agents: Agent[] = [];

  const keepAliveAgent = () => {
    const agent = new Agent({ keepAlive: true });

    agents.push(agent);

    return agent;
  };

  afterEach(() => agents.splice(0).forEach((agent) => agent.destroy()));

  it('lets an in-flight request finish and closes its keep-alive socket', async () => {
    const { server, port } = await startServer();
    const agent = keepAliveAgent();
    const exits: number[] = [];
    const released: string[] = [];

    await request(port, '/', agent);
    const inFlight = request(port, '/slow', agent);
    await new Promise((resolve) => setTimeout(resolve, 50));

    const startedAt = Date.now();
    await createGracefulShutdown({
      server,
      releaseResources: async () => {
        released.push('released');
      },
      drainTimeoutMs: 5_000,
      deadlineMs: 6_000,
      idleSweepIntervalMs: IDLE_SWEEP_INTERVAL_MS,
      logEntry: () => undefined,
      exit: (code) => exits.push(code)
    })('SIGTERM');

    assert.deepEqual(await inFlight, {
      status: 200,
      connection: 'keep-alive',
      body: 'ok'
    });
    assert.ok(Date.now() - startedAt < 2_000);
    assert.deepEqual(released, ['released']);
    assert.deepEqual(exits, [0]);
  });

  it('answers a request that arrives on a kept-alive socket with Connection: close', async () => {
    const { server, port } = await startServer();
    const agent = keepAliveAgent();
    const exits: number[] = [];

    await request(port, '/', agent);
    const inFlight = request(port, '/slow', agent);
    await new Promise((resolve) => setTimeout(resolve, 50));

    const done = createGracefulShutdown({
      server,
      releaseResources: async () => undefined,
      drainTimeoutMs: 5_000,
      deadlineMs: 6_000,
      idleSweepIntervalMs: 60_000,
      logEntry: () => undefined,
      exit: (code) => exits.push(code)
    })('SIGTERM');

    await inFlight;
    const late = await request(port, '/', agent);
    await done;

    assert.deepEqual(late, { status: 200, connection: 'close', body: 'ok' });
    assert.deepEqual(exits, [0]);
  });

  it('cuts a request that is still running when the drain window ends', async () => {
    const { server, port } = await startServer();
    const exits: number[] = [];

    const hanging = request(port, '/hang', keepAliveAgent());
    await new Promise((resolve) => setTimeout(resolve, 50));

    await createGracefulShutdown({
      server,
      releaseResources: async () => undefined,
      drainTimeoutMs: 200,
      deadlineMs: 2_000,
      idleSweepIntervalMs: IDLE_SWEEP_INTERVAL_MS,
      logEntry: () => undefined,
      exit: (code) => exits.push(code)
    })('SIGTERM');

    await assert.rejects(hanging, { code: 'ECONNRESET' });
    assert.deepEqual(exits, [0]);
  });
});
