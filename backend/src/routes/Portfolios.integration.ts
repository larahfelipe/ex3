import assert from 'node:assert/strict';
import { before, describe, it, type TestContext } from 'node:test';

import {
  AssetMessages,
  DecimalColumn,
  Errors,
  InstrumentLimits,
  InstrumentMessages,
  InstrumentTypes,
  PortfolioMessages
} from '@/config';
import type { Instrument, Position } from '@/domain/models';
import { violatedConstraintOf } from '@/infra/database/DatabaseErrors';
import { PrismaClient } from '@/infra/database/PrismaClient';
import { YahooFinanceProvider } from '@/infra/market-data';
import {
  apiRequest,
  bearer,
  signInSeeded,
  signInUser,
  signInWithPortfolio
} from '@/test/ApiClient';
import {
  FAKE_MARKET_DATA_SOURCE,
  FakeMarketDataProvider
} from '@/test/FakeMarketDataProvider';
import {
  createAllocationTargets,
  createAsset,
  createInstrument,
  createPortfolio,
  createTransaction,
  createUser,
  FIXTURE_EXECUTED_AT,
  MISSING_UUID
} from '@/test/Fixtures';
import { registerIntegrationHooks } from '@/test/IntegrationHooks';

const PORTFOLIO_ROUTE = '/v1/portfolio';
const PORTFOLIO_ALLOCATION_ROUTE = '/v1/portfolio/allocation';
const ALLOCATION_TARGETS_ROUTE = '/v1/portfolio/allocation/targets';
const ALLOCATION_CONTRIBUTION_ROUTE = '/v1/portfolio/allocation/contribution';
const PORTFOLIO_INCOME_ROUTE = '/v1/portfolio/income';
const PORTFOLIO_OVERVIEW_ROUTE = '/v1/portfolio/overview';
const PORTFOLIO_PERFORMANCE_ROUTE = '/v1/portfolio/performance';
const PORTFOLIO_POSITIONS_ROUTE = '/v1/portfolio/positions';
const positionIndicatorsRoute = (symbol: string) =>
  `${PORTFOLIO_POSITIONS_ROUTE}/${encodeURIComponent(symbol)}/indicators`;
const positionFundamentalsRoute = (symbol: string) =>
  `${PORTFOLIO_POSITIONS_ROUTE}/${encodeURIComponent(symbol)}/fundamentals`;
const PORTFOLIOS_ROUTE = '/v1/portfolios';

const NAME_MAX_LENGTH = 60;
const DESCRIPTION_MAX_LENGTH = 280;
const DEFAULT_PAGE_LIMIT = 10;
const MAX_PAGE_LIMIT = 100;

const OTHER_USER_EMAIL = 'other@ex3.app';

const MISSING_PORTFOLIO_ID = MISSING_UUID;

const FIRST_CREATION_EPOCH_MS = Date.UTC(2026, 0, 1);
const DAY_MS = 24 * 60 * 60 * 1000;

const HELD_PORTFOLIO_NAMES = ['First', 'Second', 'Third'];

const NAME_TAKEN_BODY = {
  code: Errors.CONFLICT.code,
  message: PortfolioMessages.NAME_TAKEN,
  details: [{ path: 'name', message: PortfolioMessages.NAME_TAKEN }]
};

const COLUMN_UNIT = `0.${'0'.repeat(DecimalColumn.SCALE - 1)}1`;

const prismaClient = PrismaClient.getInstance();

const namesOf = (portfolios: ReadonlyArray<{ name: string }>) =>
  portfolios.map(({ name }) => name);

const holdPortfolios = async (userId: string) => {
  for (const [index, name] of [...HELD_PORTFOLIO_NAMES.entries()].reverse())
    await createPortfolio(userId, {
      name,
      createdAt: new Date(FIRST_CREATION_EPOCH_MS + index * DAY_MS)
    });
};

describe('portfolios', () => {
  let client: Awaited<ReturnType<typeof apiRequest>>;

  registerIntegrationHooks();

  before(async () => {
    client = await apiRequest();
  });

  describe('create', () => {
    const requestCreation = (accessToken: string, attributes: object) =>
      client.post(PORTFOLIO_ROUTE).set(bearer(accessToken)).send(attributes);

    it('creates a portfolio for the caller, trimming the name and upper-casing the currency', async () => {
      const { user, accessToken } = await signInUser();

      const res = await requestCreation(accessToken, {
        name: '  Retirement  ',
        baseCurrency: ' usd '
      });

      assert.equal(res.status, 201);
      assert.equal(res.body.message, PortfolioMessages.CREATED);
      assert.equal(res.body.portfolio.name, 'Retirement');
      assert.equal(res.body.portfolio.baseCurrency, 'USD');
      assert.deepEqual(
        await prismaClient.portfolio.findMany({
          select: { id: true, userId: true }
        }),
        [{ id: res.body.portfolio.id, userId: user.id }]
      );
    });

    it('accepts a name of exactly the maximum length', async () => {
      const { accessToken } = await signInUser();

      const res = await requestCreation(accessToken, {
        name: 'P'.repeat(NAME_MAX_LENGTH),
        baseCurrency: 'BRL'
      });

      assert.equal(res.status, 201);
    });

    it('folds each run of whitespace in the name into one space', async () => {
      const { accessToken } = await signInUser();

      const res = await requestCreation(accessToken, {
        name: ' Long \t  term ',
        baseCurrency: 'BRL'
      });

      assert.equal(res.status, 201);
      assert.equal(res.body.portfolio.name, 'Long term');
    });

    it('refuses a name the caller already uses in any letter case or spacing, while another user may take it', async () => {
      const { user, accessToken } = await signInUser();
      const taken = await requestCreation(accessToken, {
        name: 'Long Term',
        baseCurrency: 'BRL'
      });

      assert.equal(taken.status, 201);

      for (const name of ['Long Term', 'long term', '  LONG   term ']) {
        const res = await requestCreation(accessToken, {
          name,
          baseCurrency: 'USD'
        });

        assert.equal(res.status, Errors.CONFLICT.status, name);
        assert.deepEqual(res.body, NAME_TAKEN_BODY);
      }

      assert.equal(
        await prismaClient.portfolio.count({ where: { userId: user.id } }),
        1
      );

      const other = await signInUser(OTHER_USER_EMAIL);
      const res = await requestCreation(other.accessToken, {
        name: 'Long Term',
        baseCurrency: 'BRL'
      });

      assert.equal(res.status, 201);
    });

    it('creates one portfolio of concurrent creations under one name', async () => {
      const { accessToken } = await signInUser();

      const responses = await Promise.all(
        ['Retirement', 'retirement', 'RETIREMENT'].map((name) =>
          requestCreation(accessToken, { name, baseCurrency: 'BRL' })
        )
      );

      assert.deepEqual(responses.map(({ status }) => status).toSorted(), [
        201,
        Errors.CONFLICT.status,
        Errors.CONFLICT.status
      ]);
      assert.equal(await prismaClient.portfolio.count(), 1);
    });

    it('rejects an invalid name or base currency and creates nothing', async () => {
      const { accessToken } = await signInUser();
      const valid = { name: 'Retirement', baseCurrency: 'BRL' };

      for (const attributes of [
        { ...valid, name: undefined },
        { ...valid, name: ' '.repeat(NAME_MAX_LENGTH) },
        { ...valid, name: 'P'.repeat(NAME_MAX_LENGTH + 1) },
        { ...valid, baseCurrency: undefined },
        { ...valid, baseCurrency: 'US' },
        { ...valid, baseCurrency: 'ZZZ' },
        { ...valid, baseCurrency: 986 }
      ]) {
        const res = await requestCreation(accessToken, attributes);

        assert.equal(
          res.status,
          Errors.VALIDATION.status,
          JSON.stringify(attributes)
        );
      }

      assert.equal(await prismaClient.portfolio.count(), 0);
    });

    it('creates a portfolio with its settings, or with closed positions listed and consolidated by default', async () => {
      const { accessToken } = await signInUser();

      const configured = await requestCreation(accessToken, {
        name: 'Children',
        baseCurrency: 'BRL',
        description: '  Savings for the kids  ',
        color: 'teal',
        hideClosedPositions: true,
        includeInConsolidated: false
      });
      const plain = await requestCreation(accessToken, {
        name: 'Retirement',
        baseCurrency: 'BRL'
      });

      assert.equal(configured.status, 201);
      assert.equal(plain.status, 201);
      assert.deepEqual(
        await prismaClient.portfolio.findMany({
          orderBy: { name: 'asc' },
          select: {
            name: true,
            description: true,
            color: true,
            hideClosedPositions: true,
            includeInConsolidated: true
          }
        }),
        [
          {
            name: 'Children',
            description: 'Savings for the kids',
            color: 'teal',
            hideClosedPositions: true,
            includeInConsolidated: false
          },
          {
            name: 'Retirement',
            description: null,
            color: null,
            hideClosedPositions: false,
            includeInConsolidated: true
          }
        ]
      );
      assert.equal(configured.body.portfolio.color, 'teal');
      assert.equal(plain.body.portfolio.includeInConsolidated, true);
    });

    it('rejects an invalid description, colour or setting and creates nothing', async () => {
      const { accessToken } = await signInUser();
      const valid = { name: 'Retirement', baseCurrency: 'BRL' };

      for (const attributes of [
        { ...valid, description: '   ' },
        { ...valid, description: 'd'.repeat(DESCRIPTION_MAX_LENGTH + 1) },
        { ...valid, color: 'red' },
        { ...valid, color: '#ff0000' },
        { ...valid, hideClosedPositions: 'yes' },
        { ...valid, includeInConsolidated: 1 }
      ]) {
        const res = await requestCreation(accessToken, attributes);

        assert.equal(
          res.status,
          Errors.VALIDATION.status,
          JSON.stringify(attributes)
        );
      }

      assert.equal(await prismaClient.portfolio.count(), 0);
    });
  });

  describe('list', () => {
    it('lists only the caller portfolios, in the order they were created', async () => {
      const { user, accessToken } = await signInUser();
      const other = await createUser({ email: OTHER_USER_EMAIL });
      await createPortfolio(other.id);
      await holdPortfolios(user.id);

      const res = await client.get(PORTFOLIOS_ROUTE).set(bearer(accessToken));

      assert.equal(res.status, 200);
      assert.deepEqual(namesOf(res.body.portfolios), HELD_PORTFOLIO_NAMES);
      assert.deepEqual(res.body.pagination, {
        page: 1,
        limit: DEFAULT_PAGE_LIMIT,
        total: HELD_PORTFOLIO_NAMES.length,
        totalPages: 1
      });
    });

    it('splits the listing into disjoint pages that cover all of it, the last one partial', async () => {
      const limit = 2;
      const totalPages = Math.ceil(HELD_PORTFOLIO_NAMES.length / limit);
      const { user, accessToken } = await signInUser();
      await holdPortfolios(user.id);

      const pagedNames = [];

      for (let page = 1; page <= totalPages; page += 1) {
        const res = await client
          .get(PORTFOLIOS_ROUTE)
          .query({ page, limit })
          .set(bearer(accessToken));

        assert.deepEqual(res.body.pagination, {
          page,
          limit,
          total: HELD_PORTFOLIO_NAMES.length,
          totalPages
        });
        pagedNames.push(namesOf(res.body.portfolios));
      }

      assert.deepEqual(pagedNames, [
        HELD_PORTFOLIO_NAMES.slice(0, limit),
        HELD_PORTFOLIO_NAMES.slice(limit)
      ]);
    });

    it('describes a caller without portfolios', async () => {
      const { accessToken } = await signInUser();

      const res = await client.get(PORTFOLIOS_ROUTE).set(bearer(accessToken));

      assert.equal(res.status, 200);
      assert.deepEqual(res.body, {
        pagination: {
          page: 1,
          limit: DEFAULT_PAGE_LIMIT,
          total: 0,
          totalPages: 0
        },
        portfolios: []
      });
    });

    it('rejects a page size outside the bounds', async () => {
      const { accessToken } = await signInUser();

      for (const limit of [0, MAX_PAGE_LIMIT + 1]) {
        const res = await client
          .get(PORTFOLIOS_ROUTE)
          .query({ limit })
          .set(bearer(accessToken));

        assert.equal(res.status, Errors.VALIDATION.status, `${limit}`);
      }
    });
  });

  describe('get', () => {
    const requestPortfolio = (accessToken: string, portfolioId?: string) =>
      client
        .get(PORTFOLIO_ROUTE)
        .query({ portfolioId })
        .set(bearer(accessToken));

    it('returns a portfolio of the caller', async () => {
      const { user, accessToken } = await signInUser();
      const portfolio = await createPortfolio(user.id, {
        name: 'Retirement',
        baseCurrency: 'EUR'
      });

      const res = await requestPortfolio(accessToken, portfolio.id);

      assert.equal(res.status, 200);
      assert.equal(res.body.id, portfolio.id);
      assert.equal(res.body.name, portfolio.name);
      assert.equal(res.body.baseCurrency, portfolio.baseCurrency);
    });

    it("answers another user's portfolio exactly like one that does not exist", async () => {
      const holder = await createUser();
      const foreignPortfolio = await createPortfolio(holder.id);
      const { accessToken } = await signInUser(OTHER_USER_EMAIL);

      const foreign = await requestPortfolio(accessToken, foreignPortfolio.id);
      const missing = await requestPortfolio(accessToken, MISSING_PORTFOLIO_ID);

      assert.equal(foreign.status, Errors.NOT_FOUND.status);
      assert.equal(foreign.body.message, PortfolioMessages.NOT_FOUND);
      assert.deepEqual(foreign.body, missing.body);
    });

    it('rejects a missing or malformed portfolio id', async () => {
      const { accessToken } = await signInUser();

      for (const portfolioId of [undefined, 'not-a-uuid']) {
        const res = await requestPortfolio(accessToken, portfolioId);

        assert.equal(res.status, Errors.VALIDATION.status, `${portfolioId}`);
      }
    });
  });

  describe('update', () => {
    const requestUpdate = (accessToken: string, attributes: object) =>
      client.patch(PORTFOLIO_ROUTE).set(bearer(accessToken)).send(attributes);

    const storedPortfolio = (id: string) =>
      prismaClient.portfolio.findUniqueOrThrow({
        where: { id },
        select: { name: true, baseCurrency: true }
      });

    it('renames a portfolio of the caller and changes the base currency of one without transactions', async () => {
      const { portfolio, accessToken } = await signInWithPortfolio();

      const res = await requestUpdate(accessToken, {
        portfolioId: portfolio.id,
        name: '  Brokerage  ',
        baseCurrency: ' usd '
      });

      assert.equal(res.status, 200);
      assert.equal(res.body.message, PortfolioMessages.UPDATED);
      assert.equal(res.body.portfolio.id, portfolio.id);
      assert.deepEqual(await storedPortfolio(portfolio.id), {
        name: 'Brokerage',
        baseCurrency: 'USD'
      });
    });

    it('keeps the base currency of a portfolio with transactions, while a rename that restates it goes through', async () => {
      const { portfolio, accessToken } = await signInSeeded();

      const locked = await requestUpdate(accessToken, {
        portfolioId: portfolio.id,
        name: 'Renamed',
        baseCurrency: 'USD'
      });

      assert.equal(locked.status, Errors.DOMAIN.status);
      assert.equal(locked.body.code, Errors.DOMAIN.code);
      assert.equal(locked.body.message, PortfolioMessages.BASE_CURRENCY_LOCKED);
      assert.deepEqual(await storedPortfolio(portfolio.id), {
        name: portfolio.name,
        baseCurrency: portfolio.baseCurrency
      });

      const renamed = await requestUpdate(accessToken, {
        portfolioId: portfolio.id,
        name: 'Renamed',
        baseCurrency: portfolio.baseCurrency.toLowerCase()
      });

      assert.equal(renamed.status, 200);
      assert.deepEqual(await storedPortfolio(portfolio.id), {
        name: 'Renamed',
        baseCurrency: portfolio.baseCurrency
      });
    });

    it("refuses another portfolio's name of the caller, while its own name in another letter case and another user's name go through", async () => {
      const { user, portfolio, accessToken } = await signInWithPortfolio();
      const second = await createPortfolio(user.id, { name: 'Second' });
      const holder = await createUser({ email: OTHER_USER_EMAIL });
      const foreign = await createPortfolio(holder.id, { name: 'Foreign' });

      const taken = await requestUpdate(accessToken, {
        portfolioId: portfolio.id,
        name: ' second '
      });

      assert.equal(taken.status, Errors.CONFLICT.status);
      assert.deepEqual(taken.body, NAME_TAKEN_BODY);
      assert.deepEqual(await storedPortfolio(portfolio.id), {
        name: portfolio.name,
        baseCurrency: portfolio.baseCurrency
      });

      const recased = await requestUpdate(accessToken, {
        portfolioId: second.id,
        name: 'SECOND'
      });

      assert.equal(recased.status, 200);
      assert.equal((await storedPortfolio(second.id)).name, 'SECOND');

      const foreignName = await requestUpdate(accessToken, {
        portfolioId: portfolio.id,
        name: foreign.name
      });

      assert.equal(foreignName.status, 200);
      assert.equal((await storedPortfolio(portfolio.id)).name, foreign.name);
    });

    it("answers another user's portfolio exactly like one that does not exist, changing nothing", async () => {
      const holder = await createUser();
      const foreignPortfolio = await createPortfolio(holder.id);
      const { accessToken } = await signInUser(OTHER_USER_EMAIL);

      const foreign = await requestUpdate(accessToken, {
        portfolioId: foreignPortfolio.id,
        name: 'Taken'
      });
      const missing = await requestUpdate(accessToken, {
        portfolioId: MISSING_PORTFOLIO_ID,
        name: 'Taken'
      });

      assert.equal(foreign.status, Errors.NOT_FOUND.status);
      assert.equal(foreign.body.message, PortfolioMessages.NOT_FOUND);
      assert.deepEqual(foreign.body, missing.body);
      assert.deepEqual(await storedPortfolio(foreignPortfolio.id), {
        name: foreignPortfolio.name,
        baseCurrency: foreignPortfolio.baseCurrency
      });
    });

    it('rejects an update without attributes, with an invalid one or without a valid portfolio id, changing nothing', async () => {
      const { portfolio, accessToken } = await signInWithPortfolio();
      const portfolioId = portfolio.id;

      for (const attributes of [
        { portfolioId },
        { portfolioId, name: ' '.repeat(NAME_MAX_LENGTH) },
        { portfolioId, name: 'P'.repeat(NAME_MAX_LENGTH + 1) },
        { portfolioId, baseCurrency: 'ZZZ' },
        { portfolioId, baseCurrency: 986 },
        { name: 'Renamed' },
        { portfolioId: 'not-a-uuid', name: 'Renamed' }
      ]) {
        const res = await requestUpdate(accessToken, attributes);

        assert.equal(
          res.status,
          Errors.VALIDATION.status,
          JSON.stringify(attributes)
        );
      }

      assert.deepEqual(await storedPortfolio(portfolioId), {
        name: portfolio.name,
        baseCurrency: portfolio.baseCurrency
      });
    });

    it('changes each setting on its own, keeping the others, and clears the description with null', async () => {
      const { portfolio, accessToken } = await signInWithPortfolio();
      const storedSettings = () =>
        prismaClient.portfolio.findUniqueOrThrow({
          where: { id: portfolio.id },
          select: {
            name: true,
            description: true,
            color: true,
            hideClosedPositions: true,
            includeInConsolidated: true
          }
        });

      for (const [change, expected] of [
        [
          { description: 'Long term', color: 'violet' },
          {
            description: 'Long term',
            color: 'violet',
            hideClosedPositions: false,
            includeInConsolidated: true
          }
        ],
        [
          { hideClosedPositions: true },
          {
            description: 'Long term',
            color: 'violet',
            hideClosedPositions: true,
            includeInConsolidated: true
          }
        ],
        [
          { includeInConsolidated: false },
          {
            description: 'Long term',
            color: 'violet',
            hideClosedPositions: true,
            includeInConsolidated: false
          }
        ],
        [
          { description: null, color: null },
          {
            description: null,
            color: null,
            hideClosedPositions: true,
            includeInConsolidated: false
          }
        ]
      ] as const) {
        const res = await requestUpdate(accessToken, {
          portfolioId: portfolio.id,
          ...change
        });

        assert.equal(res.status, 200, JSON.stringify(change));
        assert.deepEqual(
          await storedSettings(),
          { name: portfolio.name, ...expected },
          JSON.stringify(change)
        );
      }
    });

    it('rejects an invalid setting, changing nothing', async () => {
      const { portfolio, accessToken } = await signInWithPortfolio();
      const portfolioId = portfolio.id;

      for (const attributes of [
        { portfolioId, description: '' },
        { portfolioId, description: 'd'.repeat(DESCRIPTION_MAX_LENGTH + 1) },
        { portfolioId, color: 'red' },
        { portfolioId, hideClosedPositions: null },
        { portfolioId, includeInConsolidated: 'false' }
      ]) {
        const res = await requestUpdate(accessToken, attributes);

        assert.equal(
          res.status,
          Errors.VALIDATION.status,
          JSON.stringify(attributes)
        );
      }

      assert.deepEqual(
        await prismaClient.portfolio.findUniqueOrThrow({
          where: { id: portfolioId },
          select: {
            description: true,
            color: true,
            hideClosedPositions: true,
            includeInConsolidated: true
          }
        }),
        {
          description: null,
          color: null,
          hideClosedPositions: false,
          includeInConsolidated: true
        }
      );
    });
  });

  describe('delete', () => {
    const requestDeletion = (accessToken: string, portfolioId?: string) =>
      client
        .delete(PORTFOLIO_ROUTE)
        .query({ portfolioId })
        .set(bearer(accessToken));

    const storedLedger = async () => ({
      portfolios: await prismaClient.portfolio.findMany({
        select: { id: true },
        orderBy: { id: 'asc' }
      }),
      positions: await prismaClient.position.findMany({
        select: { portfolioId: true },
        orderBy: { id: 'asc' }
      }),
      transactions: await prismaClient.transaction.findMany({
        select: { portfolioId: true },
        orderBy: { id: 'asc' }
      }),
      targets: await prismaClient.allocationTarget.findMany({
        select: { portfolioId: true },
        orderBy: { portfolioId: 'asc' }
      })
    });

    it('deletes a portfolio of the caller with its positions, transactions and target allocation, keeping the other portfolios and the catalog', async () => {
      const { user, portfolio, asset, accessToken } = await signInSeeded();
      const kept = await createPortfolio(user.id, { name: 'Kept' });
      const keptAsset = await createAsset({
        portfolioId: kept.id,
        symbol: asset.symbol
      });

      await createTransaction(keptAsset);
      await createAllocationTargets(portfolio.id);
      await createAllocationTargets(kept.id);

      const res = await requestDeletion(accessToken, portfolio.id);

      assert.equal(res.status, 200);
      assert.equal(res.body.message, PortfolioMessages.DELETED);
      assert.deepEqual(await storedLedger(), {
        portfolios: [{ id: kept.id }],
        positions: [{ portfolioId: kept.id }],
        transactions: [{ portfolioId: kept.id }],
        targets: [{ portfolioId: kept.id }]
      });
      assert.equal(
        await prismaClient.instrument.count({
          where: { symbol: asset.symbol }
        }),
        1
      );
    });

    it('refuses to delete the last portfolio of the caller, keeping its positions and transactions', async () => {
      const { portfolio, accessToken } = await signInSeeded();
      const before = await storedLedger();

      const res = await requestDeletion(accessToken, portfolio.id);

      assert.equal(res.status, Errors.DOMAIN.status);
      assert.equal(res.body.code, Errors.DOMAIN.code);
      assert.equal(res.body.message, PortfolioMessages.LAST_PORTFOLIO);
      assert.deepEqual(await storedLedger(), before);
    });

    it('keeps one portfolio when the last two are deleted at once', async () => {
      const { user, portfolio, accessToken } = await signInWithPortfolio();
      const second = await createPortfolio(user.id, { name: 'Second' });

      const responses = await Promise.all([
        requestDeletion(accessToken, portfolio.id),
        requestDeletion(accessToken, second.id)
      ]);

      assert.deepEqual(responses.map(({ status }) => status).toSorted(), [
        200,
        Errors.DOMAIN.status
      ]);
      assert.equal(await prismaClient.portfolio.count(), 1);
    });

    it("answers another user's portfolio exactly like one that does not exist, deleting nothing", async () => {
      const { portfolio: foreignPortfolio } = await signInSeeded();
      const { user, accessToken } = await signInUser(OTHER_USER_EMAIL);

      await createPortfolio(user.id);
      await createPortfolio(user.id, { name: 'Second' });

      const before = await storedLedger();

      const foreign = await requestDeletion(accessToken, foreignPortfolio.id);
      const missing = await requestDeletion(accessToken, MISSING_PORTFOLIO_ID);

      assert.equal(foreign.status, Errors.NOT_FOUND.status);
      assert.equal(foreign.body.message, PortfolioMessages.NOT_FOUND);
      assert.deepEqual(foreign.body, missing.body);
      assert.deepEqual(await storedLedger(), before);
    });

    it('rejects a missing or malformed portfolio id', async () => {
      const { accessToken } = await signInWithPortfolio();

      for (const portfolioId of [undefined, 'not-a-uuid']) {
        const res = await requestDeletion(accessToken, portfolioId);

        assert.equal(res.status, Errors.VALIDATION.status, `${portfolioId}`);
      }

      assert.equal(await prismaClient.portfolio.count(), 1);
    });
  });

  describe('main portfolio', () => {
    const requestCreation = (accessToken: string, attributes: object) =>
      client
        .post(PORTFOLIO_ROUTE)
        .set(bearer(accessToken))
        .send({ baseCurrency: 'BRL', ...attributes });

    const requestUpdate = (accessToken: string, attributes: object) =>
      client.patch(PORTFOLIO_ROUTE).set(bearer(accessToken)).send(attributes);

    const requestDeletion = (accessToken: string, portfolioId: string) =>
      client
        .delete(PORTFOLIO_ROUTE)
        .query({ portfolioId })
        .set(bearer(accessToken));

    const storedMainNames = async (userId: string) =>
      namesOf(
        await prismaClient.portfolio.findMany({
          where: { userId, isMain: true },
          select: { name: true }
        })
      );

    const holdMainAmong = async (userId: string, mainName: string) => {
      const created = [];

      for (const [index, name] of HELD_PORTFOLIO_NAMES.entries())
        created.push(
          await createPortfolio(userId, {
            name,
            isMain: name === mainName,
            createdAt: new Date(FIRST_CREATION_EPOCH_MS + index * DAY_MS)
          })
        );

      return created;
    };

    it('makes the first portfolio of an account its main one, and a later one only when asked, taking the role from the previous one', async () => {
      const { user, accessToken } = await signInUser();

      const responses = [
        await requestCreation(accessToken, { name: 'First' }),
        await requestCreation(accessToken, { name: 'Second', isMain: false }),
        await requestCreation(accessToken, { name: 'Third', isMain: true })
      ];

      assert.deepEqual(
        responses.map(({ status, body }) => [status, body.portfolio.isMain]),
        [
          [201, true],
          [201, false],
          [201, true]
        ]
      );
      assert.deepEqual(await storedMainNames(user.id), ['Third']);
    });

    it('keeps the main portfolio when a creation asking for the role fails on a taken name', async () => {
      const { user, accessToken } = await signInUser();

      await requestCreation(accessToken, { name: 'First' });

      const res = await requestCreation(accessToken, {
        name: 'first',
        isMain: true
      });

      assert.equal(res.status, Errors.CONFLICT.status);
      assert.deepEqual(res.body, NAME_TAKEN_BODY);
      assert.deepEqual(await storedMainNames(user.id), ['First']);
    });

    it('lists the main portfolio first, then the others in the order they were created', async () => {
      const { user, accessToken } = await signInUser();
      await holdMainAmong(user.id, 'Second');

      const res = await client.get(PORTFOLIOS_ROUTE).set(bearer(accessToken));

      assert.equal(res.status, 200);
      assert.deepEqual(namesOf(res.body.portfolios), [
        'Second',
        'First',
        'Third'
      ]);
      assert.deepEqual(
        res.body.portfolios.map(
          ({ isMain }: Record<'isMain', boolean>) => isMain
        ),
        [true, false, false]
      );
    });

    it('gives the role to a portfolio, taking it from the previous one, and leaves the main one as it is when asked again', async () => {
      const { user, accessToken } = await signInUser();
      const [, second] = await holdMainAmong(user.id, 'First');

      for (const attempt of ['takes the role', 'already holds it']) {
        const res = await requestUpdate(accessToken, {
          portfolioId: second.id,
          isMain: true
        });

        assert.equal(res.status, 200, attempt);
        assert.equal(res.body.portfolio.isMain, true, attempt);
        assert.deepEqual(await storedMainNames(user.id), ['Second'], attempt);
      }
    });

    it('refuses to take the role from a portfolio without giving it to another, changing nothing', async () => {
      const { user, accessToken } = await signInUser();
      const [first] = await holdMainAmong(user.id, 'First');

      const res = await requestUpdate(accessToken, {
        portfolioId: first.id,
        isMain: false
      });

      assert.equal(res.status, Errors.VALIDATION.status);
      assert.deepEqual(await storedMainNames(user.id), ['First']);
    });

    it("refuses to give the role to another user's portfolio, changing neither account", async () => {
      const { user, accessToken } = await signInUser();
      const other = await createUser({ email: OTHER_USER_EMAIL });
      await holdMainAmong(user.id, 'First');
      const [foreign] = await holdMainAmong(other.id, 'Second');

      const res = await requestUpdate(accessToken, {
        portfolioId: foreign.id,
        isMain: true
      });

      assert.equal(res.status, Errors.NOT_FOUND.status);
      assert.deepEqual(await storedMainNames(user.id), ['First']);
      assert.deepEqual(await storedMainNames(other.id), ['Second']);
    });

    it('keeps one main portfolio when two portfolios take the role at once', async () => {
      const { user, accessToken } = await signInUser();
      const [, second, third] = await holdMainAmong(user.id, 'First');

      const responses = await Promise.all(
        [second, third].map(({ id }) =>
          requestUpdate(accessToken, { portfolioId: id, isMain: true })
        )
      );

      assert.deepEqual(
        responses.map(({ status }) => status),
        [200, 200]
      );

      const mains = await storedMainNames(user.id);

      assert.equal(mains.length, 1);
      assert.ok(['Second', 'Third'].includes(mains[0] ?? ''), mains[0]);
    });

    it('lets the database hold at most one main portfolio per user', async () => {
      const { user } = await signInUser();
      const other = await createUser({ email: OTHER_USER_EMAIL });
      const [, second] = await holdMainAmong(user.id, 'First');

      await createPortfolio(other.id, { isMain: true });

      await assert.rejects(
        prismaClient.portfolio.update({
          where: { id: second.id },
          data: { isMain: true }
        }),
        (error) =>
          PrismaClient.isUniqueConstraintViolation(error) &&
          violatedConstraintOf(error) === 'portfolios_one_main_per_user'
      );
      assert.deepEqual(await storedMainNames(user.id), ['First']);
    });

    it('hands the role to the first remaining portfolio in the listing order when the main one is deleted, and names it', async () => {
      const { user, accessToken } = await signInUser();
      const [first, second] = await holdMainAmong(user.id, 'Second');

      const res = await requestDeletion(accessToken, second.id);

      assert.equal(res.status, 200);
      assert.deepEqual(res.body, {
        message: PortfolioMessages.DELETED,
        newMainPortfolio: { id: first.id, name: 'First' }
      });
      assert.deepEqual(await storedMainNames(user.id), ['First']);
    });

    it('keeps the main portfolio when another one is deleted', async () => {
      const { user, accessToken } = await signInUser();
      const [first] = await holdMainAmong(user.id, 'Second');

      const res = await requestDeletion(accessToken, first.id);

      assert.equal(res.status, 200);
      assert.deepEqual(res.body, {
        message: PortfolioMessages.DELETED,
        newMainPortfolio: null
      });
      assert.deepEqual(await storedMainNames(user.id), ['Second']);
    });
  });

  describe('order', () => {
    const PORTFOLIOS_ORDER_ROUTE = '/v1/portfolios/order';

    const ORDER_MISMATCH_BODY = {
      code: Errors.CONFLICT.code,
      message: PortfolioMessages.ORDER_MISMATCH,
      details: [
        { path: 'portfolioIds', message: PortfolioMessages.ORDER_MISMATCH }
      ]
    };

    const requestOrder = (accessToken: string, portfolioIds: unknown) =>
      client
        .put(PORTFOLIOS_ORDER_ROUTE)
        .set(bearer(accessToken))
        .send({ portfolioIds });

    const holdByApi = async (accessToken: string, names: Array<string>) => {
      const byName = new Map<string, string>();

      for (const name of names) {
        const res = await client
          .post(PORTFOLIO_ROUTE)
          .set(bearer(accessToken))
          .send({ name, baseCurrency: 'BRL' });

        assert.equal(res.status, 201, JSON.stringify(res.body));
        byName.set(name, res.body.portfolio.id);
      }

      return (...ordered: Array<string>) =>
        ordered.map((name) => byName.get(name) ?? MISSING_PORTFOLIO_ID);
    };

    const listedNames = async (accessToken: string) =>
      namesOf(
        (await client.get(PORTFOLIOS_ROUTE).set(bearer(accessToken))).body
          .portfolios
      );

    it('lists the portfolios in the saved order after the main one, and keeps it out of the responses', async () => {
      const { accessToken } = await signInUser();
      const idsOf = await holdByApi(accessToken, ['Main', 'A', 'B', 'C']);

      const res = await requestOrder(accessToken, idsOf('Main', 'C', 'A', 'B'));

      assert.equal(res.status, 200);
      assert.deepEqual(res.body, { message: PortfolioMessages.ORDER_SAVED });

      const listing = await client
        .get(PORTFOLIOS_ROUTE)
        .set(bearer(accessToken));

      assert.deepEqual(namesOf(listing.body.portfolios), [
        'Main',
        'C',
        'A',
        'B'
      ]);
      assert.equal('displayOrder' in listing.body.portfolios[0], false);
    });

    it('keeps the main portfolio first wherever the order puts it, and returns it to its place once another one takes the role', async () => {
      const { accessToken } = await signInUser();
      const idsOf = await holdByApi(accessToken, ['Main', 'A', 'B']);

      await requestOrder(accessToken, idsOf('A', 'B', 'Main'));

      assert.deepEqual(await listedNames(accessToken), ['Main', 'A', 'B']);

      await client
        .patch(PORTFOLIO_ROUTE)
        .set(bearer(accessToken))
        .send({ portfolioId: idsOf('B')[0], isMain: true });

      assert.deepEqual(await listedNames(accessToken), ['B', 'A', 'Main']);
    });

    it('puts a new portfolio at the end of the saved order', async () => {
      const { accessToken } = await signInUser();
      const idsOf = await holdByApi(accessToken, ['Main', 'A', 'B']);

      await requestOrder(accessToken, idsOf('Main', 'B', 'A'));
      await holdByApi(accessToken, ['C']);

      assert.deepEqual(await listedNames(accessToken), ['Main', 'B', 'A', 'C']);
    });

    it('hands the main role to the first portfolio of the saved order when the main one is deleted', async () => {
      const { accessToken } = await signInUser();
      const idsOf = await holdByApi(accessToken, ['Main', 'A', 'B', 'C']);

      await requestOrder(accessToken, idsOf('Main', 'C', 'A', 'B'));

      const [mainId] = idsOf('Main');
      const res = await client
        .delete(PORTFOLIO_ROUTE)
        .query({ portfolioId: mainId })
        .set(bearer(accessToken));

      assert.equal(res.status, 200);
      assert.deepEqual(res.body.newMainPortfolio, {
        id: idsOf('C')[0],
        name: 'C'
      });
      assert.deepEqual(await listedNames(accessToken), ['C', 'A', 'B']);
    });

    it('lists the portfolios of the consolidated view in the saved order', async () => {
      const { accessToken } = await signInUser();
      const idsOf = await holdByApi(accessToken, ['Main', 'A', 'B']);

      await requestOrder(accessToken, idsOf('Main', 'B', 'A'));

      const res = await client
        .get('/v1/portfolios/consolidated')
        .set(bearer(accessToken));

      assert.equal(res.status, 200, JSON.stringify(res.body));
      assert.deepEqual(namesOf(res.body.byPortfolio), ['Main', 'B', 'A']);
    });

    it("refuses an order that leaves out a portfolio or names another user's, changing neither account", async () => {
      const { accessToken } = await signInUser();
      const other = await signInUser(OTHER_USER_EMAIL);
      const idsOf = await holdByApi(accessToken, ['Main', 'A', 'B']);
      const foreignIdsOf = await holdByApi(other.accessToken, ['X', 'Y']);

      for (const portfolioIds of [
        idsOf('Main', 'B'),
        [...idsOf('Main', 'B', 'A'), ...foreignIdsOf('X')],
        [...idsOf('Main', 'B'), ...foreignIdsOf('X')],
        [...idsOf('Main', 'B'), MISSING_PORTFOLIO_ID]
      ]) {
        const res = await requestOrder(accessToken, portfolioIds);

        assert.equal(res.status, Errors.CONFLICT.status);
        assert.deepEqual(res.body, ORDER_MISMATCH_BODY);
      }

      assert.deepEqual(await listedNames(accessToken), ['Main', 'A', 'B']);
      assert.deepEqual(await listedNames(other.accessToken), ['X', 'Y']);
    });

    it('rejects an empty, repeated or malformed order, changing nothing', async () => {
      const { accessToken } = await signInUser();
      const idsOf = await holdByApi(accessToken, ['Main', 'A']);

      for (const portfolioIds of [
        [],
        idsOf('Main', 'A', 'A'),
        ['not-a-uuid', ...idsOf('A')],
        'Main',
        undefined
      ]) {
        const res = await requestOrder(accessToken, portfolioIds);

        assert.equal(
          res.status,
          Errors.VALIDATION.status,
          JSON.stringify(portfolioIds)
        );
      }

      assert.deepEqual(await listedNames(accessToken), ['Main', 'A']);
    });

    it('requires authentication', async () => {
      const res = await client
        .put(PORTFOLIOS_ORDER_ROUTE)
        .send({ portfolioIds: [MISSING_PORTFOLIO_ID] });

      assert.equal(res.status, Errors.AUTHENTICATION.status);
    });
  });

  describe('default benchmark', () => {
    const BENCHMARK_MAX_LENGTH =
      InstrumentLimits.FIXED_INCOME_SYMBOL_MAX_LENGTH;

    const requestCreation = (accessToken: string, attributes: object) =>
      client
        .post(PORTFOLIO_ROUTE)
        .set(bearer(accessToken))
        .send({ baseCurrency: 'BRL', ...attributes });

    const storedBenchmark = async (portfolioId: string) =>
      (
        await prismaClient.portfolio.findUniqueOrThrow({
          where: { id: portfolioId },
          select: { benchmark: true }
        })
      ).benchmark;

    it('stores a benchmark chosen on creation in the performance chart format, and none by default', async () => {
      const { accessToken } = await signInUser();

      const responses = [
        await requestCreation(accessToken, {
          name: 'Income',
          benchmark: 'series:cdi'
        }),
        await requestCreation(accessToken, {
          name: 'Growth',
          benchmark: ' ^bvsp '
        }),
        await requestCreation(accessToken, { name: 'Plain' })
      ];

      assert.deepEqual(
        responses.map(({ status, body }) => [status, body.portfolio.benchmark]),
        [
          [201, 'series:CDI'],
          [201, '^BVSP'],
          [201, null]
        ]
      );

      const [income] = responses;
      const fetched = await client
        .get(PORTFOLIO_ROUTE)
        .query({ portfolioId: income?.body.portfolio.id })
        .set(bearer(accessToken));

      assert.equal(fetched.body.benchmark, 'series:CDI');
    });

    it('changes the benchmark on its own, keeping the other settings, and clears it with null', async () => {
      const { portfolio, accessToken } = await signInWithPortfolio();

      for (const [benchmark, expected] of [
        ['bova11', 'BOVA11'],
        ['series:IPCA', 'series:IPCA'],
        [null, null]
      ] as const) {
        const res = await client
          .patch(PORTFOLIO_ROUTE)
          .set(bearer(accessToken))
          .send({ portfolioId: portfolio.id, benchmark });

        assert.equal(res.status, 200, String(benchmark));
        assert.equal(res.body.portfolio.benchmark, expected);
        assert.equal(await storedBenchmark(portfolio.id), expected);
      }

      assert.deepEqual(
        await prismaClient.portfolio.findUniqueOrThrow({
          where: { id: portfolio.id },
          select: { name: true, hideClosedPositions: true, isMain: true }
        }),
        {
          name: portfolio.name,
          hideClosedPositions: false,
          isMain: portfolio.isMain
        }
      );
    });

    it('rejects an unsupported series, a too long symbol or a blank benchmark, changing nothing', async () => {
      const { portfolio, accessToken } = await signInWithPortfolio();

      await client
        .patch(PORTFOLIO_ROUTE)
        .set(bearer(accessToken))
        .send({ portfolioId: portfolio.id, benchmark: 'IVVB11' });

      for (const benchmark of [
        'series:GOLD',
        'B'.repeat(BENCHMARK_MAX_LENGTH + 1),
        '   ',
        7
      ]) {
        const res = await client
          .patch(PORTFOLIO_ROUTE)
          .set(bearer(accessToken))
          .send({ portfolioId: portfolio.id, benchmark });

        assert.equal(
          res.status,
          Errors.VALIDATION.status,
          JSON.stringify(benchmark)
        );
      }

      assert.equal(await storedBenchmark(portfolio.id), 'IVVB11');
    });

    it('lets the database hold no blank or too long benchmark', async () => {
      const { portfolio } = await signInWithPortfolio();

      for (const benchmark of ['', 'B'.repeat(BENCHMARK_MAX_LENGTH + 1)])
        await assert.rejects(
          prismaClient.portfolio.update({
            where: { id: portfolio.id },
            data: { benchmark }
          }),
          /portfolios_benchmark_check/
        );

      assert.equal(await storedBenchmark(portfolio.id), null);
    });
  });

  const OBSERVED_AT = new Date('2026-09-11T19:55:00.000Z');
  const EARLIER = new Date('2026-09-11T19:50:00.000Z');

  const PETR4 = { symbol: 'PETR4', market: 'B3', currency: 'BRL' };
  const PETR4_POSITION = {
    quantity: '100',
    averageCost: '40',
    investedValue: '4000',
    ledgerCurrency: 'BRL'
  };

  const holdPosition = async (
    portfolioId: string,
    instrument: Pick<Instrument, 'symbol' | 'market' | 'currency'> &
      Partial<Pick<Instrument, 'name' | 'type' | 'sector'>>,
    {
      ledgerCurrency,
      ...stated
    }: Pick<Position, 'quantity' | 'averageCost' | 'investedValue'> &
      Record<'ledgerCurrency', string>
  ) => {
    await createInstrument(instrument);
    const asset = await createAsset({
      portfolioId,
      symbol: instrument.symbol,
      ...stated
    });
    await createTransaction(asset, {
      quantity: stated.quantity,
      unitPrice: stated.averageCost,
      currency: ledgerCurrency
    });
  };

  const quoteFrom = (t: TestContext, provider: FakeMarketDataProvider) => {
    const yahooFinanceProvider = YahooFinanceProvider.getInstance();

    return {
      getQuotes: t.mock.method(
        yahooFinanceProvider,
        'getQuotes',
        (...args: Parameters<YahooFinanceProvider['getQuotes']>) =>
          provider.getQuotes(...args)
      ),
      getExchangeRates: t.mock.method(
        yahooFinanceProvider,
        'getExchangeRates',
        (...args: Parameters<YahooFinanceProvider['getExchangeRates']>) =>
          provider.getExchangeRates(...args)
      )
    };
  };

  const historyFrom = (t: TestContext, provider: FakeMarketDataProvider) => {
    const yahooFinanceProvider = YahooFinanceProvider.getInstance();

    return {
      getHistoricalPrices: t.mock.method(
        yahooFinanceProvider,
        'getHistoricalPrices',
        (...args: Parameters<YahooFinanceProvider['getHistoricalPrices']>) =>
          provider.getHistoricalPrices(...args)
      ),
      getHistoricalExchangeRate: t.mock.method(
        yahooFinanceProvider,
        'getHistoricalExchangeRate',
        (
          ...args: Parameters<YahooFinanceProvider['getHistoricalExchangeRate']>
        ) => provider.getHistoricalExchangeRate(...args)
      )
    };
  };

  describe('overview', () => {
    const requestOverview = (accessToken: string, portfolioId?: string) =>
      client
        .get(PORTFOLIO_OVERVIEW_ROUTE)
        .query({ portfolioId })
        .set(bearer(accessToken));

    it('adds up the positions of the portfolio in its base currency, converted at the exchange rate', async (t) => {
      const { user, accessToken } = await signInUser();
      const portfolio = await createPortfolio(user.id);
      const otherPortfolio = await createPortfolio(user.id, { name: 'Other' });
      await holdPosition(portfolio.id, PETR4, PETR4_POSITION);
      await holdPosition(
        portfolio.id,
        { symbol: 'AAPL', market: 'NASDAQ', currency: 'USD' },
        {
          quantity: '2',
          averageCost: '400',
          investedValue: '800',
          ledgerCurrency: 'USD'
        }
      );
      await holdPosition(
        otherPortfolio.id,
        { symbol: 'VALE3', market: 'B3', currency: 'BRL' },
        {
          quantity: '10',
          averageCost: '60',
          investedValue: '600',
          ledgerCurrency: 'BRL'
        }
      );
      await createInstrument({
        symbol: 'OIBR3',
        market: 'B3',
        currency: 'BRL'
      });
      await createAsset({
        portfolioId: portfolio.id,
        symbol: 'OIBR3',
        quantity: '0',
        averageCost: '0',
        investedValue: '0'
      });
      const { getQuotes, getExchangeRates } = quoteFrom(
        t,
        new FakeMarketDataProvider({
          PETR4: [
            {
              price: '47.11',
              currency: 'BRL',
              timestamp: OBSERVED_AT,
              previousClose: '40'
            }
          ],
          AAPL: [
            {
              price: '229.5',
              currency: 'USD',
              timestamp: OBSERVED_AT,
              previousClose: '225'
            }
          ],
          VALE3: [{ price: '60', currency: 'BRL', timestamp: OBSERVED_AT }],
          USDBRL: [{ price: '5', currency: 'BRL', timestamp: EARLIER }]
        })
      );

      const res = await requestOverview(accessToken, portfolio.id);

      assert.equal(res.status, 200);
      assert.deepEqual(res.body, {
        baseCurrency: 'BRL',
        heldPositionCount: 2,
        totalValue: '7006',
        investedValue: '8000',
        profitLoss: '-994',
        profitLossPercent: '-0.12425',
        dayChange: '756',
        dayChangePercent: '0.12096',
        quotedAt: EARLIER.toISOString(),
        marketData: {
          valuedPositionCount: 2,
          missingQuotes: [],
          missingRates: [],
          isFallback: false,
          isStale: true
        }
      });
      assert.deepEqual(
        getQuotes.mock.calls.map(({ arguments: [instruments] }) =>
          instruments
            .map(({ symbol }) => symbol)
            .toSorted((a, b) => a.localeCompare(b))
        ),
        [['AAPL', 'PETR4']]
      );
      assert.deepEqual(
        getExchangeRates.mock.calls.map(({ arguments: args }) => args),
        [[['USD'], 'BRL']]
      );
    });

    it('leaves out the totals that need a quote the provider could not give', async (t) => {
      const { user, accessToken } = await signInUser();
      const portfolio = await createPortfolio(user.id);
      await holdPosition(portfolio.id, PETR4, PETR4_POSITION);
      quoteFrom(t, new FakeMarketDataProvider({}, { isAvailable: false }));

      const res = await requestOverview(accessToken, portfolio.id);

      assert.equal(res.status, 200);
      assert.deepEqual(res.body, {
        baseCurrency: 'BRL',
        heldPositionCount: 1,
        investedValue: '4000',
        marketData: {
          valuedPositionCount: 0,
          missingQuotes: [{ symbol: 'PETR4', reason: 'unavailable' }],
          missingRates: [],
          isFallback: false,
          isStale: false
        }
      });
    });

    it('describes a portfolio without positions in its base currency, with zero totals', async (t) => {
      const { user, accessToken } = await signInUser();
      const portfolio = await createPortfolio(user.id, { baseCurrency: 'EUR' });
      quoteFrom(t, new FakeMarketDataProvider({}));

      const res = await requestOverview(accessToken, portfolio.id);

      assert.equal(res.status, 200);
      assert.deepEqual(res.body, {
        baseCurrency: 'EUR',
        heldPositionCount: 0,
        totalValue: '0',
        investedValue: '0',
        profitLoss: '0',
        dayChange: '0',
        marketData: {
          valuedPositionCount: 0,
          missingQuotes: [],
          missingRates: [],
          isFallback: false,
          isStale: false
        }
      });
    });

    it("answers another user's portfolio exactly like one that does not exist", async () => {
      const holder = await createUser();
      const foreignPortfolio = await createPortfolio(holder.id);
      await holdPosition(foreignPortfolio.id, PETR4, PETR4_POSITION);
      const { accessToken } = await signInUser(OTHER_USER_EMAIL);

      const foreign = await requestOverview(accessToken, foreignPortfolio.id);
      const missing = await requestOverview(accessToken, MISSING_PORTFOLIO_ID);

      assert.equal(foreign.status, Errors.NOT_FOUND.status);
      assert.equal(foreign.body.message, PortfolioMessages.NOT_FOUND);
      assert.deepEqual(foreign.body, missing.body);
    });

    it('rejects a missing or malformed portfolio id', async () => {
      const { accessToken } = await signInUser();

      for (const portfolioId of [undefined, 'not-a-uuid']) {
        const res = await requestOverview(accessToken, portfolioId);

        assert.equal(res.status, Errors.VALIDATION.status, `${portfolioId}`);
      }
    });
  });

  describe('positions', () => {
    const SEARCH_MAX_LENGTH = 120;

    const NAMED_PETR4 = {
      ...PETR4,
      name: 'Petrobras',
      type: InstrumentTypes.STOCK
    };
    const AAPL = {
      symbol: 'AAPL',
      name: 'Apple',
      type: InstrumentTypes.STOCK,
      market: 'NASDAQ',
      currency: 'USD'
    };
    const OIBR3 = {
      symbol: 'OIBR3',
      name: 'Oi',
      type: InstrumentTypes.STOCK,
      market: 'B3',
      currency: 'BRL'
    };

    const AAPL_ITEM = {
      symbol: 'AAPL',
      name: 'Apple',
      quantity: '2',
      baseCurrency: 'BRL',
      averageCost: '2000',
      marketPrice: '2250',
      marketValue: '4500',
      allocation: '0.45',
      profitLoss: '500',
      profitLossPercent: '0.125'
    };
    const OIBR3_ITEM = {
      symbol: 'OIBR3',
      name: 'Oi',
      quantity: '0',
      baseCurrency: 'BRL',
      averageCost: '0',
      marketPrice: '1.5',
      marketValue: '0',
      allocation: '0',
      profitLoss: '0'
    };
    const PETR4_ITEM = {
      symbol: 'PETR4',
      name: 'Petrobras',
      quantity: '100',
      baseCurrency: 'BRL',
      averageCost: '40',
      marketPrice: '55',
      marketValue: '5500',
      allocation: '0.55',
      profitLoss: '1500',
      profitLossPercent: '0.375'
    };

    const requestPositions = (
      accessToken: string,
      query: Record<string, string | number | undefined>
    ) =>
      client
        .get(PORTFOLIO_POSITIONS_ROUTE)
        .query(query)
        .set(bearer(accessToken));

    const holdListedPositions = async (portfolioId: string) => {
      await holdPosition(portfolioId, NAMED_PETR4, PETR4_POSITION);
      await holdPosition(portfolioId, AAPL, {
        quantity: '2',
        averageCost: '400',
        investedValue: '800',
        ledgerCurrency: 'USD'
      });
      await createInstrument(OIBR3);
      await createAsset({
        portfolioId,
        symbol: OIBR3.symbol,
        quantity: '0',
        averageCost: '0',
        investedValue: '0'
      });
    };

    const pricedMarket = () =>
      new FakeMarketDataProvider({
        PETR4: [{ price: '55', currency: 'BRL', timestamp: OBSERVED_AT }],
        AAPL: [{ price: '450', currency: 'USD', timestamp: OBSERVED_AT }],
        OIBR3: [{ price: '1.5', currency: 'BRL', timestamp: OBSERVED_AT }],
        USDBRL: [{ price: '5', currency: 'BRL', timestamp: OBSERVED_AT }]
      });

    const quotedSymbols = ({
      mock
    }: ReturnType<typeof quoteFrom>['getQuotes']) =>
      mock.calls.map(({ arguments: [instruments] }) =>
        instruments
          .map(({ symbol }) => symbol)
          .toSorted((a, b) => a.localeCompare(b))
      );

    it('lists the positions of the portfolio in symbol order, valued in its base currency', async (t) => {
      const { user, accessToken } = await signInUser();
      const portfolio = await createPortfolio(user.id);
      const otherPortfolio = await createPortfolio(user.id, { name: 'Other' });
      await holdListedPositions(portfolio.id);
      await holdPosition(
        otherPortfolio.id,
        { symbol: 'VALE3', market: 'B3', currency: 'BRL' },
        {
          quantity: '10',
          averageCost: '60',
          investedValue: '600',
          ledgerCurrency: 'BRL'
        }
      );
      const { getQuotes, getExchangeRates } = quoteFrom(t, pricedMarket());

      const res = await requestPositions(accessToken, {
        portfolioId: portfolio.id
      });

      assert.equal(res.status, 200);
      assert.deepEqual(res.body, {
        items: [AAPL_ITEM, OIBR3_ITEM, PETR4_ITEM],
        page: 1,
        pageSize: DEFAULT_PAGE_LIMIT,
        total: 3,
        totalPages: 1,
        statusCounts: { open: 2, closed: 1 }
      });
      assert.deepEqual(quotedSymbols(getQuotes), [['AAPL', 'OIBR3', 'PETR4']]);
      assert.deepEqual(
        getExchangeRates.mock.calls.map(({ arguments: args }) => args),
        [[['USD'], 'BRL']]
      );
    });

    it('pages the positions, quoting besides the listed ones only those with units', async (t) => {
      const { user, accessToken } = await signInUser();
      const portfolio = await createPortfolio(user.id);
      await holdListedPositions(portfolio.id);
      const { getQuotes } = quoteFrom(t, pricedMarket());

      const lastPage = await requestPositions(accessToken, {
        portfolioId: portfolio.id,
        page: 2,
        pageSize: 2
      });
      const beyondLastPage = await requestPositions(accessToken, {
        portfolioId: portfolio.id,
        page: 3,
        pageSize: 2
      });

      assert.equal(lastPage.status, 200);
      assert.deepEqual(lastPage.body, {
        items: [PETR4_ITEM],
        page: 2,
        pageSize: 2,
        total: 3,
        totalPages: 2,
        statusCounts: { open: 2, closed: 1 }
      });
      assert.equal(beyondLastPage.status, 200);
      assert.deepEqual(beyondLastPage.body, {
        items: [],
        page: 3,
        pageSize: 2,
        total: 3,
        totalPages: 2,
        statusCounts: { open: 2, closed: 1 }
      });
      assert.deepEqual(quotedSymbols(getQuotes), [
        ['AAPL', 'PETR4'],
        ['AAPL', 'PETR4']
      ]);
    });

    it('lists the positions in reverse symbol order, quoting besides the listed ones only those with units', async (t) => {
      const { user, accessToken } = await signInUser();
      const portfolio = await createPortfolio(user.id);
      await holdListedPositions(portfolio.id);
      const { getQuotes } = quoteFrom(t, pricedMarket());

      const firstPage = await requestPositions(accessToken, {
        portfolioId: portfolio.id,
        sortOrder: 'desc',
        pageSize: 2
      });
      const lastPage = await requestPositions(accessToken, {
        portfolioId: portfolio.id,
        sortOrder: 'desc',
        page: 2,
        pageSize: 2
      });

      assert.equal(firstPage.status, 200);
      assert.deepEqual(firstPage.body.items, [PETR4_ITEM, OIBR3_ITEM]);
      assert.equal(lastPage.status, 200);
      assert.deepEqual(lastPage.body.items, [AAPL_ITEM]);
      assert.deepEqual(quotedSymbols(getQuotes), [
        ['AAPL', 'OIBR3', 'PETR4'],
        ['AAPL', 'PETR4']
      ]);
    });

    it('sorts the positions by a value in either direction before paging, those without it last, quoting every position that matches', async (t) => {
      const { user, accessToken } = await signInUser();
      const portfolio = await createPortfolio(user.id);
      await holdListedPositions(portfolio.id);
      const { getQuotes } = quoteFrom(t, pricedMarket());

      const byValue = await requestPositions(accessToken, {
        portfolioId: portfolio.id,
        sortBy: 'marketValue',
        sortOrder: 'desc',
        pageSize: 2
      });
      const byReturn = await requestPositions(accessToken, {
        portfolioId: portfolio.id,
        sortBy: 'profitLossPercent'
      });

      assert.equal(byValue.status, 200);
      assert.deepEqual(byValue.body, {
        items: [PETR4_ITEM, AAPL_ITEM],
        page: 1,
        pageSize: 2,
        total: 3,
        totalPages: 2,
        statusCounts: { open: 2, closed: 1 }
      });
      assert.equal(byReturn.status, 200);
      assert.deepEqual(byReturn.body.items, [
        AAPL_ITEM,
        PETR4_ITEM,
        OIBR3_ITEM
      ]);
      assert.deepEqual(quotedSymbols(getQuotes), [
        ['AAPL', 'OIBR3', 'PETR4'],
        ['AAPL', 'OIBR3', 'PETR4']
      ]);
    });

    it('filters the positions by a search, their type and whether they hold units, counting only those that match and, apart from the status, how many are open and closed', async (t) => {
      const { user, accessToken } = await signInUser();
      const portfolio = await createPortfolio(user.id);
      await holdListedPositions(portfolio.id);
      await holdPosition(
        portfolio.id,
        {
          symbol: 'BOVA11',
          name: 'iShares Ibovespa',
          type: InstrumentTypes.ETF,
          market: 'B3',
          currency: 'BRL'
        },
        {
          quantity: '10',
          averageCost: '100',
          investedValue: '1000',
          ledgerCurrency: 'BRL'
        }
      );
      quoteFrom(t, pricedMarket());

      for (const [filter, expected] of [
        [
          { search: 'BRAS' },
          { symbols: ['PETR4'], total: 1, totalPages: 1, open: 1, closed: 0 }
        ],
        [
          { search: 'oi' },
          { symbols: ['OIBR3'], total: 1, totalPages: 1, open: 0, closed: 1 }
        ],
        [
          { type: 'ETF' },
          { symbols: ['BOVA11'], total: 1, totalPages: 1, open: 1, closed: 0 }
        ],
        [
          { type: 'STOCK' },
          {
            symbols: ['AAPL', 'OIBR3', 'PETR4'],
            total: 3,
            totalPages: 1,
            open: 2,
            closed: 1
          }
        ],
        [
          { status: 'open' },
          {
            symbols: ['AAPL', 'BOVA11', 'PETR4'],
            total: 3,
            totalPages: 1,
            open: 3,
            closed: 1
          }
        ],
        [
          { status: 'closed' },
          { symbols: ['OIBR3'], total: 1, totalPages: 1, open: 3, closed: 1 }
        ],
        [
          { type: 'STOCK', status: 'open', pageSize: 1 },
          { symbols: ['AAPL'], total: 2, totalPages: 2, open: 2, closed: 1 }
        ],
        [
          { search: 'VALE' },
          { symbols: [], total: 0, totalPages: 0, open: 0, closed: 0 }
        ]
      ] as const) {
        const res = await requestPositions(accessToken, {
          portfolioId: portfolio.id,
          ...filter
        });

        assert.equal(res.status, 200, JSON.stringify(filter));
        assert.deepEqual(
          {
            symbols: res.body.items.map(
              ({ symbol }: { symbol: string }) => symbol
            ),
            total: res.body.total,
            totalPages: res.body.totalPages,
            ...res.body.statusCounts
          },
          expected,
          JSON.stringify(filter)
        );
      }
    });

    it('counts a position as closed only at exactly zero units, however small the holding', async (t) => {
      const { user, accessToken } = await signInUser();
      const portfolio = await createPortfolio(user.id);
      await holdPosition(portfolio.id, PETR4, {
        quantity: COLUMN_UNIT,
        averageCost: '30',
        investedValue: '0',
        ledgerCurrency: 'BRL'
      });
      await createInstrument(OIBR3);
      await createAsset({
        portfolioId: portfolio.id,
        symbol: OIBR3.symbol,
        quantity: '0',
        averageCost: '0',
        investedValue: '0'
      });
      quoteFrom(t, pricedMarket());

      const listings = await Promise.all(
        (['open', 'closed'] as const).map((status) =>
          requestPositions(accessToken, { portfolioId: portfolio.id, status })
        )
      );

      assert.deepEqual(
        listings.map(({ status, body }) => ({
          status,
          symbols: body.items.map(({ symbol }: { symbol: string }) => symbol),
          statusCounts: body.statusCounts
        })),
        [
          {
            status: 200,
            symbols: ['PETR4'],
            statusCounts: { open: 1, closed: 1 }
          },
          {
            status: 200,
            symbols: ['OIBR3'],
            statusCounts: { open: 1, closed: 1 }
          }
        ]
      );
    });

    it('lists the positions without the values that need a quote the provider could not give', async (t) => {
      const { user, accessToken } = await signInUser();
      const portfolio = await createPortfolio(user.id);
      await holdPosition(portfolio.id, NAMED_PETR4, PETR4_POSITION);
      quoteFrom(t, new FakeMarketDataProvider({}, { isAvailable: false }));

      const res = await requestPositions(accessToken, {
        portfolioId: portfolio.id
      });

      assert.equal(res.status, 200);
      assert.deepEqual(res.body, {
        items: [
          {
            symbol: 'PETR4',
            name: 'Petrobras',
            quantity: '100',
            baseCurrency: 'BRL',
            averageCost: '40'
          }
        ],
        page: 1,
        pageSize: DEFAULT_PAGE_LIMIT,
        total: 1,
        totalPages: 1,
        statusCounts: { open: 1, closed: 0 }
      });
    });

    it('describes a portfolio without positions as an empty page, at the largest page size', async (t) => {
      const { user, accessToken } = await signInUser();
      const portfolio = await createPortfolio(user.id);
      quoteFrom(t, new FakeMarketDataProvider({}));

      const res = await requestPositions(accessToken, {
        portfolioId: portfolio.id,
        pageSize: MAX_PAGE_LIMIT
      });

      assert.equal(res.status, 200);
      assert.deepEqual(res.body, {
        items: [],
        page: 1,
        pageSize: MAX_PAGE_LIMIT,
        total: 0,
        totalPages: 0,
        statusCounts: { open: 0, closed: 0 }
      });
    });

    it("answers another user's portfolio exactly like one that does not exist", async () => {
      const holder = await createUser();
      const foreignPortfolio = await createPortfolio(holder.id);
      await holdPosition(foreignPortfolio.id, PETR4, PETR4_POSITION);
      const { accessToken } = await signInUser(OTHER_USER_EMAIL);

      const foreign = await requestPositions(accessToken, {
        portfolioId: foreignPortfolio.id
      });
      const missing = await requestPositions(accessToken, {
        portfolioId: MISSING_PORTFOLIO_ID
      });

      assert.equal(foreign.status, Errors.NOT_FOUND.status);
      assert.equal(foreign.body.message, PortfolioMessages.NOT_FOUND);
      assert.deepEqual(foreign.body, missing.body);
    });

    it('rejects a missing or malformed portfolio id, page, page size, sort, search, type or status', async () => {
      const { accessToken } = await signInUser();

      for (const query of [
        {},
        { portfolioId: 'not-a-uuid' },
        { portfolioId: MISSING_PORTFOLIO_ID, page: 0 },
        { portfolioId: MISSING_PORTFOLIO_ID, page: 1.5 },
        { portfolioId: MISSING_PORTFOLIO_ID, pageSize: 0 },
        { portfolioId: MISSING_PORTFOLIO_ID, pageSize: MAX_PAGE_LIMIT + 1 },
        { portfolioId: MISSING_PORTFOLIO_ID, sortBy: 'name' },
        { portfolioId: MISSING_PORTFOLIO_ID, sortOrder: 'up' },
        { portfolioId: MISSING_PORTFOLIO_ID, search: ' ' },
        {
          portfolioId: MISSING_PORTFOLIO_ID,
          search: 'A'.repeat(SEARCH_MAX_LENGTH + 1)
        },
        { portfolioId: MISSING_PORTFOLIO_ID, type: 'SHARE' },
        { portfolioId: MISSING_PORTFOLIO_ID, status: 'sold' }
      ]) {
        const res = await requestPositions(accessToken, query);

        assert.equal(
          res.status,
          Errors.VALIDATION.status,
          JSON.stringify(query)
        );
      }
    });

    describe('by symbol', () => {
      const SYMBOL_MAX_LENGTH = InstrumentLimits.FIXED_INCOME_SYMBOL_MAX_LENGTH;

      const AAPL_CATALOG = {
        type: InstrumentTypes.STOCK,
        market: 'NASDAQ',
        currency: 'USD',
        sector: null
      };

      const requestPosition = (
        accessToken: string,
        symbol: string,
        portfolioId?: string
      ) =>
        client
          .get(`${PORTFOLIO_POSITIONS_ROUTE}/${encodeURIComponent(symbol)}`)
          .query({ portfolioId })
          .set(bearer(accessToken));

      it('describes a position of the portfolio valued in its base currency, next to its catalog and the quote it was valued at', async (t) => {
        const { user, accessToken } = await signInUser();
        const portfolio = await createPortfolio(user.id);
        await holdListedPositions(portfolio.id);
        const { getQuotes, getExchangeRates } = quoteFrom(
          t,
          new FakeMarketDataProvider({
            PETR4: [{ price: '55', currency: 'BRL', timestamp: OBSERVED_AT }],
            AAPL: [
              {
                price: '450',
                currency: 'USD',
                timestamp: OBSERVED_AT,
                previousClose: '400'
              }
            ],
            USDBRL: [{ price: '5', currency: 'BRL', timestamp: OBSERVED_AT }]
          })
        );

        const res = await requestPosition(accessToken, 'aapl', portfolio.id);

        assert.equal(res.status, 200);
        assert.deepEqual(res.body, {
          ...AAPL_ITEM,
          ...AAPL_CATALOG,
          quote: {
            price: '450',
            currency: 'USD',
            timestamp: OBSERVED_AT.toISOString(),
            previousClose: '400',
            dayChange: '50',
            dayChangePercent: '0.125'
          }
        });
        assert.deepEqual(quotedSymbols(getQuotes), [['AAPL', 'PETR4']]);
        assert.deepEqual(
          getExchangeRates.mock.calls.map(({ arguments: args }) => args),
          [[['USD'], 'BRL']]
        );
      });

      it('describes a position without units, quoting it besides those with units', async (t) => {
        const { user, accessToken } = await signInUser();
        const portfolio = await createPortfolio(user.id);
        await holdListedPositions(portfolio.id);
        const { getQuotes } = quoteFrom(t, pricedMarket());

        const res = await requestPosition(accessToken, 'OIBR3', portfolio.id);

        assert.equal(res.status, 200);
        assert.deepEqual(res.body, {
          ...OIBR3_ITEM,
          type: InstrumentTypes.STOCK,
          market: 'B3',
          currency: 'BRL',
          sector: null,
          quote: {
            price: '1.5',
            currency: 'BRL',
            timestamp: OBSERVED_AT.toISOString()
          }
        });
        assert.deepEqual(quotedSymbols(getQuotes), [
          ['AAPL', 'OIBR3', 'PETR4']
        ]);
      });

      it('describes the position without the quote and the values that need one the provider could not give', async (t) => {
        const { user, accessToken } = await signInUser();
        const portfolio = await createPortfolio(user.id);
        await holdListedPositions(portfolio.id);
        quoteFrom(t, new FakeMarketDataProvider({}, { isAvailable: false }));

        const res = await requestPosition(accessToken, 'AAPL', portfolio.id);

        assert.equal(res.status, 200);
        assert.deepEqual(res.body, {
          symbol: 'AAPL',
          name: 'Apple',
          quantity: '2',
          baseCurrency: 'BRL',
          ...AAPL_CATALOG
        });
      });

      it('refuses a symbol the portfolio does not hold, even one another portfolio of the caller holds', async (t) => {
        const { user, accessToken } = await signInUser();
        const portfolio = await createPortfolio(user.id);
        const otherPortfolio = await createPortfolio(user.id, {
          name: 'Other'
        });
        await holdPosition(portfolio.id, NAMED_PETR4, PETR4_POSITION);
        await holdPosition(otherPortfolio.id, AAPL, {
          quantity: '2',
          averageCost: '400',
          investedValue: '800',
          ledgerCurrency: 'USD'
        });
        const { getQuotes } = quoteFrom(t, pricedMarket());

        for (const symbol of ['AAPL', 'NONE']) {
          const res = await requestPosition(accessToken, symbol, portfolio.id);

          assert.equal(res.status, Errors.NOT_FOUND.status, symbol);
          assert.equal(res.body.message, AssetMessages.NOT_FOUND);
        }
        assert.equal(getQuotes.mock.callCount(), 0);
      });

      it('answers small values in plain decimal notation, without an exponent', async (t) => {
        const { user, accessToken } = await signInUser();
        const portfolio = await createPortfolio(user.id);
        await holdPosition(portfolio.id, PETR4, {
          quantity: COLUMN_UNIT,
          averageCost: COLUMN_UNIT,
          investedValue: '0',
          ledgerCurrency: 'BRL'
        });
        quoteFrom(
          t,
          new FakeMarketDataProvider({
            PETR4: [
              { price: COLUMN_UNIT, currency: 'BRL', timestamp: OBSERVED_AT }
            ]
          })
        );

        const res = await requestPosition(
          accessToken,
          PETR4.symbol,
          portfolio.id
        );

        assert.equal(res.status, 200);
        assert.equal(res.body.quantity, COLUMN_UNIT);
        assert.equal(res.body.averageCost, COLUMN_UNIT);
        assert.equal(res.body.marketPrice, COLUMN_UNIT);
      });

      it("answers another user's portfolio exactly like one that does not exist", async () => {
        const holder = await createUser();
        const foreignPortfolio = await createPortfolio(holder.id);
        await holdPosition(foreignPortfolio.id, PETR4, PETR4_POSITION);
        const { accessToken } = await signInUser(OTHER_USER_EMAIL);

        const foreign = await requestPosition(
          accessToken,
          PETR4.symbol,
          foreignPortfolio.id
        );
        const missing = await requestPosition(
          accessToken,
          PETR4.symbol,
          MISSING_PORTFOLIO_ID
        );

        assert.equal(foreign.status, Errors.NOT_FOUND.status);
        assert.equal(foreign.body.message, PortfolioMessages.NOT_FOUND);
        assert.deepEqual(foreign.body, missing.body);
      });

      it('rejects a missing or malformed portfolio id or symbol', async () => {
        const { accessToken } = await signInUser();

        for (const [symbol, portfolioId] of [
          ['PETR4', undefined],
          ['PETR4', 'not-a-uuid'],
          [' ', MISSING_PORTFOLIO_ID],
          ['A'.repeat(SYMBOL_MAX_LENGTH + 1), MISSING_PORTFOLIO_ID]
        ] as const) {
          const res = await requestPosition(accessToken, symbol, portfolioId);

          assert.equal(
            res.status,
            Errors.VALIDATION.status,
            JSON.stringify({ symbol, portfolioId })
          );
        }
      });
    });
  });

  describe('allocation', () => {
    const ENERGY_PETR4 = {
      ...PETR4,
      name: 'Petrobras',
      type: InstrumentTypes.STOCK,
      sector: 'Energy'
    };

    const requestAllocation = (accessToken: string, portfolioId?: string) =>
      client
        .get(PORTFOLIO_ALLOCATION_ROUTE)
        .query({ portfolioId })
        .set(bearer(accessToken));

    it('breaks the positions of the portfolio with units down by asset, type, sector and currency, in its base currency', async (t) => {
      const { user, accessToken } = await signInUser();
      const portfolio = await createPortfolio(user.id);
      const otherPortfolio = await createPortfolio(user.id, { name: 'Other' });
      await holdPosition(portfolio.id, ENERGY_PETR4, PETR4_POSITION);
      await holdPosition(
        portfolio.id,
        {
          symbol: 'AAPL',
          name: 'Apple',
          type: InstrumentTypes.STOCK,
          sector: 'Technology',
          market: 'NASDAQ',
          currency: 'USD'
        },
        {
          quantity: '2',
          averageCost: '400',
          investedValue: '800',
          ledgerCurrency: 'USD'
        }
      );
      await holdPosition(
        portfolio.id,
        {
          symbol: 'XPML11',
          name: 'XP Malls',
          type: InstrumentTypes.REIT,
          market: 'B3',
          currency: 'BRL'
        },
        {
          quantity: '10',
          averageCost: '90',
          investedValue: '900',
          ledgerCurrency: 'BRL'
        }
      );
      await holdPosition(
        otherPortfolio.id,
        {
          symbol: 'VALE3',
          type: InstrumentTypes.STOCK,
          sector: 'Materials',
          market: 'B3',
          currency: 'BRL'
        },
        {
          quantity: '10',
          averageCost: '60',
          investedValue: '600',
          ledgerCurrency: 'BRL'
        }
      );
      await createInstrument({
        symbol: 'OIBR3',
        type: InstrumentTypes.STOCK,
        sector: 'Telecom',
        market: 'B3',
        currency: 'BRL'
      });
      await createAsset({
        portfolioId: portfolio.id,
        symbol: 'OIBR3',
        quantity: '0',
        averageCost: '0',
        investedValue: '0'
      });
      const { getQuotes, getExchangeRates } = quoteFrom(
        t,
        new FakeMarketDataProvider({
          PETR4: [{ price: '50', currency: 'BRL', timestamp: OBSERVED_AT }],
          AAPL: [{ price: '400', currency: 'USD', timestamp: OBSERVED_AT }],
          XPML11: [{ price: '100', currency: 'BRL', timestamp: OBSERVED_AT }],
          VALE3: [{ price: '60', currency: 'BRL', timestamp: OBSERVED_AT }],
          OIBR3: [{ price: '1.5', currency: 'BRL', timestamp: OBSERVED_AT }],
          USDBRL: [{ price: '5', currency: 'BRL', timestamp: OBSERVED_AT }]
        })
      );

      const res = await requestAllocation(accessToken, portfolio.id);

      assert.equal(res.status, 200);
      assert.deepEqual(res.body, {
        baseCurrency: 'BRL',
        totalValue: '10000',
        byAsset: [
          {
            symbol: 'AAPL',
            name: 'Apple',
            type: 'STOCK',
            marketValue: '4000',
            allocation: '0.4'
          },
          {
            symbol: 'PETR4',
            name: 'Petrobras',
            type: 'STOCK',
            marketValue: '5000',
            allocation: '0.5'
          },
          {
            symbol: 'XPML11',
            name: 'XP Malls',
            type: 'REIT',
            marketValue: '1000',
            allocation: '0.1'
          }
        ],
        byType: [
          { type: 'REIT', marketValue: '1000', allocation: '0.1' },
          { type: 'STOCK', marketValue: '9000', allocation: '0.9' }
        ],
        bySector: [
          { sector: 'Energy', marketValue: '5000', allocation: '0.5' },
          { sector: 'Technology', marketValue: '4000', allocation: '0.4' },
          { sector: null, marketValue: '1000', allocation: '0.1' }
        ],
        byCurrency: [
          { currency: 'BRL', marketValue: '6000', allocation: '0.6' },
          { currency: 'USD', marketValue: '4000', allocation: '0.4' }
        ]
      });
      assert.deepEqual(
        getQuotes.mock.calls.map(({ arguments: [instruments] }) =>
          instruments
            .map(({ symbol }) => symbol)
            .toSorted((a, b) => a.localeCompare(b))
        ),
        [['AAPL', 'PETR4', 'XPML11']]
      );
      assert.deepEqual(
        getExchangeRates.mock.calls.map(({ arguments: args }) => args),
        [[['USD'], 'BRL']]
      );
    });

    it('breaks the portfolio down without the values and shares that need a quote the provider could not give', async (t) => {
      const { user, accessToken } = await signInUser();
      const portfolio = await createPortfolio(user.id);
      await holdPosition(portfolio.id, ENERGY_PETR4, PETR4_POSITION);
      quoteFrom(t, new FakeMarketDataProvider({}, { isAvailable: false }));

      const res = await requestAllocation(accessToken, portfolio.id);

      assert.equal(res.status, 200);
      assert.deepEqual(res.body, {
        baseCurrency: 'BRL',
        byAsset: [{ symbol: 'PETR4', name: 'Petrobras', type: 'STOCK' }],
        byType: [{ type: 'STOCK' }],
        bySector: [{ sector: 'Energy' }],
        byCurrency: [{ currency: 'BRL' }]
      });
    });

    it('describes a portfolio without positions in its base currency, worth zero with nothing to break down', async (t) => {
      const { user, accessToken } = await signInUser();
      const portfolio = await createPortfolio(user.id, { baseCurrency: 'EUR' });
      quoteFrom(t, new FakeMarketDataProvider({}));

      const res = await requestAllocation(accessToken, portfolio.id);

      assert.equal(res.status, 200);
      assert.deepEqual(res.body, {
        baseCurrency: 'EUR',
        totalValue: '0',
        byAsset: [],
        byType: [],
        bySector: [],
        byCurrency: []
      });
    });

    it("answers another user's portfolio exactly like one that does not exist", async () => {
      const holder = await createUser();
      const foreignPortfolio = await createPortfolio(holder.id);
      await holdPosition(foreignPortfolio.id, ENERGY_PETR4, PETR4_POSITION);
      const { accessToken } = await signInUser(OTHER_USER_EMAIL);

      const foreign = await requestAllocation(accessToken, foreignPortfolio.id);
      const missing = await requestAllocation(
        accessToken,
        MISSING_PORTFOLIO_ID
      );

      assert.equal(foreign.status, Errors.NOT_FOUND.status);
      assert.equal(foreign.body.message, PortfolioMessages.NOT_FOUND);
      assert.deepEqual(foreign.body, missing.body);
    });

    it('rejects a missing or malformed portfolio id', async () => {
      const { accessToken } = await signInUser();

      for (const portfolioId of [undefined, 'not-a-uuid']) {
        const res = await requestAllocation(accessToken, portfolioId);

        assert.equal(res.status, Errors.VALIDATION.status, `${portfolioId}`);
      }
    });
  });

  describe('allocation targets', () => {
    const XPML11 = {
      symbol: 'XPML11',
      name: 'XP Malls',
      type: InstrumentTypes.REIT,
      market: 'B3',
      currency: 'BRL'
    };
    const XPML11_POSITION = {
      quantity: '10',
      averageCost: '90',
      investedValue: '900',
      ledgerCurrency: 'BRL'
    };
    const PLAN = [
      { type: 'STOCK', share: '0.5' },
      { type: 'REIT', share: '0.3' },
      { type: 'BOND', share: '0.2' }
    ] as const;
    const SORTED_PLAN = [
      { type: 'BOND', share: '0.2' },
      { type: 'REIT', share: '0.3' },
      { type: 'STOCK', share: '0.5' }
    ];

    const holdStocksAndReits = async (t: TestContext, portfolioId: string) => {
      await holdPosition(
        portfolioId,
        { ...PETR4, type: InstrumentTypes.STOCK },
        PETR4_POSITION
      );
      await holdPosition(portfolioId, XPML11, XPML11_POSITION);
      quoteFrom(
        t,
        new FakeMarketDataProvider({
          PETR4: [{ price: '50', currency: 'BRL', timestamp: OBSERVED_AT }],
          XPML11: [{ price: '100', currency: 'BRL', timestamp: OBSERVED_AT }]
        })
      );
    };

    const requestTargets = (accessToken: string, body: object) =>
      client.put(ALLOCATION_TARGETS_ROUTE).set(bearer(accessToken)).send(body);

    const requestAllocation = (accessToken: string, portfolioId: string) =>
      client
        .get(PORTFOLIO_ALLOCATION_ROUTE)
        .query({ portfolioId })
        .set(bearer(accessToken));

    const storedTargets = (portfolioId: string) =>
      prismaClient.allocationTarget
        .findMany({
          where: { portfolioId },
          select: { type: true, share: true }
        })
        .then((targets) =>
          targets
            .map(({ type, share }) => ({ type, share: share.toFixed() }))
            .toSorted((a, b) => a.type.localeCompare(b.type))
        );

    it('saves a plan for the portfolio, upper-casing the classes, and compares every class with its target in the allocation', async (t) => {
      const { user, accessToken } = await signInUser();
      const portfolio = await createPortfolio(user.id);
      await holdStocksAndReits(t, portfolio.id);

      const saved = await requestTargets(accessToken, {
        portfolioId: portfolio.id,
        targets: [
          { type: 'stock', share: '0.50' },
          { type: ' reit ', share: '0.3' },
          { type: 'BOND', share: '0.2' }
        ]
      });

      assert.equal(saved.status, 200);
      assert.deepEqual(saved.body, {
        targets: SORTED_PLAN,
        message: PortfolioMessages.TARGETS_SAVED
      });
      assert.deepEqual(await storedTargets(portfolio.id), SORTED_PLAN);

      const res = await requestAllocation(accessToken, portfolio.id);

      assert.equal(res.status, 200);
      assert.equal(res.body.totalValue, '6000');
      assert.deepEqual(res.body.targets, [
        {
          type: 'BOND',
          target: '0.2',
          marketValue: '0',
          allocation: '0',
          gap: '0.2',
          gapValue: '1200'
        },
        {
          type: 'REIT',
          target: '0.3',
          marketValue: '1000',
          allocation: '0.166666666666666666',
          gap: '0.133333333333333334',
          gapValue: '800'
        },
        {
          type: 'STOCK',
          target: '0.5',
          marketValue: '5000',
          allocation: '0.833333333333333333',
          gap: '-0.333333333333333333',
          gapValue: '-2000'
        }
      ]);
    });

    it('counts a held class left out of the plan as a target of 0', async (t) => {
      const { user, accessToken } = await signInUser();
      const portfolio = await createPortfolio(user.id);
      await holdStocksAndReits(t, portfolio.id);
      await createAllocationTargets(portfolio.id, [
        { type: 'STOCK', share: '1' }
      ]);

      const res = await requestAllocation(accessToken, portfolio.id);

      assert.equal(res.status, 200);
      assert.deepEqual(res.body.targets, [
        {
          type: 'REIT',
          target: '0',
          marketValue: '1000',
          allocation: '0.166666666666666666',
          gap: '-0.166666666666666666',
          gapValue: '-1000'
        },
        {
          type: 'STOCK',
          target: '1',
          marketValue: '5000',
          allocation: '0.833333333333333333',
          gap: '0.166666666666666667',
          gapValue: '1000'
        }
      ]);
    });

    it('replaces the whole plan, and an empty one removes it from the allocation', async (t) => {
      const { user, accessToken } = await signInUser();
      const portfolio = await createPortfolio(user.id);
      await holdStocksAndReits(t, portfolio.id);
      await createAllocationTargets(portfolio.id, PLAN);

      const replaced = await requestTargets(accessToken, {
        portfolioId: portfolio.id,
        targets: [
          { type: 'ETF', share: '0.6' },
          { type: 'STOCK', share: '0.4' }
        ]
      });

      assert.equal(replaced.status, 200);
      assert.deepEqual(await storedTargets(portfolio.id), [
        { type: 'ETF', share: '0.6' },
        { type: 'STOCK', share: '0.4' }
      ]);

      const cleared = await requestTargets(accessToken, {
        portfolioId: portfolio.id,
        targets: []
      });

      assert.equal(cleared.status, 200);
      assert.deepEqual(cleared.body, {
        targets: [],
        message: PortfolioMessages.TARGETS_CLEARED
      });
      assert.deepEqual(await storedTargets(portfolio.id), []);

      const res = await requestAllocation(accessToken, portfolio.id);

      assert.equal(res.status, 200);
      assert.equal('targets' in res.body, false);
    });

    it('compares the targets without shares or gaps while a position has no quote', async (t) => {
      const { user, accessToken } = await signInUser();
      const portfolio = await createPortfolio(user.id);
      await holdPosition(
        portfolio.id,
        { ...PETR4, type: InstrumentTypes.STOCK },
        PETR4_POSITION
      );
      await createAllocationTargets(portfolio.id, PLAN);
      quoteFrom(t, new FakeMarketDataProvider({}, { isAvailable: false }));

      const res = await requestAllocation(accessToken, portfolio.id);

      assert.equal(res.status, 200);
      assert.deepEqual(res.body.targets, [
        { type: 'BOND', target: '0.2', marketValue: '0' },
        { type: 'REIT', target: '0.3', marketValue: '0' },
        { type: 'STOCK', target: '0.5' }
      ]);
    });

    it('refuses a plan that does not add up to 100%, repeats a class or holds a share outside (0, 1] or past 4 decimal places, keeping the saved one', async () => {
      const { user, accessToken } = await signInUser();
      const portfolio = await createPortfolio(user.id);
      await createAllocationTargets(portfolio.id, PLAN);

      for (const [targets, path] of [
        [
          [
            { type: 'STOCK', share: '0.5' },
            { type: 'BOND', share: '0.4999' }
          ],
          'targets'
        ],
        [
          [
            { type: 'STOCK', share: '0.5' },
            { type: 'stock', share: '0.5' }
          ],
          'targets'
        ],
        [[{ type: 'STOCK', share: '1.0001' }], 'targets.0.share'],
        [
          [
            { type: 'STOCK', share: '0' },
            { type: 'BOND', share: '1' }
          ],
          'targets.0.share'
        ],
        [
          [
            { type: 'STOCK', share: '0.33333' },
            { type: 'BOND', share: '0.66667' }
          ],
          'targets.0.share'
        ],
        [[{ type: 'STOCK', share: 1 }], 'targets.0.share'],
        [[{ type: 'GOLD', share: '1' }], 'targets.0.type'],
        ['STOCK', 'targets']
      ] as const) {
        const res = await requestTargets(accessToken, {
          portfolioId: portfolio.id,
          targets
        });

        assert.equal(
          res.status,
          Errors.VALIDATION.status,
          JSON.stringify(targets)
        );
        assert.ok(
          res.body.details.some(
            (detail: Record<'path', string>) => detail.path === path
          ),
          JSON.stringify(res.body.details)
        );
      }

      assert.deepEqual(await storedTargets(portfolio.id), SORTED_PLAN);
    });

    it("answers another user's portfolio exactly like one that does not exist, saving nothing", async () => {
      const holder = await createUser();
      const foreignPortfolio = await createPortfolio(holder.id);
      const { accessToken } = await signInUser(OTHER_USER_EMAIL);

      const foreign = await requestTargets(accessToken, {
        portfolioId: foreignPortfolio.id,
        targets: PLAN
      });
      const missing = await requestTargets(accessToken, {
        portfolioId: MISSING_PORTFOLIO_ID,
        targets: PLAN
      });

      assert.equal(foreign.status, Errors.NOT_FOUND.status);
      assert.equal(foreign.body.message, PortfolioMessages.NOT_FOUND);
      assert.deepEqual(foreign.body, missing.body);
      assert.equal(await prismaClient.allocationTarget.count(), 0);
    });
  });

  describe('allocation contribution', () => {
    const requestContribution = (
      accessToken: string,
      query: Partial<Record<'portfolioId' | 'amount', string>>
    ) =>
      client
        .get(ALLOCATION_CONTRIBUTION_ROUTE)
        .query(query)
        .set(bearer(accessToken));

    const PLAN = [
      { type: 'STOCK', share: '0.5' },
      { type: 'REIT', share: '0.3' },
      { type: 'BOND', share: '0.2' }
    ] as const;

    const holdStocksAndReits = async (t: TestContext, portfolioId: string) => {
      await holdPosition(
        portfolioId,
        { ...PETR4, type: InstrumentTypes.STOCK },
        PETR4_POSITION
      );
      await holdPosition(
        portfolioId,
        {
          symbol: 'XPML11',
          type: InstrumentTypes.REIT,
          market: 'B3',
          currency: 'BRL'
        },
        {
          quantity: '10',
          averageCost: '90',
          investedValue: '900',
          ledgerCurrency: 'BRL'
        }
      );

      return quoteFrom(
        t,
        new FakeMarketDataProvider({
          PETR4: [{ price: '50', currency: 'BRL', timestamp: OBSERVED_AT }],
          XPML11: [{ price: '100', currency: 'BRL', timestamp: OBSERVED_AT }]
        })
      );
    };

    it('splits an amount across the classes below target, in proportion to what each lacks once it is added, to the cent', async (t) => {
      const { user, accessToken } = await signInUser();
      const portfolio = await createPortfolio(user.id);
      await holdStocksAndReits(t, portfolio.id);
      await createAllocationTargets(portfolio.id, PLAN);

      const res = await requestContribution(accessToken, {
        portfolioId: portfolio.id,
        amount: '2000'
      });

      assert.equal(res.status, 200);
      assert.deepEqual(res.body, {
        baseCurrency: 'BRL',
        amount: '2000',
        totalValue: '6000',
        totalValueAfter: '8000',
        byType: [
          {
            type: 'BOND',
            target: '0.2',
            marketValue: '0',
            contribution: '1066.67',
            marketValueAfter: '1066.67',
            allocationAfter: '0.13333375'
          },
          {
            type: 'REIT',
            target: '0.3',
            marketValue: '1000',
            contribution: '933.33',
            marketValueAfter: '1933.33',
            allocationAfter: '0.24166625'
          },
          {
            type: 'STOCK',
            target: '0.5',
            marketValue: '5000',
            contribution: '0',
            marketValueAfter: '5000',
            allocationAfter: '0.625'
          }
        ]
      });
    });

    it('leaves the split out while a position has no quote', async (t) => {
      const { user, accessToken } = await signInUser();
      const portfolio = await createPortfolio(user.id);
      await holdPosition(
        portfolio.id,
        { ...PETR4, type: InstrumentTypes.STOCK },
        PETR4_POSITION
      );
      await createAllocationTargets(portfolio.id, PLAN);
      quoteFrom(t, new FakeMarketDataProvider({}, { isAvailable: false }));

      const res = await requestContribution(accessToken, {
        portfolioId: portfolio.id,
        amount: '2000'
      });

      assert.equal(res.status, 200);
      assert.deepEqual(res.body, {
        baseCurrency: 'BRL',
        amount: '2000',
        byType: [
          { type: 'BOND', target: '0.2', marketValue: '0' },
          { type: 'REIT', target: '0.3', marketValue: '0' },
          { type: 'STOCK', target: '0.5' }
        ]
      });
    });

    it('refuses to split without a plan, before asking for any quote', async (t) => {
      const { user, accessToken } = await signInUser();
      const portfolio = await createPortfolio(user.id);
      const { getQuotes } = await holdStocksAndReits(t, portfolio.id);

      const res = await requestContribution(accessToken, {
        portfolioId: portfolio.id,
        amount: '2000'
      });

      assert.equal(res.status, Errors.DOMAIN.status);
      assert.equal(res.body.code, Errors.DOMAIN.code);
      assert.equal(res.body.message, PortfolioMessages.TARGETS_REQUIRED);
      assert.equal(getQuotes.mock.callCount(), 0);
    });

    it('refuses an amount that is not positive or has more decimal places than the base currency has minor units', async (t) => {
      const { user, accessToken } = await signInUser();
      const portfolio = await createPortfolio(user.id);
      const { getQuotes } = await holdStocksAndReits(t, portfolio.id);
      await createAllocationTargets(portfolio.id, PLAN);

      for (const amount of [undefined, '0', '-10', 'ten', '10.001']) {
        const res = await requestContribution(accessToken, {
          portfolioId: portfolio.id,
          amount
        });

        assert.equal(res.status, Errors.VALIDATION.status, `${amount}`);
        assert.ok(
          res.body.details.some(
            (detail: Record<'path', string>) => detail.path === 'amount'
          ),
          `${amount}`
        );
      }

      const precise = await requestContribution(accessToken, {
        portfolioId: portfolio.id,
        amount: '10.001'
      });

      assert.equal(
        precise.body.message,
        PortfolioMessages.CONTRIBUTION_PRECISION
      );
      assert.equal(getQuotes.mock.callCount(), 0);
    });

    it("answers another user's portfolio exactly like one that does not exist", async () => {
      const holder = await createUser();
      const foreignPortfolio = await createPortfolio(holder.id);
      await createAllocationTargets(foreignPortfolio.id, PLAN);
      const { accessToken } = await signInUser(OTHER_USER_EMAIL);

      const foreign = await requestContribution(accessToken, {
        portfolioId: foreignPortfolio.id,
        amount: '2000'
      });
      const missing = await requestContribution(accessToken, {
        portfolioId: MISSING_PORTFOLIO_ID,
        amount: '2000'
      });

      assert.equal(foreign.status, Errors.NOT_FOUND.status);
      assert.equal(foreign.body.message, PortfolioMessages.NOT_FOUND);
      assert.deepEqual(foreign.body, missing.body);
    });
  });

  describe('performance', () => {
    const BENCHMARK = {
      symbol: 'BOVA11',
      name: 'iShares Ibovespa',
      market: 'B3',
      currency: 'BRL'
    };

    const now = new Date();
    const startOfToday = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
    );
    const monthBefore = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, now.getUTCDate())
    );
    const closedOn = (daysBefore: number) =>
      new Date(startOfToday.getTime() - daysBefore * DAY_MS);

    type SeededClose = Record<'price' | 'currency', string> &
      Record<'timestamp', Date>;

    const closesOf = (
      currency: string,
      ...prices: [string, ...Array<string>]
    ): [SeededClose, ...Array<SeededClose>] => {
      const [first, ...rest] = prices;
      const closedAt = (price: string, index: number) => ({
        price,
        currency,
        timestamp: closedOn(prices.length - index)
      });

      return [
        closedAt(first, 0),
        ...rest.map((price, index) => closedAt(price, index + 1))
      ];
    };

    const requestPerformance = (
      accessToken: string,
      query: Record<string, string | undefined>
    ) =>
      client
        .get(PORTFOLIO_PERFORMANCE_ROUTE)
        .query(query)
        .set(bearer(accessToken));

    it('values the portfolio at each daily close of the window, in its base currency', async (t) => {
      const { user, accessToken } = await signInUser();
      const portfolio = await createPortfolio(user.id);
      await holdPosition(portfolio.id, PETR4, PETR4_POSITION);
      const { getHistoricalPrices } = historyFrom(
        t,
        new FakeMarketDataProvider({ PETR4: closesOf('BRL', '50', '55') })
      );

      const res = await requestPerformance(accessToken, {
        portfolioId: portfolio.id,
        range: '1M'
      });

      assert.equal(res.status, 200);
      assert.deepEqual(res.body, {
        baseCurrency: 'BRL',
        from: monthBefore.toISOString(),
        to: startOfToday.toISOString(),
        series: [
          {
            date: closedOn(2).toISOString(),
            value: '5000',
            investedValue: '4000',
            netContribution: '0',
            twr: '0'
          },
          {
            date: closedOn(1).toISOString(),
            value: '5500',
            investedValue: '4000',
            netContribution: '0',
            twr: '0.1'
          }
        ],
        summary: {
          valueChange: '500',
          valueChangePercent: '0.1',
          netContribution: '0',
          investmentGain: '500',
          twr: '0.1'
        },
        statistics: {
          drawdown: { max: '0', current: '0' },
          moneyWeighted: {
            since: closedOn(2).toISOString(),
            days: 1,
            periodReturn: '0.1'
          }
        }
      });
      assert.deepEqual(getHistoricalPrices.mock.calls[0].arguments[1], {
        from: monthBefore,
        to: startOfToday
      });
    });

    it('takes a position quoted in another currency to the base currency at the rate of each day', async (t) => {
      const { user, accessToken } = await signInUser();
      const portfolio = await createPortfolio(user.id);
      await holdPosition(
        portfolio.id,
        { symbol: 'AAPL', market: 'NASDAQ', currency: 'USD' },
        {
          quantity: '2',
          averageCost: '400',
          investedValue: '800',
          ledgerCurrency: 'USD'
        }
      );
      const { getHistoricalExchangeRate } = historyFrom(
        t,
        new FakeMarketDataProvider({
          AAPL: closesOf('USD', '400', '450'),
          USDBRL: closesOf('BRL', '5', '5')
        })
      );

      const res = await requestPerformance(accessToken, {
        portfolioId: portfolio.id,
        range: '1M'
      });

      assert.equal(res.status, 200);
      assert.deepEqual(
        res.body.series.map(
          ({ value, investedValue, twr }: Record<string, string>) => ({
            value,
            investedValue,
            twr
          })
        ),
        [
          { value: '4000', investedValue: '4000', twr: '0' },
          { value: '4500', investedValue: '4000', twr: '0.125' }
        ]
      );
      assert.deepEqual(
        getHistoricalExchangeRate.mock.calls.map(({ arguments: args }) =>
          args.slice(0, 2)
        ),
        [['USD', 'BRL']]
      );
    });

    it('returns the benchmark of the window next to the portfolio', async (t) => {
      const { user, accessToken } = await signInUser();
      const portfolio = await createPortfolio(user.id);
      await holdPosition(portfolio.id, PETR4, PETR4_POSITION);
      await createInstrument(BENCHMARK);
      historyFrom(
        t,
        new FakeMarketDataProvider({
          PETR4: closesOf('BRL', '50', '55'),
          BOVA11: closesOf('BRL', '120', '132')
        })
      );

      const res = await requestPerformance(accessToken, {
        portfolioId: portfolio.id,
        range: '1M',
        benchmark: BENCHMARK.symbol
      });

      assert.equal(res.status, 200);
      assert.deepEqual(res.body.benchmark, {
        symbol: 'BOVA11',
        name: 'iShares Ibovespa',
        currency: 'BRL',
        series: [
          { date: closedOn(2).toISOString(), close: '120', twr: '0' },
          { date: closedOn(1).toISOString(), close: '132', twr: '0.1' }
        ]
      });
    });

    it('compares only with the benchmark the request names, whatever the portfolio stores', async (t) => {
      const { user, accessToken } = await signInUser();
      const portfolio = await createPortfolio(user.id);
      await prismaClient.portfolio.update({
        where: { id: portfolio.id },
        data: { benchmark: BENCHMARK.symbol }
      });
      await holdPosition(portfolio.id, PETR4, PETR4_POSITION);
      await createInstrument(BENCHMARK);
      const { getHistoricalPrices } = historyFrom(
        t,
        new FakeMarketDataProvider({
          PETR4: closesOf('BRL', '50', '55'),
          BOVA11: closesOf('BRL', '120', '132')
        })
      );

      const res = await requestPerformance(accessToken, {
        portfolioId: portfolio.id,
        range: '1M'
      });

      assert.equal(res.status, 200, JSON.stringify(res.body));
      assert.equal('benchmark' in res.body, false);
      assert.deepEqual(
        getHistoricalPrices.mock.calls.map(
          ({ arguments: [instrument] }) => instrument.symbol
        ),
        ['PETR4']
      );
    });

    it('returns a benchmark quoted in another currency in the base currency, at the rate of each day', async (t) => {
      const { user, accessToken } = await signInUser();
      const portfolio = await createPortfolio(user.id);
      await holdPosition(portfolio.id, PETR4, PETR4_POSITION);
      await createInstrument({
        symbol: 'VOO',
        name: 'Vanguard S&P 500',
        market: 'NYSE',
        currency: 'USD'
      });
      const { getHistoricalPrices } = historyFrom(
        t,
        new FakeMarketDataProvider({
          PETR4: closesOf('BRL', '50', '55'),
          VOO: closesOf('USD', '100', '100'),
          USDBRL: closesOf('BRL', '5', '6')
        })
      );

      const res = await requestPerformance(accessToken, {
        portfolioId: portfolio.id,
        range: '1M',
        benchmark: 'VOO'
      });

      assert.equal(res.status, 200);
      assert.deepEqual(res.body.benchmark, {
        symbol: 'VOO',
        name: 'Vanguard S&P 500',
        currency: 'USD',
        series: [
          { date: closedOn(2).toISOString(), close: '100', twr: '0' },
          { date: closedOn(1).toISOString(), close: '100', twr: '0.2' }
        ]
      });
      assert.ok(
        getHistoricalPrices.mock.calls.some(
          ({ arguments: [instrument, range] }) =>
            instrument.symbol === 'VOO' && range.from < monthBefore
        )
      );
    });

    it('follows only the position of the symbol, from its own transactions', async (t) => {
      const { user, accessToken } = await signInUser();
      const portfolio = await createPortfolio(user.id);
      await holdPosition(portfolio.id, PETR4, PETR4_POSITION);
      await holdPosition(
        portfolio.id,
        { symbol: 'AAPL', market: 'NASDAQ', currency: 'USD' },
        {
          quantity: '2',
          averageCost: '400',
          investedValue: '800',
          ledgerCurrency: 'USD'
        }
      );
      const { getHistoricalPrices, getHistoricalExchangeRate } = historyFrom(
        t,
        new FakeMarketDataProvider({
          PETR4: closesOf('BRL', '50', '55'),
          AAPL: closesOf('USD', '400', '450'),
          USDBRL: closesOf('BRL', '5', '5')
        })
      );

      const res = await requestPerformance(accessToken, {
        portfolioId: portfolio.id,
        range: '1M',
        symbol: 'petr4'
      });

      assert.equal(res.status, 200);
      assert.deepEqual(
        res.body.series.map(
          ({ value, investedValue, twr }: Record<string, string>) => ({
            value,
            investedValue,
            twr
          })
        ),
        [
          { value: '5000', investedValue: '4000', twr: '0' },
          { value: '5500', investedValue: '4000', twr: '0.1' }
        ]
      );
      assert.deepEqual(
        getHistoricalPrices.mock.calls.map(
          ({ arguments: [{ symbol }] }) => symbol
        ),
        ['PETR4']
      );
      assert.equal(getHistoricalExchangeRate.mock.callCount(), 0);
    });

    it('refuses a symbol the portfolio does not hold', async (t) => {
      const { user, accessToken } = await signInUser();
      const portfolio = await createPortfolio(user.id);
      await holdPosition(portfolio.id, PETR4, PETR4_POSITION);
      await createInstrument(BENCHMARK);
      historyFrom(t, new FakeMarketDataProvider({}));

      const res = await requestPerformance(accessToken, {
        portfolioId: portfolio.id,
        symbol: BENCHMARK.symbol
      });

      assert.equal(res.status, Errors.NOT_FOUND.status);
      assert.equal(res.body.message, AssetMessages.NOT_FOUND);
    });

    it('refuses a benchmark outside the catalog', async (t) => {
      const { user, accessToken } = await signInUser();
      const portfolio = await createPortfolio(user.id);
      await holdPosition(portfolio.id, PETR4, PETR4_POSITION);
      historyFrom(t, new FakeMarketDataProvider({}));

      const res = await requestPerformance(accessToken, {
        portfolioId: portfolio.id,
        benchmark: 'NONE'
      });

      assert.equal(res.status, Errors.NOT_FOUND.status);
      assert.equal(res.body.message, InstrumentMessages.NOT_FOUND);
    });

    it("refuses another user's private instrument as a benchmark, like one outside the catalog", async (t) => {
      const { user, accessToken } = await signInUser();
      const portfolio = await createPortfolio(user.id);
      const other = await createUser({ email: OTHER_USER_EMAIL });
      await holdPosition(portfolio.id, PETR4, PETR4_POSITION);
      await createInstrument({ ...BENCHMARK, ownerId: other.id });
      historyFrom(t, new FakeMarketDataProvider({}));

      const res = await requestPerformance(accessToken, {
        portfolioId: portfolio.id,
        benchmark: BENCHMARK.symbol
      });

      assert.equal(res.status, Errors.NOT_FOUND.status);
      assert.equal(res.body.message, InstrumentMessages.NOT_FOUND);
    });

    it('describes a portfolio without transactions as an empty window', async () => {
      const { user, accessToken } = await signInUser();
      const portfolio = await createPortfolio(user.id, { baseCurrency: 'EUR' });

      const res = await requestPerformance(accessToken, {
        portfolioId: portfolio.id,
        range: 'MAX'
      });

      assert.equal(res.status, 200);
      assert.deepEqual(res.body, {
        baseCurrency: 'EUR',
        from: startOfToday.toISOString(),
        to: startOfToday.toISOString(),
        series: []
      });
    });

    it("answers another user's portfolio exactly like one that does not exist", async () => {
      const holder = await createUser();
      const foreignPortfolio = await createPortfolio(holder.id);
      await holdPosition(foreignPortfolio.id, PETR4, PETR4_POSITION);
      const { accessToken } = await signInUser(OTHER_USER_EMAIL);

      const foreign = await requestPerformance(accessToken, {
        portfolioId: foreignPortfolio.id
      });
      const missing = await requestPerformance(accessToken, {
        portfolioId: MISSING_PORTFOLIO_ID
      });

      assert.equal(foreign.status, Errors.NOT_FOUND.status);
      assert.equal(foreign.body.message, PortfolioMessages.NOT_FOUND);
      assert.deepEqual(foreign.body, missing.body);
    });

    it('rejects a missing or malformed portfolio id, range, benchmark or symbol', async () => {
      const { accessToken } = await signInUser();

      for (const query of [
        {},
        { portfolioId: 'not-a-uuid' },
        { portfolioId: MISSING_PORTFOLIO_ID, range: '2M' },
        { portfolioId: MISSING_PORTFOLIO_ID, range: '' },
        { portfolioId: MISSING_PORTFOLIO_ID, benchmark: '' },
        { portfolioId: MISSING_PORTFOLIO_ID, symbol: ' ' }
      ]) {
        const res = await requestPerformance(accessToken, query);

        assert.equal(
          res.status,
          Errors.VALIDATION.status,
          JSON.stringify(query)
        );
      }
    });
  });

  describe('income', () => {
    const daysAgo = (days: number) => new Date(Date.now() - days * DAY_MS);

    const requestIncome = (accessToken: string, portfolioId?: string) =>
      client
        .get(PORTFOLIO_INCOME_ROUTE)
        .query({ portfolioId })
        .set(bearer(accessToken));

    const holdPetr4 = async (portfolioId: string) => {
      const asset = await createAsset({
        portfolioId,
        symbol: PETR4.symbol,
        quantity: '100',
        averageCost: '40',
        investedValue: '4000'
      });
      await createTransaction(asset, { quantity: '100', unitPrice: '40' });

      return asset;
    };

    it("sums the portfolio's recorded income per currency and type, net of fees and taxes, in all and over the last year", async () => {
      const { user, accessToken } = await signInUser();
      const portfolio = await createPortfolio(user.id);
      const otherPortfolio = await createPortfolio(user.id, { name: 'Other' });
      await createInstrument(PETR4);
      const asset = await holdPetr4(portfolio.id);
      await createTransaction(asset, {
        type: 'DIVIDEND',
        quantity: '100',
        unitPrice: '0.5',
        fees: '1',
        executedAt: daysAgo(10)
      });
      await createTransaction(asset, {
        type: 'JCP',
        quantity: '100',
        unitPrice: '0.4',
        taxes: '6',
        executedAt: daysAgo(400)
      });
      const otherAsset = await holdPetr4(otherPortfolio.id);
      await createTransaction(otherAsset, {
        type: 'DIVIDEND',
        quantity: '100',
        unitPrice: '1',
        executedAt: daysAgo(5)
      });

      const res = await requestIncome(accessToken, portfolio.id);

      assert.equal(res.status, 200);
      assert.deepEqual(res.body.byCurrency, [
        {
          currency: 'BRL',
          total: '83',
          trailingTotal: '49',
          byType: [
            { type: 'DIVIDEND', total: '49', trailingTotal: '49' },
            { type: 'JCP', total: '34', trailingTotal: '0' }
          ]
        }
      ]);
      assert.ok(
        new Date(res.body.trailingFrom).getTime() < daysAgo(364).getTime()
      );
    });

    it('answers a portfolio without income with nothing to summarize', async () => {
      const { user, accessToken } = await signInUser();
      const portfolio = await createPortfolio(user.id);
      await createInstrument(PETR4);
      await holdPetr4(portfolio.id);

      const res = await requestIncome(accessToken, portfolio.id);

      assert.equal(res.status, 200);
      assert.deepEqual(res.body.byCurrency, []);
    });

    it("answers another user's portfolio exactly like one that does not exist", async () => {
      const holder = await createUser();
      const foreignPortfolio = await createPortfolio(holder.id);
      const { accessToken } = await signInUser(OTHER_USER_EMAIL);

      const foreign = await requestIncome(accessToken, foreignPortfolio.id);
      const missing = await requestIncome(accessToken, MISSING_PORTFOLIO_ID);

      assert.equal(foreign.status, Errors.NOT_FOUND.status);
      assert.equal(foreign.body.message, PortfolioMessages.NOT_FOUND);
      assert.deepEqual(foreign.body, missing.body);
    });

    it('rejects a missing or malformed portfolio id', async () => {
      const { accessToken } = await signInUser();

      for (const portfolioId of [undefined, 'not-a-uuid']) {
        const res = await requestIncome(accessToken, portfolioId);

        assert.equal(res.status, Errors.VALIDATION.status, `${portfolioId}`);
      }
    });
  });

  describe('indicators', () => {
    const now = new Date();
    const startOfToday = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
    );
    const closedOn = (daysBefore: number) =>
      new Date(startOfToday.getTime() - daysBefore * DAY_MS);

    const OPENING_DAYS_BEFORE = 370;

    const requestIndicators = (
      accessToken: string,
      symbol: string,
      portfolioId?: string
    ) =>
      client
        .get(positionIndicatorsRoute(symbol))
        .query({ portfolioId })
        .set(bearer(accessToken));

    const holdTradedPosition = async (portfolioId: string) => {
      await createInstrument(PETR4);
      const asset = await createAsset({
        portfolioId,
        symbol: PETR4.symbol,
        quantity: '80',
        averageCost: '40',
        investedValue: '3200'
      });
      await createTransaction(asset, { quantity: '100', unitPrice: '40' });
      await createTransaction(asset, {
        type: 'SELL',
        quantity: '20',
        unitPrice: '55',
        executedAt: closedOn(20)
      });
      await createTransaction(asset, {
        type: 'DIVIDEND',
        quantity: '80',
        unitPrice: '0.5',
        executedAt: closedOn(10)
      });
    };

    it('ranges the last year of closes, lists them from the one that opens the year and returns what the ledger realized and paid', async (t) => {
      const { user, accessToken } = await signInUser();
      const portfolio = await createPortfolio(user.id);
      await holdTradedPosition(portfolio.id);
      historyFrom(
        t,
        new FakeMarketDataProvider({
          PETR4: [
            {
              price: '40',
              currency: 'BRL',
              timestamp: closedOn(OPENING_DAYS_BEFORE)
            },
            { price: '50', currency: 'BRL', timestamp: closedOn(2) },
            { price: '55', currency: 'BRL', timestamp: closedOn(1) }
          ]
        })
      );

      const res = await requestIndicators(accessToken, 'petr4', portfolio.id);

      assert.equal(res.status, 200);

      const { changes, closes, ...prices } = res.body.prices;
      const openedOn = closedOn(OPENING_DAYS_BEFORE).toISOString();

      assert.deepEqual(prices, {
        currency: 'BRL',
        close: '55',
        closedOn: closedOn(1).toISOString(),
        yearLow: '50',
        yearHigh: '55'
      });
      assert.deepEqual(
        changes.filter(({ range }: { range: string }) => range !== 'YTD'),
        [
          { range: '1M', change: '0.375', openedOn },
          { range: '3M', change: '0.375', openedOn },
          { range: '6M', change: '0.375', openedOn },
          { range: '1Y', change: '0.375', openedOn }
        ]
      );
      assert.deepEqual(closes, [
        { close: '40', closedOn: openedOn },
        { close: '50', closedOn: closedOn(2).toISOString() },
        { close: '55', closedOn: closedOn(1).toISOString() }
      ]);
      assert.deepEqual(res.body.returns, {
        currency: 'BRL',
        since: FIXTURE_EXECUTED_AT.toISOString(),
        realizedProfitLoss: '300',
        income: '40',
        trailingIncome: '40',
        yieldOnCost: '0.0125'
      });
    });

    it('answers a position without transactions or closes with no indicators', async (t) => {
      const { user, accessToken } = await signInUser();
      const portfolio = await createPortfolio(user.id);
      await createInstrument(PETR4);
      await createAsset({ portfolioId: portfolio.id, symbol: PETR4.symbol });
      historyFrom(t, new FakeMarketDataProvider({}));

      const res = await requestIndicators(accessToken, 'PETR4', portfolio.id);

      assert.equal(res.status, 200);
      assert.deepEqual(res.body, {});
    });

    it('answers 404 for a symbol the portfolio does not hold, without reading its history', async (t) => {
      const { user, accessToken } = await signInUser();
      const portfolio = await createPortfolio(user.id);
      const { getHistoricalPrices } = historyFrom(
        t,
        new FakeMarketDataProvider({})
      );

      const res = await requestIndicators(accessToken, 'PETR4', portfolio.id);

      assert.equal(res.status, Errors.NOT_FOUND.status);
      assert.equal(res.body.message, AssetMessages.NOT_FOUND);
      assert.equal(getHistoricalPrices.mock.callCount(), 0);
    });

    it("answers 404 for another user's portfolio and 400 for an invalid query", async () => {
      const { accessToken } = await signInUser();
      const other = await createUser({ email: OTHER_USER_EMAIL });
      const foreign = await createPortfolio(other.id);
      await holdTradedPosition(foreign.id);

      const foreignRes = await requestIndicators(
        accessToken,
        'PETR4',
        foreign.id
      );
      const invalidRes = await requestIndicators(accessToken, 'PETR4');

      assert.equal(foreignRes.status, Errors.NOT_FOUND.status);
      assert.equal(foreignRes.body.message, PortfolioMessages.NOT_FOUND);
      assert.equal(invalidRes.status, Errors.VALIDATION.status);
    });
  });

  describe('fundamentals', () => {
    const STOCK_PETR4 = { ...PETR4, type: InstrumentTypes.STOCK };

    const requestFundamentals = (
      accessToken: string,
      symbol: string,
      portfolioId?: string
    ) =>
      client
        .get(positionFundamentalsRoute(symbol))
        .query({ portfolioId })
        .set(bearer(accessToken));

    const fundamentalsFrom = (
      t: TestContext,
      provider: FakeMarketDataProvider
    ) =>
      t.mock.method(
        YahooFinanceProvider.getInstance(),
        'getFundamentals',
        (...args: Parameters<YahooFinanceProvider['getFundamentals']>) =>
          provider.getFundamentals(...args)
      );

    const holdStock = async (portfolioId: string) => {
      await createInstrument(STOCK_PETR4);
      await createAsset({ portfolioId, symbol: STOCK_PETR4.symbol });
    };

    it('answers a figure for every metric the class reads, in order, valueless where the source reports none', async (t) => {
      const { user, accessToken } = await signInUser();
      const portfolio = await createPortfolio(user.id);
      await holdStock(portfolio.id);
      const getFundamentals = fundamentalsFrom(
        t,
        new FakeMarketDataProvider(
          {},
          {
            fundamentals: {
              PETR4: {
                priceToEarnings: '4.2',
                dividendYield: '0.14',
                debtToEquity: '0.78',
                freeCashFlow: { amount: '9000000000', currency: 'BRL' }
              }
            }
          }
        )
      );

      const res = await requestFundamentals(accessToken, 'petr4', portfolio.id);

      assert.equal(res.status, 200);
      assert.deepEqual(res.body, {
        outcome: 'reported',
        source: FAKE_MARKET_DATA_SOURCE,
        figures: [
          { metric: 'priceToEarnings', value: '4.2' },
          { metric: 'dividendYield', value: '0.14' },
          { metric: 'returnOnEquity' },
          { metric: 'profitMargin' },
          { metric: 'debtToEquity', value: '0.78' },
          { metric: 'revenueGrowth' },
          { metric: 'earningsGrowth' },
          { metric: 'freeCashFlow', value: '9000000000', currency: 'BRL' }
        ]
      });

      const [instrument] = getFundamentals.mock.calls[0].arguments;

      assert.deepEqual(
        {
          symbol: instrument.symbol,
          market: instrument.market,
          currency: instrument.currency
        },
        PETR4
      );
    });

    it('answers a class no metric reads as not applicable, without asking the provider', async (t) => {
      const { user, accessToken } = await signInUser();
      const portfolio = await createPortfolio(user.id);
      await createInstrument({ symbol: 'BTC', type: InstrumentTypes.CRYPTO });
      await createAsset({ portfolioId: portfolio.id, symbol: 'BTC' });
      const getFundamentals = fundamentalsFrom(
        t,
        new FakeMarketDataProvider({})
      );

      const res = await requestFundamentals(accessToken, 'BTC', portfolio.id);

      assert.equal(res.status, 200);
      assert.deepEqual(res.body, { outcome: 'not-applicable' });
      assert.equal(getFundamentals.mock.callCount(), 0);
    });

    it('tells a symbol the provider does not know from a provider that cannot answer', async (t) => {
      const { user, accessToken } = await signInUser();
      const portfolio = await createPortfolio(user.id);
      await holdStock(portfolio.id);
      const getFundamentals = fundamentalsFrom(
        t,
        new FakeMarketDataProvider({})
      );

      const notFoundRes = await requestFundamentals(
        accessToken,
        'PETR4',
        portfolio.id
      );

      const unavailableProvider = new FakeMarketDataProvider(
        {},
        { isAvailable: false }
      );
      getFundamentals.mock.mockImplementation((...args) =>
        unavailableProvider.getFundamentals(...args)
      );

      const unavailableRes = await requestFundamentals(
        accessToken,
        'PETR4',
        portfolio.id
      );

      assert.equal(notFoundRes.status, 200);
      assert.deepEqual(notFoundRes.body, { outcome: 'not-found' });
      assert.equal(unavailableRes.status, 200);
      assert.deepEqual(unavailableRes.body, { outcome: 'unavailable' });
    });

    it('answers 404 for a symbol the portfolio does not hold, without asking the provider', async (t) => {
      const { user, accessToken } = await signInUser();
      const portfolio = await createPortfolio(user.id);
      const getFundamentals = fundamentalsFrom(
        t,
        new FakeMarketDataProvider({})
      );

      const res = await requestFundamentals(accessToken, 'PETR4', portfolio.id);

      assert.equal(res.status, Errors.NOT_FOUND.status);
      assert.equal(res.body.message, AssetMessages.NOT_FOUND);
      assert.equal(getFundamentals.mock.callCount(), 0);
    });

    it("answers 404 for another user's portfolio and 400 for an invalid query", async () => {
      const { accessToken } = await signInUser();
      const other = await createUser({ email: OTHER_USER_EMAIL });
      const foreign = await createPortfolio(other.id);
      await holdStock(foreign.id);

      const foreignRes = await requestFundamentals(
        accessToken,
        'PETR4',
        foreign.id
      );
      const invalidRes = await requestFundamentals(accessToken, 'PETR4');

      assert.equal(foreignRes.status, Errors.NOT_FOUND.status);
      assert.equal(foreignRes.body.message, PortfolioMessages.NOT_FOUND);
      assert.equal(invalidRes.status, Errors.VALIDATION.status);
    });
  });
});
