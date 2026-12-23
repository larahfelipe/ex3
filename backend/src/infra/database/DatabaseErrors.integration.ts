import { PrismaPg } from '@prisma/adapter-pg';
import { Prisma, PrismaClient } from '@prisma/client';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createServer, type Server, type Socket } from 'node:net';
import { after, describe, it } from 'node:test';

import { envs } from '@/config/Envs';

import {
  isDatabaseUnavailable,
  isForeignKeyConstraintViolation,
  isUniqueConstraintViolation,
  isWriteConflict,
  violatedConstraintOf
} from './DatabaseErrors';

const CONNECTION_TIMEOUT_MS = 300;
const QUERY_TIMEOUT_MS = 200;

const clients: PrismaClient[] = [];
const servers: Server[] = [];

const clientOf = (connectionString: string, queryTimeoutMs?: number) => {
  const client = new PrismaClient({
    adapter: new PrismaPg({
      connectionString,
      max: 1,
      connectionTimeoutMillis: CONNECTION_TIMEOUT_MS,
      ...(queryTimeoutMs !== undefined && { query_timeout: queryTimeoutMs })
    })
  });

  clients.push(client);

  return client;
};

const fakeDatabase = async (onConnection: (socket: Socket) => void) => {
  const sockets = new Set<Socket>();
  const server = createServer((socket) => {
    sockets.add(socket);
    socket.on('close', () => sockets.delete(socket));
    onConnection(socket);
  });

  server.on('close', () => sockets.forEach((socket) => socket.destroy()));
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  servers.push(server);

  const { port } = server.address() as { port: number };

  return `postgresql://user:password@127.0.0.1:${port}/database`;
};

const failureOf = async (operation: Promise<unknown>) => {
  try {
    await operation;
  } catch (e) {
    return e;
  }

  assert.fail('The operation was expected to fail');
};

after(async () => {
  await Promise.all(clients.map((client) => client.$disconnect()));
  servers.forEach((server) => server.close());
});

describe('isDatabaseUnavailable against the installed driver', () => {
  it('recognizes a pool that gives no connection in time', async () => {
    const client = clientOf(envs.dbAccessUrl);
    await client.$executeRaw`SELECT 1`;
    const holder = client.$executeRaw`SELECT pg_sleep(1)`.then(() => undefined);
    await new Promise((resolve) => setTimeout(resolve, 100));

    const query = await failureOf(client.$executeRaw`SELECT 1`);
    const transaction = await failureOf(
      client.$transaction((tx) => tx.$executeRaw`SELECT 1`)
    );
    await holder;

    assert.equal(isDatabaseUnavailable(query), true, String(query));
    assert.equal(isDatabaseUnavailable(transaction), true, String(transaction));
  });

  it('recognizes a server that refuses the connection', async () => {
    const closed = await fakeDatabase(() => undefined);
    servers.at(-1)?.close();
    const client = clientOf(closed);

    const query = await failureOf(client.$executeRaw`SELECT 1`);
    const transaction = await failureOf(
      client.$transaction((tx) => tx.$executeRaw`SELECT 1`)
    );

    assert.equal(isDatabaseUnavailable(query), true, String(query));
    assert.equal(isDatabaseUnavailable(transaction), true, String(transaction));
  });

  it('recognizes a server that never answers the handshake', async () => {
    const client = clientOf(await fakeDatabase(() => undefined));

    const error = await failureOf(client.$executeRaw`SELECT 1`);

    assert.equal(isDatabaseUnavailable(error), true, String(error));
  });

  it('recognizes a server that drops the connection', async () => {
    const client = clientOf(await fakeDatabase((socket) => socket.destroy()));

    const error = await failureOf(client.$executeRaw`SELECT 1`);

    assert.equal(isDatabaseUnavailable(error), true, String(error));
  });

  it('recognizes a connection the server terminates mid-query', async () => {
    const client = clientOf(envs.dbAccessUrl);
    const terminator = clientOf(envs.dbAccessUrl);
    const [{ pid }] = await client.$queryRaw<
      Array<{ pid: number }>
    >`SELECT pg_backend_pid() AS pid`;
    const sleeping = failureOf(client.$executeRaw`SELECT pg_sleep(5)`);
    await new Promise((resolve) => setTimeout(resolve, 100));

    await terminator.$queryRaw`SELECT pg_terminate_backend(${pid})`;
    const error = await sleeping;

    assert.equal(isDatabaseUnavailable(error), true, String(error));
  });

  it('recognizes a query left unanswered, whose connection the pool discards', async () => {
    const client = clientOf(envs.dbAccessUrl, QUERY_TIMEOUT_MS);

    const error = await failureOf(client.$executeRaw`SELECT pg_sleep(2)`);

    assert.equal(isDatabaseUnavailable(error), true, String(error));
    assert.equal(await client.$executeRaw`SELECT 1`, 1);
  });

  /**
   * The adapter hands a transaction's connection back to the pool without the
   * error, so the pool keeps it while it still runs the query and the
   * ROLLBACK queued behind it. The next query to get it times out as well,
   * which discards it.
   */
  it('recognizes a query left unanswered in a transaction, whose connection fails once more', async () => {
    const client = clientOf(envs.dbAccessUrl, QUERY_TIMEOUT_MS);

    const transaction = await failureOf(
      client.$transaction(async (tx) => {
        await tx.$executeRaw`SELECT pg_sleep(2)`;
      })
    );
    const next = await failureOf(client.$executeRaw`SELECT 1`);

    assert.equal(isDatabaseUnavailable(transaction), true, String(transaction));
    assert.equal(isDatabaseUnavailable(next), true, String(next));
    assert.equal(await client.$executeRaw`SELECT 1`, 1);
  });

  it('leaves a failure of the query itself alone', async () => {
    const client = clientOf(envs.dbAccessUrl);

    const error = await failureOf(
      client.$executeRawUnsafe('SELECT * FROM table_that_does_not_exist')
    );

    assert.equal(isDatabaseUnavailable(error), false, String(error));
  });
});

describe('conflict detectors against the installed driver', () => {
  it('recognizes a raw insert that a unique index refuses', async () => {
    const client = clientOf(envs.dbAccessUrl);

    await client.$executeRaw`CREATE TEMP TABLE unique_probe (key text PRIMARY KEY)`;
    await client.$executeRaw`INSERT INTO unique_probe VALUES ('taken')`;

    const error = await failureOf(
      client.$executeRaw`INSERT INTO unique_probe VALUES ('taken')`
    );

    assert.equal(isUniqueConstraintViolation(error), true, String(error));
    assert.equal(isWriteConflict(error), false, String(error));
    assert.equal(isDatabaseUnavailable(error), false, String(error));
  });

  it('recognizes a foreign key refusing a row or a delete, from the typed API or raw SQL, and names it', async () => {
    const client = clientOf(envs.dbAccessUrl);
    const user = await client.user.create({
      data: {
        email: `foreign-key-probe-${randomUUID()}@example.com`,
        password: 'not-a-hash'
      }
    });

    try {
      await client.portfolio.create({
        data: {
          userId: user.id,
          name: 'Probe',
          nameKey: 'probe',
          baseCurrency: 'BRL'
        }
      });

      const failures = [
        await failureOf(
          client.portfolio.create({
            data: {
              userId: randomUUID(),
              name: 'Orphan',
              nameKey: 'orphan',
              baseCurrency: 'BRL'
            }
          })
        ),
        await failureOf(client.user.delete({ where: { id: user.id } })),
        await failureOf(
          client.$executeRaw`INSERT INTO portfolios (id, name, "nameKey", "baseCurrency", "userId", "updatedAt") VALUES (${randomUUID()}, 'Orphan', 'orphan', 'BRL', ${randomUUID()}, now())`
        ),
        await failureOf(
          client.$executeRaw`DELETE FROM users WHERE id = ${user.id}`
        )
      ];

      for (const error of failures) {
        assert.equal(
          isForeignKeyConstraintViolation(error),
          true,
          String(error)
        );
        assert.equal(
          violatedConstraintOf(error as Prisma.PrismaClientKnownRequestError),
          'portfolios_userId_fkey'
        );
        assert.equal(isUniqueConstraintViolation(error), false, String(error));
        assert.equal(isWriteConflict(error), false, String(error));
        assert.equal(isDatabaseUnavailable(error), false, String(error));
      }
    } finally {
      await client.portfolio.deleteMany({ where: { userId: user.id } });
      await client.user.delete({ where: { id: user.id } });
    }
  });

  it('recognizes a raw write that loses a serializable conflict', async () => {
    const setup = clientOf(envs.dbAccessUrl);
    const [winner, loser] = [
      clientOf(envs.dbAccessUrl),
      clientOf(envs.dbAccessUrl)
    ];

    await setup.$executeRaw`DROP TABLE IF EXISTS conflict_probe`;
    await setup.$executeRaw`CREATE TABLE conflict_probe (id int PRIMARY KEY, hits int NOT NULL)`;
    await setup.$executeRaw`INSERT INTO conflict_probe VALUES (1, 0)`;

    try {
      const { promise: hasRead, resolve: markRead } =
        Promise.withResolvers<void>();
      const { promise: hasCommitted, resolve: markCommitted } =
        Promise.withResolvers<void>();
      const losing = loser.$transaction(
        async (transactionClient) => {
          await transactionClient.$queryRaw`SELECT hits FROM conflict_probe WHERE id = 1`;
          markRead();
          await hasCommitted;
          await transactionClient.$executeRaw`UPDATE conflict_probe SET hits = hits + 1 WHERE id = 1`;
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
      );

      await hasRead;
      await winner.$executeRaw`UPDATE conflict_probe SET hits = hits + 1 WHERE id = 1`;
      markCommitted();

      const error = await failureOf(losing);

      assert.equal(isWriteConflict(error), true, String(error));
      assert.equal(isUniqueConstraintViolation(error), false, String(error));
      assert.equal(isDatabaseUnavailable(error), false, String(error));
    } finally {
      await setup.$executeRaw`DROP TABLE IF EXISTS conflict_probe`;
    }
  });
});
