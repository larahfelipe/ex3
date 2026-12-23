import assert from 'node:assert/strict';
import { before, describe, it } from 'node:test';

import {
  AssetMessages,
  Errors,
  PortfolioMessages,
  TransactionTypes
} from '@/config';
import { PrismaClient } from '@/infra/database/PrismaClient';
import { apiRequest, bearer, signInWithPortfolio } from '@/test/ApiClient';
import {
  createAsset,
  createInstrument,
  createPortfolio,
  FIXTURE_ASSET_SYMBOL,
  FIXTURE_BASE_CURRENCY,
  FIXTURE_PASSWORD,
  MISSING_UUID
} from '@/test/Fixtures';
import { registerIntegrationHooks } from '@/test/IntegrationHooks';
import { injectWriteFailure } from '@/test/TestDatabase';

const EVENTS_ROUTE = '/v1/transaction-events';
const CREATE_TRANSACTION_ROUTE = '/v1/transaction';

const transactionRoute = (id: string) => `/v1/transaction/${id}`;

const OTHER_SYMBOL = 'ETH';
const RENAMED_SYMBOL = 'BTC2';
const INTRUDER_EMAIL = 'intruder@ex3.app';

const PURCHASE = {
  type: 'BUY',
  quantity: '10.50',
  unitPrice: '25.000',
  fees: '1.5',
  currency: FIXTURE_BASE_CURRENCY,
  executedAt: '2026-01-05T10:00:00-03:00',
  broker: 'XP',
  notes: 'First purchase'
};

const PURCHASE_SNAPSHOT = {
  type: 'BUY',
  quantity: '10.5',
  unitPrice: '25',
  fees: '1.5',
  taxes: '0',
  currency: FIXTURE_BASE_CURRENCY,
  executedAt: '2026-01-05T13:00:00.000Z',
  broker: 'XP',
  notes: 'First purchase'
};

type Caller = Awaited<ReturnType<typeof signInWithPortfolio>>;
type Entry = Partial<Record<keyof typeof PURCHASE, string | null>>;
type ListedEvent = Record<string, unknown> &
  Record<'id' | 'type' | 'createdAt', string>;

const prismaClient = PrismaClient.getInstance();

describe('transaction history', () => {
  let client: Awaited<ReturnType<typeof apiRequest>>;

  registerIntegrationHooks();

  before(async () => {
    client = await apiRequest();
  });

  const openPosition = async (symbol = FIXTURE_ASSET_SYMBOL) => {
    const caller = await signInWithPortfolio();
    await createAsset({ portfolioId: caller.portfolio.id, symbol });

    return caller;
  };

  const record = (
    { accessToken, portfolio }: Caller,
    entry: Entry = {},
    symbol = FIXTURE_ASSET_SYMBOL
  ) =>
    client
      .post(CREATE_TRANSACTION_ROUTE)
      .set(bearer(accessToken))
      .send({
        ...PURCHASE,
        ...entry,
        assetSymbol: symbol,
        portfolioId: portfolio.id
      });

  const recordedId = async (
    caller: Caller,
    entry: Entry = {},
    symbol = FIXTURE_ASSET_SYMBOL
  ) => {
    const res = await record(caller, entry, symbol);

    assert.equal(res.status, 201);

    return res.body.transaction.id as string;
  };

  const edit = ({ accessToken }: Caller, id: string, entry: Entry = {}) =>
    client
      .patch(transactionRoute(id))
      .set(bearer(accessToken))
      .send({ ...PURCHASE, ...entry });

  const remove = ({ accessToken }: Caller, id: string) =>
    client.delete(transactionRoute(id)).set(bearer(accessToken));

  const historyOf = (
    { accessToken, portfolio }: Caller,
    query: Record<string, string | number> = {}
  ) =>
    client
      .get(EVENTS_ROUTE)
      .query({
        portfolioId: portfolio.id,
        symbol: FIXTURE_ASSET_SYMBOL,
        ...query
      })
      .set(bearer(accessToken));

  const eventsOf = async (
    caller: Caller,
    query: Record<string, string | number> = {}
  ): Promise<Array<ListedEvent>> => {
    const res = await historyOf(caller, query);

    assert.equal(res.status, 200);

    return res.body.items;
  };

  const typesOf = async (
    caller: Caller,
    query: Record<string, string | number> = {}
  ) => (await eventsOf(caller, query)).map(({ type }) => type);

  describe('recording', () => {
    it('records a new transaction as it was stored', async () => {
      const caller = await openPosition();
      const id = await recordedId(caller);

      const [event] = await eventsOf(caller);

      assert.deepEqual(Object.keys(event).sort(), [
        'createdAt',
        'id',
        'snapshot',
        'transactionId',
        'type'
      ]);
      assert.equal(event.type, 'CREATED');
      assert.equal(event.transactionId, id);
      assert.deepEqual(event.snapshot, PURCHASE_SNAPSHOT);
      assert.ok(!Number.isNaN(Date.parse(event.createdAt)));
    });

    it('records an edit with the fields it changed and the transaction as it became', async () => {
      const caller = await openPosition();
      const id = await recordedId(caller);

      const res = await edit(caller, id, { unitPrice: '26', broker: null });

      assert.equal(res.status, 200);

      const [edited, created] = await eventsOf(caller);

      assert.equal(created.type, 'CREATED');
      assert.equal(edited.type, 'UPDATED');
      assert.equal(edited.transactionId, id);
      assert.deepEqual(edited.changes, {
        unitPrice: { from: '25', to: '26' },
        broker: { from: 'XP', to: null }
      });
      assert.deepEqual(edited.snapshot, {
        ...PURCHASE_SNAPSHOT,
        unitPrice: '26',
        broker: null
      });
    });

    it('records no edit that changes nothing, however its values are written', async () => {
      const caller = await openPosition();
      const id = await recordedId(caller);

      const res = await edit(caller, id, {
        type: 'buy',
        quantity: '10.5000',
        unitPrice: '25',
        executedAt: '2026-01-05T13:00:00Z'
      });

      assert.equal(res.status, 200);
      assert.deepEqual(await typesOf(caller), ['CREATED']);
    });

    it('records a deletion with the transaction as it was', async () => {
      const caller = await openPosition();
      const id = await recordedId(caller);

      const res = await remove(caller, id);

      assert.equal(res.status, 200);

      const [deleted, created] = await eventsOf(caller);

      assert.equal(deleted.type, 'DELETED');
      assert.equal(deleted.transactionId, id);
      assert.deepEqual(deleted.snapshot, created.snapshot);
      assert.equal(await prismaClient.transaction.count(), 0);
    });

    it('records nothing for a write the ledger refuses', async () => {
      const caller = await openPosition();
      const id = await recordedId(caller, { quantity: '10' });
      await recordedId(caller, { type: 'SELL', quantity: '4' });

      const oversold = await record(caller, { type: 'SELL', quantity: '20' });
      const shrunk = await edit(caller, id, { quantity: '1' });
      const removed = await remove(caller, id);

      for (const res of [oversold, shrunk, removed])
        assert.equal(res.status, Errors.DOMAIN.status);

      assert.deepEqual(await typesOf(caller), ['CREATED', 'CREATED']);
    });

    it('rolls the write back when its event cannot be stored', async (t) => {
      const caller = await openPosition();
      const id = await recordedId(caller, { quantity: '10' });
      injectWriteFailure(t, 'transactionEvent', 'createMany');
      t.mock.method(console, 'error', () => undefined);

      const recorded = await record(caller);
      const edited = await edit(caller, id, { quantity: '12' });
      const removed = await remove(caller, id);

      for (const res of [recorded, edited, removed])
        assert.equal(res.status, Errors.INTERNAL.status);

      const stored = await prismaClient.transaction.findMany({
        select: { id: true, quantity: true }
      });

      assert.deepEqual(
        stored.map(({ id, quantity }) => ({
          id,
          quantity: quantity.toFixed()
        })),
        [{ id, quantity: '10' }]
      );
      const position = await prismaClient.position.findFirstOrThrow({
        where: { portfolioId: caller.portfolio.id }
      });
      assert.equal(position.quantity.toFixed(), '10');
      assert.equal(await prismaClient.transactionEvent.count(), 1);
    });

    it('refuses a stored event whose fields do not match its type', async () => {
      const caller = await openPosition();
      const id = await recordedId(caller);
      const { portfolioId, instrumentId } =
        await prismaClient.transaction.findUniqueOrThrow({ where: { id } });
      const scope = { portfolioId, instrumentId };
      const shapeCheck = /transaction_events_shape_check/;

      await assert.rejects(
        prismaClient.transactionEvent.create({
          data: {
            ...scope,
            type: 'UPDATED',
            transactionId: id,
            snapshot: PURCHASE_SNAPSHOT,
            changes: {}
          }
        }),
        shapeCheck
      );
      await assert.rejects(
        prismaClient.transactionEvent.create({
          data: {
            ...scope,
            type: 'CREATED',
            transactionId: id,
            snapshot: PURCHASE_SNAPSHOT,
            changes: { quantity: { from: '1', to: '2' } }
          }
        }),
        shapeCheck
      );
      await assert.rejects(
        prismaClient.transactionEvent.create({
          data: { ...scope, type: 'IMPORTED', transactionCount: 1 }
        }),
        shapeCheck
      );
      assert.equal(await prismaClient.transactionEvent.count(), 1);
    });
  });

  describe('listing', () => {
    it('lists the newest first, a page at a time', async () => {
      const caller = await openPosition();
      const ids = [];

      for (const quantity of ['1', '2', '3'])
        ids.push(await recordedId(caller, { quantity }));

      const first = await historyOf(caller, { pageSize: 2 });
      const second = await historyOf(caller, { pageSize: 2, page: 2 });

      assert.equal(first.status, 200);
      assert.deepEqual(
        { ...first.body, items: undefined },
        { items: undefined, page: 1, pageSize: 2, total: 3, totalPages: 2 }
      );
      assert.deepEqual(
        [...first.body.items, ...second.body.items].map(
          ({ transactionId }: ListedEvent) => transactionId
        ),
        ids.toReversed()
      );
    });

    it('lists only the requested position of the requested portfolio, matching its symbol in any case', async () => {
      const caller = await openPosition();
      await createAsset({
        portfolioId: caller.portfolio.id,
        symbol: OTHER_SYMBOL
      });
      const other = await createPortfolio(caller.user.id, { name: 'Other' });
      await createAsset({ portfolioId: other.id });
      const held = await recordedId(caller);
      await recordedId(caller, {}, OTHER_SYMBOL);
      await recordedId({ ...caller, portfolio: other });

      const events = await eventsOf(caller, {
        symbol: FIXTURE_ASSET_SYMBOL.toLowerCase()
      });

      assert.deepEqual(
        events.map(({ transactionId }) => transactionId),
        [held]
      );
      assert.deepEqual(await eventsOf(caller, { symbol: 'XRP' }), []);
    });

    it("answers another user's portfolio exactly like one that does not exist", async () => {
      const holder = await openPosition();
      await recordedId(holder);
      const intruder = await signInWithPortfolio(INTRUDER_EMAIL);

      const foreign = await historyOf({
        ...intruder,
        portfolio: holder.portfolio
      });
      const missing = await historyOf(intruder, { portfolioId: MISSING_UUID });

      assert.equal(foreign.status, Errors.NOT_FOUND.status);
      assert.equal(foreign.body.message, PortfolioMessages.NOT_FOUND);
      assert.deepEqual(foreign.body, missing.body);
    });

    it('requires a session', async () => {
      const res = await client
        .get(EVENTS_ROUTE)
        .query({ portfolioId: MISSING_UUID, symbol: FIXTURE_ASSET_SYMBOL });

      assert.equal(res.status, Errors.AUTHENTICATION.status);
    });

    it('requires a portfolio and a symbol', async () => {
      const caller = await openPosition();

      const res = await client
        .get(EVENTS_ROUTE)
        .query({ pageSize: 0 })
        .set(bearer(caller.accessToken));

      assert.equal(res.status, Errors.VALIDATION.status);
      assert.deepEqual(
        res.body.details.map(({ path }: Record<'path', string>) => path).sort(),
        ['pageSize', 'portfolioId', 'symbol']
      );
    });
  });

  describe('the position', () => {
    it('keeps the history with the position when its symbol changes', async () => {
      const caller = await openPosition();
      const id = await recordedId(caller);
      await createInstrument({ symbol: RENAMED_SYMBOL });

      const res = await client
        .patch(`/v1/asset/${FIXTURE_ASSET_SYMBOL}`)
        .set(bearer(caller.accessToken))
        .send({ newSymbol: RENAMED_SYMBOL, portfolioId: caller.portfolio.id });

      assert.equal(res.status, 200);
      assert.equal(res.body.message, AssetMessages.UPDATED);
      assert.deepEqual(
        (await eventsOf(caller, { symbol: RENAMED_SYMBOL })).map(
          ({ transactionId }) => transactionId
        ),
        [id]
      );
      assert.deepEqual(await eventsOf(caller), []);
    });

    it('deletes the history with the position, so the asset added again starts with none', async () => {
      const caller = await openPosition();
      await createAsset({
        portfolioId: caller.portfolio.id,
        symbol: OTHER_SYMBOL
      });
      await recordedId(caller);
      await recordedId(caller, {}, OTHER_SYMBOL);

      const res = await client
        .delete(`/v1/asset/${FIXTURE_ASSET_SYMBOL}`)
        .query({ portfolioId: caller.portfolio.id })
        .set(bearer(caller.accessToken));

      assert.equal(res.status, 200);
      await createAsset({ portfolioId: caller.portfolio.id });
      assert.deepEqual(await eventsOf(caller), []);
      assert.deepEqual(await typesOf(caller, { symbol: OTHER_SYMBOL }), [
        'CREATED'
      ]);
    });

    it('deletes the history with its portfolio, keeping the other portfolios’', async () => {
      const caller = await openPosition();
      const other = await createPortfolio(caller.user.id, { name: 'Other' });
      await createAsset({ portfolioId: other.id });
      await recordedId(caller);
      await recordedId({ ...caller, portfolio: other });

      const res = await client
        .delete('/v1/portfolio')
        .query({ portfolioId: other.id })
        .set(bearer(caller.accessToken));

      assert.equal(res.status, 200);
      assert.equal(await prismaClient.transactionEvent.count(), 1);
      assert.deepEqual(await typesOf(caller), ['CREATED']);
    });

    it('deletes the history with the account', async () => {
      const caller = await openPosition();
      await recordedId(caller);
      const intruder = await signInWithPortfolio(INTRUDER_EMAIL);
      await createAsset({ portfolioId: intruder.portfolio.id });
      await recordedId(intruder);

      const res = await client
        .delete('/v1/user')
        .set(bearer(caller.accessToken))
        .send({ password: FIXTURE_PASSWORD });

      assert.equal(res.status, 200);
      assert.deepEqual(
        await prismaClient.transactionEvent.findMany({
          select: { portfolioId: true }
        }),
        [{ portfolioId: intruder.portfolio.id }]
      );
    });
  });

  it('records an income as it records a trade', async () => {
    const caller = await openPosition();

    for (const type of [TransactionTypes.BUY, TransactionTypes.DIVIDEND])
      await recordedId(caller, { type, quantity: '1' });

    assert.deepEqual(
      (await eventsOf(caller)).map(
        ({ snapshot }) => (snapshot as Record<'type', string>).type
      ),
      [TransactionTypes.DIVIDEND, TransactionTypes.BUY]
    );
  });
});
