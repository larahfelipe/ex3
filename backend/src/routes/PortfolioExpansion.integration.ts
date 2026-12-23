import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient as DatabaseClient } from '@prisma/client';
import assert from 'node:assert/strict';
import { before, describe, it, type TestContext } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';

import {
  AssetMessages,
  DatabaseMessages,
  envs,
  Errors,
  PortfolioMessages,
  UploadRoutes,
  UserMessages
} from '@/config';
import {
  addDays,
  addMonths,
  formatCalendarDay,
  utcToday
} from '@/domain/CalendarDay';
import { PrismaClient } from '@/infra/database/PrismaClient';
import { YahooFinanceProvider } from '@/infra/market-data';
import {
  apiRequest,
  bearer,
  signInUser,
  signInWithPortfolio
} from '@/test/ApiClient';
import { FakeMarketDataProvider } from '@/test/FakeMarketDataProvider';
import {
  createInstrument,
  createPortfolio,
  FIXTURE_PASSWORD
} from '@/test/Fixtures';
import { registerIntegrationHooks } from '@/test/IntegrationHooks';

const prismaClient = PrismaClient.getInstance();

const LOCK_WAIT_POLL_MS = 20;
const LOCK_WAIT_DEADLINE_MS = 5_000;

const untilAQueryWaitsOnALock = async () => {
  const deadline = Date.now() + LOCK_WAIT_DEADLINE_MS;

  while (Date.now() < deadline) {
    const [{ waiting }] = await prismaClient.$queryRaw<
      Array<Record<'waiting', number>>
    >`SELECT count(*)::int AS waiting FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'`;

    if (waiting > 0) return;

    await delay(LOCK_WAIT_POLL_MS);
  }

  assert.fail('No query waited on a lock');
};

const mockMarketData = (t: TestContext, provider: FakeMarketDataProvider) => {
  const yahooFinanceProvider = YahooFinanceProvider.getInstance();

  t.mock.method(
    yahooFinanceProvider,
    'getQuotes',
    (...args: Parameters<YahooFinanceProvider['getQuotes']>) =>
      provider.getQuotes(...args)
  );
  t.mock.method(
    yahooFinanceProvider,
    'getExchangeRates',
    (...args: Parameters<YahooFinanceProvider['getExchangeRates']>) =>
      provider.getExchangeRates(...args)
  );
  t.mock.method(
    yahooFinanceProvider,
    'getHistoricalPrices',
    (...args: Parameters<YahooFinanceProvider['getHistoricalPrices']>) =>
      provider.getHistoricalPrices(...args)
  );
  t.mock.method(
    yahooFinanceProvider,
    'getHistoricalExchangeRate',
    (...args: Parameters<YahooFinanceProvider['getHistoricalExchangeRate']>) =>
      provider.getHistoricalExchangeRate(...args)
  );
};

describe('consolidated portfolio, net worth, corporate actions, goals and asset targets', () => {
  let client: Awaited<ReturnType<typeof apiRequest>>;

  registerIntegrationHooks();

  before(async () => {
    client = await apiRequest();
  });

  describe('consolidated portfolio and net worth', () => {
    it('consolidates multi-currency portfolios with concentration metrics, most-frequent default currency and matching net worth', async (t) => {
      const { user, accessToken } = await signInUser('nw-owner@ex3.app');
      const brlPortfolio = await createPortfolio(user.id, {
        name: 'Brasil',
        baseCurrency: 'BRL'
      });
      const usdOne = await createPortfolio(user.id, {
        name: 'Exterior 1',
        baseCurrency: 'USD'
      });
      const usdTwo = await createPortfolio(user.id, {
        name: 'Exterior 2',
        baseCurrency: 'USD'
      });

      await createInstrument({
        symbol: 'ITUB4',
        name: 'Itau Unibanco',
        type: 'STOCK',
        currency: 'BRL'
      });
      await createInstrument({
        symbol: 'VOO',
        name: 'Vanguard S&P 500 ETF',
        type: 'ETF',
        currency: 'USD'
      });

      const quotedAt = new Date();
      mockMarketData(
        t,
        new FakeMarketDataProvider({
          ITUB4: [{ price: '30', currency: 'BRL', timestamp: quotedAt }],
          VOO: [{ price: '500', currency: 'USD', timestamp: quotedAt }],
          USDBRL: [{ price: '5', currency: 'BRL', timestamp: quotedAt }],
          BRLUSD: [{ price: '0.2', currency: 'USD', timestamp: quotedAt }]
        })
      );

      for (const [portfolioId, symbol, quantity, unitPrice, currency] of [
        [brlPortfolio.id, 'ITUB4', '100', '25', 'BRL'],
        [usdOne.id, 'VOO', '2.4', '450', 'USD'],
        [usdTwo.id, 'VOO', '1.2', '480', 'USD']
      ] as const) {
        const assetRes = await client
          .post('/v1/asset')
          .set(bearer(accessToken))
          .send({ portfolioId, symbol });

        assert.equal(assetRes.status, 201, JSON.stringify(assetRes.body));

        const txRes = await client
          .post('/v1/transaction')
          .set(bearer(accessToken))
          .send({
            portfolioId,
            assetSymbol: symbol,
            type: 'BUY',
            quantity,
            unitPrice,
            currency,
            executedAt: '2026-01-10T12:00:00.000Z'
          });

        assert.equal(txRes.status, 201, JSON.stringify(txRes.body));
      }

      const todayStr = formatCalendarDay(utcToday());

      const brlExpense = await client
        .post('/v1/finances/expenses')
        .set(bearer(accessToken))
        .send({
          description: 'Condominio',
          category: 'HOUSING',
          amount: '500',
          currency: 'BRL',
          dueDate: todayStr
        });

      assert.equal(brlExpense.status, 201, JSON.stringify(brlExpense.body));

      const usdExpense = await client
        .post('/v1/finances/expenses')
        .set(bearer(accessToken))
        .send({
          description: 'Cloud Hosting',
          category: 'SUBSCRIPTIONS',
          amount: '150',
          currency: 'USD',
          dueDate: todayStr
        });

      assert.equal(usdExpense.status, 201, JSON.stringify(usdExpense.body));

      const consolidated = await client
        .get('/v1/portfolios/consolidated')
        .set(bearer(accessToken));

      assert.equal(consolidated.status, 200, JSON.stringify(consolidated.body));
      assert.equal(consolidated.body.overview.baseCurrency, 'USD');
      assert.equal(consolidated.body.overview.portfolioCount, 3);
      assert.equal(consolidated.body.overview.totalValue, '2400');
      assert.equal(consolidated.body.concentration.positionCount, 2);
      assert.deepEqual(consolidated.body.concentration.largestPosition, {
        symbol: 'VOO',
        name: 'Vanguard S&P 500 ETF',
        allocation: '0.75'
      });
      assert.equal(consolidated.body.concentration.topFiveShare, '1');
      assert.equal(consolidated.body.concentration.hhi, '0.625');

      const netWorth = await client
        .get('/v1/net-worth')
        .set(bearer(accessToken));

      assert.equal(netWorth.status, 200, JSON.stringify(netWorth.body));
      assert.equal(netWorth.body.currency, 'USD');
      assert.equal(
        netWorth.body.assets.total,
        consolidated.body.overview.totalValue
      );
      assert.equal(netWorth.body.liabilities.total, '250');
      assert.equal(netWorth.body.netWorth, '2150');
      assert.equal(netWorth.body.isComplete, true);
    });

    it('leaves the portfolios excluded from consolidation out of the consolidated view and the net worth, naming them', async (t) => {
      const { user, accessToken } = await signInUser('nw-excluded@ex3.app');
      const brasil = await createPortfolio(user.id, {
        name: 'Brasil',
        baseCurrency: 'BRL'
      });
      const exterior = await createPortfolio(user.id, {
        name: 'Exterior',
        baseCurrency: 'USD'
      });

      await createInstrument({
        symbol: 'ITUB4',
        name: 'Itau Unibanco',
        type: 'STOCK',
        currency: 'BRL'
      });
      await createInstrument({
        symbol: 'VOO',
        name: 'Vanguard S&P 500 ETF',
        type: 'ETF',
        currency: 'USD'
      });

      const quotedAt = new Date();
      mockMarketData(
        t,
        new FakeMarketDataProvider({
          ITUB4: [{ price: '30', currency: 'BRL', timestamp: quotedAt }],
          VOO: [{ price: '500', currency: 'USD', timestamp: quotedAt }],
          USDBRL: [{ price: '5', currency: 'BRL', timestamp: quotedAt }],
          BRLUSD: [{ price: '0.2', currency: 'USD', timestamp: quotedAt }]
        })
      );

      for (const [portfolioId, symbol, quantity, currency] of [
        [brasil.id, 'ITUB4', '100', 'BRL'],
        [exterior.id, 'VOO', '2', 'USD']
      ] as const) {
        const assetRes = await client
          .post('/v1/asset')
          .set(bearer(accessToken))
          .send({ portfolioId, symbol });

        assert.equal(assetRes.status, 201, JSON.stringify(assetRes.body));

        const txRes = await client
          .post('/v1/transaction')
          .set(bearer(accessToken))
          .send({
            portfolioId,
            assetSymbol: symbol,
            type: 'BUY',
            quantity,
            unitPrice: '10',
            currency,
            executedAt: '2026-01-10T12:00:00.000Z'
          });

        assert.equal(txRes.status, 201, JSON.stringify(txRes.body));
      }

      const exclude = async (portfolioId: string) => {
        const res = await client
          .patch('/v1/portfolio')
          .set(bearer(accessToken))
          .send({ portfolioId, includeInConsolidated: false });

        assert.equal(res.status, 200, JSON.stringify(res.body));
      };
      const read = async () => {
        const [consolidated, netWorth] = await Promise.all([
          client.get('/v1/portfolios/consolidated').set(bearer(accessToken)),
          client.get('/v1/net-worth').set(bearer(accessToken))
        ]);

        assert.equal(
          consolidated.status,
          200,
          JSON.stringify(consolidated.body)
        );
        assert.equal(netWorth.status, 200, JSON.stringify(netWorth.body));

        return { consolidated: consolidated.body, netWorth: netWorth.body };
      };

      await exclude(exterior.id);

      const partial = await read();

      assert.equal(partial.consolidated.overview.baseCurrency, 'BRL');
      assert.equal(partial.consolidated.overview.portfolioCount, 1);
      assert.equal(partial.consolidated.overview.totalValue, '3000');
      assert.deepEqual(
        partial.consolidated.byPortfolio.map(
          ({ name }: { name: string }) => name
        ),
        ['Brasil']
      );
      assert.deepEqual(partial.consolidated.excludedPortfolios, [
        { id: exterior.id, name: 'Exterior' }
      ]);
      assert.equal(partial.netWorth.currency, 'BRL');
      assert.equal(partial.netWorth.assets.total, '3000');
      assert.equal(partial.netWorth.assets.portfolioCount, 1);
      assert.deepEqual(partial.netWorth.assets.excludedPortfolios, [
        { id: exterior.id, name: 'Exterior' }
      ]);

      await exclude(brasil.id);

      const none = await read();

      assert.equal(none.consolidated.overview.baseCurrency, 'BRL');
      assert.equal(none.consolidated.overview.portfolioCount, 0);
      assert.deepEqual(none.consolidated.byPortfolio, []);
      assert.deepEqual(none.consolidated.excludedPortfolios, [
        { id: brasil.id, name: 'Brasil' },
        { id: exterior.id, name: 'Exterior' }
      ]);
      assert.equal(none.netWorth.assets.portfolioCount, 0);
      assert.equal(none.netWorth.assets.excludedPortfolios.length, 2);
    });

    it('rejects invalid query params and isolates consolidated portfolio and net worth across users', async (t) => {
      const userA = await signInWithPortfolio('iso-a@ex3.app');
      const userB = await signInWithPortfolio('iso-b@ex3.app');
      const today = utcToday();
      const todayStr = formatCalendarDay(today);

      await createInstrument({
        symbol: 'VALE3',
        name: 'Vale SA',
        type: 'STOCK',
        currency: 'BRL'
      });
      await createInstrument({
        symbol: 'PETR4',
        name: 'Petrobras',
        type: 'STOCK',
        currency: 'BRL'
      });

      const quotedAt = new Date();
      mockMarketData(
        t,
        new FakeMarketDataProvider({
          VALE3: [{ price: '60', currency: 'BRL', timestamp: quotedAt }],
          PETR4: [{ price: '40', currency: 'BRL', timestamp: quotedAt }]
        })
      );

      await client
        .post('/v1/asset')
        .set(bearer(userA.accessToken))
        .send({ portfolioId: userA.portfolio.id, symbol: 'VALE3' });
      await client.post('/v1/transaction').set(bearer(userA.accessToken)).send({
        portfolioId: userA.portfolio.id,
        assetSymbol: 'VALE3',
        type: 'BUY',
        quantity: '10',
        unitPrice: '50',
        currency: 'BRL',
        executedAt: '2026-01-10T12:00:00.000Z'
      });
      await client
        .post('/v1/finances/expenses')
        .set(bearer(userA.accessToken))
        .send({
          description: 'Luz A',
          category: 'UTILITIES',
          amount: '100',
          currency: 'BRL',
          dueDate: todayStr
        });

      await client
        .post('/v1/asset')
        .set(bearer(userB.accessToken))
        .send({ portfolioId: userB.portfolio.id, symbol: 'PETR4' });
      await client.post('/v1/transaction').set(bearer(userB.accessToken)).send({
        portfolioId: userB.portfolio.id,
        assetSymbol: 'PETR4',
        type: 'BUY',
        quantity: '50',
        unitPrice: '35',
        currency: 'BRL',
        executedAt: '2026-01-10T12:00:00.000Z'
      });
      await client
        .post('/v1/finances/expenses')
        .set(bearer(userB.accessToken))
        .send({
          description: 'Aluguel B',
          category: 'HOUSING',
          amount: '900',
          currency: 'BRL',
          dueDate: todayStr
        });

      const badConsolidatedCurrency = await client
        .get('/v1/portfolios/consolidated')
        .query({ currency: '12' })
        .set(bearer(userA.accessToken));

      assert.equal(badConsolidatedCurrency.status, Errors.VALIDATION.status);

      const badNetWorthCurrency = await client
        .get('/v1/net-worth')
        .query({ currency: 'EURO' })
        .set(bearer(userA.accessToken));

      assert.equal(badNetWorthCurrency.status, Errors.VALIDATION.status);

      const futureToday = await client
        .get('/v1/net-worth')
        .query({ today: formatCalendarDay(addDays(today, 5)) })
        .set(bearer(userA.accessToken));

      assert.equal(futureToday.status, Errors.VALIDATION.status);

      const pastToday = await client
        .get('/v1/net-worth')
        .query({ today: formatCalendarDay(addDays(today, -5)) })
        .set(bearer(userA.accessToken));

      assert.equal(pastToday.status, Errors.VALIDATION.status);

      const consolidatedA = await client
        .get('/v1/portfolios/consolidated')
        .set(bearer(userA.accessToken));

      assert.equal(consolidatedA.status, 200);
      assert.equal(consolidatedA.body.overview.portfolioCount, 1);
      assert.equal(consolidatedA.body.overview.totalValue, '600');
      assert.deepEqual(
        consolidatedA.body.allocation.byAsset.map(
          ({ symbol }: { symbol: string }) => symbol
        ),
        ['VALE3']
      );

      const netWorthA = await client
        .get('/v1/net-worth')
        .set(bearer(userA.accessToken));

      assert.equal(netWorthA.status, 200);
      assert.equal(netWorthA.body.assets.total, '600');
      assert.equal(netWorthA.body.liabilities.total, '100');
      assert.equal(netWorthA.body.netWorth, '500');
      assert.equal(netWorthA.body.isComplete, true);
    });
  });

  describe('corporate actions, transfers, ticker migration and account deletion', () => {
    it('keeps TWR neutral across TRANSFER_IN with origin cost and TRANSFER_OUT with zero price when market price is flat', async (t) => {
      const { accessToken, portfolio } = await signInWithPortfolio();
      const today = utcToday();
      const buyDay = addDays(today, -15);
      const transferInDay = addDays(today, -10);
      const transferOutDay = addDays(today, -5);

      await createInstrument({
        symbol: 'FLAT3',
        name: 'Flat Corp',
        type: 'STOCK',
        currency: 'BRL'
      });

      const flatPrices = Array.from({ length: 25 }, (_, index) => ({
        price: '100',
        currency: 'BRL',
        timestamp: addDays(today, -20 + index)
      })) as [
        { price: string; currency: string; timestamp: Date },
        ...Array<{ price: string; currency: string; timestamp: Date }>
      ];

      mockMarketData(t, new FakeMarketDataProvider({ FLAT3: flatPrices }));

      await client
        .post('/v1/asset')
        .set(bearer(accessToken))
        .send({ portfolioId: portfolio.id, symbol: 'FLAT3' });

      const buy = await client
        .post('/v1/transaction')
        .set(bearer(accessToken))
        .send({
          portfolioId: portfolio.id,
          assetSymbol: 'FLAT3',
          type: 'BUY',
          quantity: '10',
          unitPrice: '100',
          currency: 'BRL',
          executedAt: `${formatCalendarDay(buyDay)}T12:00:00.000Z`
        });

      assert.equal(buy.status, 201, JSON.stringify(buy.body));

      const transferIn = await client
        .post('/v1/transaction')
        .set(bearer(accessToken))
        .send({
          portfolioId: portfolio.id,
          assetSymbol: 'FLAT3',
          type: 'TRANSFER_IN',
          quantity: '10',
          unitPrice: '80',
          currency: 'BRL',
          executedAt: `${formatCalendarDay(transferInDay)}T12:00:00.000Z`
        });

      assert.equal(transferIn.status, 201, JSON.stringify(transferIn.body));

      const transferOut = await client
        .post('/v1/transaction')
        .set(bearer(accessToken))
        .send({
          portfolioId: portfolio.id,
          assetSymbol: 'FLAT3',
          type: 'TRANSFER_OUT',
          quantity: '5',
          unitPrice: '0',
          currency: 'BRL',
          executedAt: `${formatCalendarDay(transferOutDay)}T12:00:00.000Z`
        });

      assert.equal(transferOut.status, 201, JSON.stringify(transferOut.body));

      const perf = await client
        .get('/v1/portfolio/performance')
        .query({ portfolioId: portfolio.id, range: '1M' })
        .set(bearer(accessToken));

      assert.equal(perf.status, 200, JSON.stringify(perf.body));
      assert.ok(perf.body.series.length > 0);
      assert.equal(perf.body.summary.twr, '0');
      assert.ok(
        perf.body.series.every((point: { twr: string }) => point.twr === '0'),
        JSON.stringify(perf.body.series)
      );
    });

    it('floors whole shares on reverse split and realizes fraction auction profit/loss', async (t) => {
      const { accessToken, portfolio } = await signInWithPortfolio();
      const today = utcToday();
      const buyDay = addDays(today, -10);
      const splitDay = addDays(today, -5);

      await createInstrument({
        symbol: 'RVSPL3',
        name: 'Reverse Split Corp',
        type: 'STOCK',
        currency: 'BRL'
      });

      const prices = Array.from({ length: 15 }, (_, index) => ({
        price: '35',
        currency: 'BRL',
        timestamp: addDays(today, -12 + index)
      })) as [
        { price: string; currency: string; timestamp: Date },
        ...Array<{ price: string; currency: string; timestamp: Date }>
      ];

      mockMarketData(t, new FakeMarketDataProvider({ RVSPL3: prices }));

      await client
        .post('/v1/asset')
        .set(bearer(accessToken))
        .send({ portfolioId: portfolio.id, symbol: 'RVSPL3' });

      const buy = await client
        .post('/v1/transaction')
        .set(bearer(accessToken))
        .send({
          portfolioId: portfolio.id,
          assetSymbol: 'RVSPL3',
          type: 'BUY',
          quantity: '10',
          unitPrice: '10',
          currency: 'BRL',
          executedAt: `${formatCalendarDay(buyDay)}T12:00:00.000Z`
        });

      assert.equal(buy.status, 201, JSON.stringify(buy.body));

      const reverseSplit = await client
        .post('/v1/transaction')
        .set(bearer(accessToken))
        .send({
          portfolioId: portfolio.id,
          assetSymbol: 'RVSPL3',
          type: 'SPLIT',
          quantity: '0.333333333333333333',
          fractionProceeds: '15',
          currency: 'BRL',
          executedAt: `${formatCalendarDay(splitDay)}T12:00:00.000Z`
        });

      assert.equal(reverseSplit.status, 201, JSON.stringify(reverseSplit.body));

      const position = await client
        .get('/v1/portfolio/positions/RVSPL3')
        .query({ portfolioId: portfolio.id })
        .set(bearer(accessToken));

      assert.equal(position.status, 200, JSON.stringify(position.body));
      assert.equal(position.body.quantity, '3');

      const indicators = await client
        .get('/v1/portfolio/positions/RVSPL3/indicators')
        .query({ portfolioId: portfolio.id })
        .set(bearer(accessToken));

      assert.equal(indicators.status, 200, JSON.stringify(indicators.body));
      assert.ok(
        Math.abs(Number(indicators.body.returns.realizedProfitLoss) - 5) <
          0.001,
        JSON.stringify(indicators.body)
      );
    });

    it('migrates a catalog instrument with user-scoped alias, resolves CSV imports and purges aliases and receipts on account deletion', async () => {
      const userA = await signInWithPortfolio('mig-a@ex3.app');
      const userB = await signInWithPortfolio('mig-b@ex3.app');
      const todayStr = formatCalendarDay(utcToday());

      const oldCatalog = await createInstrument({
        symbol: 'CATOLD',
        name: 'Catalog Old Corp',
        type: 'STOCK',
        currency: 'BRL'
      });
      const newCatalog = await createInstrument({
        symbol: 'CATNEW',
        name: 'Catalog New Corp',
        type: 'STOCK',
        currency: 'BRL'
      });

      await client
        .post('/v1/asset')
        .set(bearer(userA.accessToken))
        .send({ portfolioId: userA.portfolio.id, symbol: 'CATOLD' });
      await client.post('/v1/transaction').set(bearer(userA.accessToken)).send({
        portfolioId: userA.portfolio.id,
        assetSymbol: 'CATOLD',
        type: 'BUY',
        quantity: '10',
        unitPrice: '20',
        currency: 'BRL',
        executedAt: '2026-01-10T12:00:00.000Z'
      });

      const migrated = await client
        .patch('/v1/asset/CATOLD')
        .set(bearer(userA.accessToken))
        .send({ portfolioId: userA.portfolio.id, newSymbol: 'CATNEW' });

      assert.equal(migrated.status, 200, JSON.stringify(migrated.body));
      assert.equal(migrated.body.message, AssetMessages.UPDATED);

      const csv = [
        'Data;Tipo;Ativo;Quantidade;Preço;Taxas;Moeda',
        '2026-02-01;BUY;CATOLD;4;25;0;BRL'
      ].join('\n');
      const preview = await client
        .post(UploadRoutes.TRANSACTION_IMPORT_PREVIEW)
        .set(bearer(userA.accessToken))
        .send({
          portfolioId: userA.portfolio.id,
          file: {
            name: 'catalog-alias.csv',
            content: Buffer.from(csv, 'utf8').toString('base64')
          }
        });

      assert.equal(preview.status, 200, JSON.stringify(preview.body));
      const previewData = preview.body.preview ?? preview.body;
      assert.equal(previewData.rows[0].status, 'ready');
      assert.equal(previewData.assets[0].resolution, 'held');
      assert.equal(previewData.assets[0].name, 'Catalog New Corp');

      const imported = await client
        .post(UploadRoutes.TRANSACTION_IMPORT)
        .set(bearer(userA.accessToken))
        .send({
          portfolioId: userA.portfolio.id,
          file: {
            name: 'catalog-alias.csv',
            content: Buffer.from(csv, 'utf8').toString('base64')
          },
          selectedKeys: previewData.selectedKeys
        });

      assert.equal(imported.status, 201, JSON.stringify(imported.body));

      const detailA = await client
        .get('/v1/portfolio/positions/CATNEW')
        .query({ portfolioId: userA.portfolio.id })
        .set(bearer(userA.accessToken));

      assert.equal(detailA.status, 200, JSON.stringify(detailA.body));
      assert.equal(detailA.body.quantity, '14');
      assert.equal(detailA.body.aliases.length, 1);
      assert.equal(detailA.body.aliases[0].oldSymbol, 'CATOLD');

      await client
        .post('/v1/asset')
        .set(bearer(userB.accessToken))
        .send({ portfolioId: userB.portfolio.id, symbol: 'CATNEW' });

      const detailB = await client
        .get('/v1/portfolio/positions/CATNEW')
        .query({ portfolioId: userB.portfolio.id })
        .set(bearer(userB.accessToken));

      assert.equal(detailB.status, 200);
      assert.equal(detailB.body.aliases, undefined);

      const income = await client
        .post('/v1/finances/incomes')
        .set(bearer(userA.accessToken))
        .send({
          description: 'Bonus',
          category: 'SALARY',
          amount: '500',
          currency: 'BRL',
          expectedDate: todayStr
        });

      assert.equal(income.status, 201, JSON.stringify(income.body));

      const receipt = await client
        .post(`/v1/finances/incomes/${income.body.id}/receive`)
        .set(bearer(userA.accessToken))
        .send({ receivedOn: todayStr });

      assert.equal(receipt.status, 200, JSON.stringify(receipt.body));

      assert.equal(
        await prismaClient.instrumentAlias.count({
          where: { userId: userA.user.id }
        }),
        1
      );
      assert.equal(
        await prismaClient.incomeReceipt.count({
          where: { userId: userA.user.id }
        }),
        1
      );

      const deleted = await client
        .delete('/v1/user')
        .set(bearer(userA.accessToken))
        .send({ password: FIXTURE_PASSWORD });

      assert.equal(deleted.status, 200, JSON.stringify(deleted.body));
      assert.equal(deleted.body.message, UserMessages.DELETED);
      assert.equal(
        await prismaClient.instrumentAlias.count({
          where: { userId: userA.user.id }
        }),
        0
      );
      assert.equal(
        await prismaClient.incomeReceipt.count({
          where: { userId: userA.user.id }
        }),
        0
      );
      assert.equal(
        await prismaClient.instrument.count({
          where: { id: { in: [oldCatalog.id, newCatalog.id] } }
        }),
        2
      );
    });

    it('rejects invalid transfer/split payloads, duplicate migration target and cross-user ticker migration', async () => {
      const owner = await signInWithPortfolio('ca-owner@ex3.app');
      const intruder = await signInWithPortfolio('ca-intruder@ex3.app');

      await createInstrument({
        symbol: 'AAA3',
        name: 'Alpha Corp',
        type: 'STOCK',
        currency: 'BRL'
      });
      await createInstrument({
        symbol: 'BBB3',
        name: 'Beta Corp',
        type: 'STOCK',
        currency: 'BRL'
      });

      await client
        .post('/v1/asset')
        .set(bearer(owner.accessToken))
        .send({ portfolioId: owner.portfolio.id, symbol: 'AAA3' });
      await client
        .post('/v1/asset')
        .set(bearer(owner.accessToken))
        .send({ portfolioId: owner.portfolio.id, symbol: 'BBB3' });

      const zeroTransferIn = await client
        .post('/v1/transaction')
        .set(bearer(owner.accessToken))
        .send({
          portfolioId: owner.portfolio.id,
          assetSymbol: 'AAA3',
          type: 'TRANSFER_IN',
          quantity: '10',
          unitPrice: '0',
          currency: 'BRL',
          executedAt: '2026-01-10T12:00:00.000Z'
        });

      assert.equal(zeroTransferIn.status, Errors.VALIDATION.status);

      const forwardSplitProceeds = await client
        .post('/v1/transaction')
        .set(bearer(owner.accessToken))
        .send({
          portfolioId: owner.portfolio.id,
          assetSymbol: 'AAA3',
          type: 'SPLIT',
          quantity: '2',
          fractionProceeds: '10',
          currency: 'BRL',
          executedAt: '2026-01-15T12:00:00.000Z'
        });

      assert.equal(forwardSplitProceeds.status, Errors.VALIDATION.status);

      const unitySplitProceeds = await client
        .post('/v1/transaction')
        .set(bearer(owner.accessToken))
        .send({
          portfolioId: owner.portfolio.id,
          assetSymbol: 'AAA3',
          type: 'SPLIT',
          quantity: '1',
          fractionProceeds: '10',
          currency: 'BRL',
          executedAt: '2026-01-15T12:00:00.000Z'
        });

      assert.equal(unitySplitProceeds.status, Errors.VALIDATION.status);

      const buyProceeds = await client
        .post('/v1/transaction')
        .set(bearer(owner.accessToken))
        .send({
          portfolioId: owner.portfolio.id,
          assetSymbol: 'AAA3',
          type: 'BUY',
          quantity: '5',
          unitPrice: '20',
          fractionProceeds: '10',
          currency: 'BRL',
          executedAt: '2026-01-15T12:00:00.000Z'
        });

      assert.equal(buyProceeds.status, Errors.VALIDATION.status);

      const collisionMigration = await client
        .patch('/v1/asset/AAA3')
        .set(bearer(owner.accessToken))
        .send({ portfolioId: owner.portfolio.id, newSymbol: 'BBB3' });

      assert.equal(collisionMigration.status, Errors.CONFLICT.status);
      assert.equal(
        collisionMigration.body.message,
        AssetMessages.ALREADY_EXISTS
      );

      const crossUserMigration = await client
        .patch('/v1/asset/AAA3')
        .set(bearer(intruder.accessToken))
        .send({ portfolioId: owner.portfolio.id, newSymbol: 'BBB3' });

      assert.equal(crossUserMigration.status, Errors.NOT_FOUND.status);
    });
  });

  describe('portfolio goals and asset allocation targets', () => {
    it('evaluates compound-growth and multi-currency goals, simulates goal and ad-hoc projections, and splits contributions by asset targets', async (t) => {
      const { accessToken, portfolio } = await signInWithPortfolio();

      await createInstrument({
        symbol: 'ITUB4',
        name: 'Itau Unibanco',
        type: 'STOCK',
        currency: 'BRL'
      });
      await createInstrument({
        symbol: 'WEGE3',
        name: 'WEG SA',
        type: 'STOCK',
        currency: 'BRL'
      });

      const quotedAt = new Date();
      mockMarketData(
        t,
        new FakeMarketDataProvider({
          ITUB4: [{ price: '80', currency: 'BRL', timestamp: quotedAt }],
          WEGE3: [{ price: '20', currency: 'BRL', timestamp: quotedAt }],
          USDBRL: [{ price: '5', currency: 'BRL', timestamp: quotedAt }]
        })
      );

      for (const [symbol, quantity, unitPrice] of [
        ['ITUB4', '100', '75'],
        ['WEGE3', '100', '18']
      ] as const) {
        await client
          .post('/v1/asset')
          .set(bearer(accessToken))
          .send({ portfolioId: portfolio.id, symbol });
        await client.post('/v1/transaction').set(bearer(accessToken)).send({
          portfolioId: portfolio.id,
          assetSymbol: symbol,
          type: 'BUY',
          quantity,
          unitPrice,
          currency: 'BRL',
          executedAt: '2026-01-10T12:00:00.000Z'
        });
      }

      const targetDate = formatCalendarDay(addMonths(utcToday(), 12));

      const compoundGoal = await client
        .post('/v1/portfolio/goals')
        .set(bearer(accessToken))
        .send({
          portfolioId: portfolio.id,
          name: 'Meta Com Juros',
          kind: 'NET_VALUE',
          targetAmount: '22000',
          currency: 'BRL',
          targetDate,
          expectedAnnualReturn: '0.12'
        });

      assert.equal(compoundGoal.status, 201, JSON.stringify(compoundGoal.body));
      assert.equal(compoundGoal.body.message, PortfolioMessages.GOAL_CREATED);

      const linearGoal = await client
        .post('/v1/portfolio/goals')
        .set(bearer(accessToken))
        .send({
          portfolioId: portfolio.id,
          name: 'Meta Linear',
          kind: 'NET_VALUE',
          targetAmount: '22000',
          currency: 'BRL',
          targetDate,
          expectedAnnualReturn: '0'
        });

      assert.equal(linearGoal.status, 201, JSON.stringify(linearGoal.body));

      const usdGoal = await client
        .post('/v1/portfolio/goals')
        .set(bearer(accessToken))
        .send({
          portfolioId: portfolio.id,
          name: 'Reserva USD',
          kind: 'NET_VALUE',
          targetAmount: '5000',
          currency: 'USD',
          targetDate
        });

      assert.equal(usdGoal.status, 201, JSON.stringify(usdGoal.body));

      const listed = await client
        .get('/v1/portfolio/goals')
        .query({ portfolioId: portfolio.id })
        .set(bearer(accessToken));

      assert.equal(listed.status, 200, JSON.stringify(listed.body));
      const evaluatedCompound = listed.body.goals.find(
        (goal: { id: string }) => goal.id === compoundGoal.body.goal.id
      );
      const evaluatedLinear = listed.body.goals.find(
        (goal: { id: string }) => goal.id === linearGoal.body.goal.id
      );
      const evaluatedUsd = listed.body.goals.find(
        (goal: { id: string }) => goal.id === usdGoal.body.goal.id
      );

      assert.equal(evaluatedCompound.currentAmount, '10000');
      assert.equal(evaluatedLinear.currentAmount, '10000');
      assert.ok(
        Number(evaluatedCompound.requiredMonthlyContribution) <
          Number(evaluatedLinear.requiredMonthlyContribution),
        JSON.stringify({ evaluatedCompound, evaluatedLinear })
      );
      assert.equal(evaluatedUsd.currentAmount, '2000');
      assert.equal(evaluatedUsd.remainingAmount, '3000');
      assert.equal(evaluatedUsd.progress, '0.4');

      const updatedGoal = await client
        .patch(`/v1/portfolio/goals/${compoundGoal.body.goal.id}`)
        .set(bearer(accessToken))
        .send({ name: 'Meta Atualizada', expectedAnnualReturn: '0.15' });

      assert.equal(updatedGoal.status, 200, JSON.stringify(updatedGoal.body));
      assert.equal(updatedGoal.body.message, PortfolioMessages.GOAL_UPDATED);
      assert.equal(updatedGoal.body.goal.name, 'Meta Atualizada');

      const simulatedGoal = await client
        .post('/v1/portfolio/goals/simulate')
        .set(bearer(accessToken))
        .send({
          goalId: compoundGoal.body.goal.id,
          monthlyContribution: '800'
        });

      assert.equal(
        simulatedGoal.status,
        200,
        JSON.stringify(simulatedGoal.body)
      );
      assert.equal(simulatedGoal.body.achievable, true);
      assert.equal(simulatedGoal.body.goalId, compoundGoal.body.goal.id);
      assert.equal(simulatedGoal.body.currency, 'BRL');
      assert.equal(simulatedGoal.body.currentAmount, '10000');
      assert.equal(simulatedGoal.body.targetAmount, '22000');
      assert.ok(simulatedGoal.body.monthsToGoal > 0);
      assert.ok(Number(simulatedGoal.body.totalGrowth) > 0);

      const adHocSimulation = await client
        .post('/v1/portfolio/goals/simulate')
        .set(bearer(accessToken))
        .send({
          currentAmount: '1000',
          targetAmount: '10000',
          monthlyContribution: '500',
          expectedAnnualReturn: '0.12'
        });

      assert.equal(
        adHocSimulation.status,
        200,
        JSON.stringify(adHocSimulation.body)
      );
      assert.equal(adHocSimulation.body.achievable, true);
      assert.ok(adHocSimulation.body.monthsToGoal < 18);
      assert.ok(Number(adHocSimulation.body.totalGrowth) > 0);

      const deletedGoal = await client
        .delete(`/v1/portfolio/goals/${compoundGoal.body.goal.id}`)
        .set(bearer(accessToken));

      assert.equal(deletedGoal.status, 200);
      assert.equal(deletedGoal.body.message, PortfolioMessages.GOAL_DELETED);

      const savedAssetTargets = await client
        .put('/v1/portfolio/allocation/asset-targets')
        .set(bearer(accessToken))
        .send({
          portfolioId: portfolio.id,
          targets: [
            { symbol: 'ITUB4', share: '0.5', tolerance: '0.05' },
            { symbol: 'WEGE3', share: '0.5', tolerance: '0.05' }
          ]
        });

      assert.equal(
        savedAssetTargets.status,
        200,
        JSON.stringify(savedAssetTargets.body)
      );
      assert.equal(
        savedAssetTargets.body.message,
        PortfolioMessages.ASSET_TARGETS_SAVED
      );

      const allocation = await client
        .get('/v1/portfolio/allocation')
        .query({ portfolioId: portfolio.id })
        .set(bearer(accessToken));

      assert.equal(allocation.status, 200, JSON.stringify(allocation.body));
      assert.equal(allocation.body.assetTargets.length, 2);
      assert.equal(
        allocation.body.assetTargets.every(
          (row: { isOutsideBand: boolean }) => row.isOutsideBand
        ),
        true
      );

      const withoutClassTargets = await client
        .get('/v1/portfolio/allocation/contribution')
        .query({ portfolioId: portfolio.id, amount: '2000', scope: 'asset' })
        .set(bearer(accessToken));

      assert.equal(withoutClassTargets.status, Errors.DOMAIN.status);
      assert.equal(
        withoutClassTargets.body.message,
        PortfolioMessages.TARGETS_REQUIRED
      );

      await client
        .put('/v1/portfolio/allocation/targets')
        .set(bearer(accessToken))
        .send({
          portfolioId: portfolio.id,
          targets: [{ type: 'STOCK', share: '1' }]
        });

      const contribution = await client
        .get('/v1/portfolio/allocation/contribution')
        .query({ portfolioId: portfolio.id, amount: '2000', scope: 'asset' })
        .set(bearer(accessToken));

      assert.equal(contribution.status, 200, JSON.stringify(contribution.body));
      const wegePlan = contribution.body.byAsset.find(
        (row: { symbol: string }) => row.symbol === 'WEGE3'
      );
      assert.equal(wegePlan.contribution, '2000');
      assert.equal(wegePlan.classAllocationAfter, '0.333333333333333333');

      const clearedTargets = await client
        .put('/v1/portfolio/allocation/asset-targets')
        .set(bearer(accessToken))
        .send({ portfolioId: portfolio.id, targets: [] });

      assert.equal(clearedTargets.status, 200);
      assert.equal(
        clearedTargets.body.message,
        PortfolioMessages.ASSET_TARGETS_CLEARED
      );
    });

    it('keeps asset targets within each class, flags a class an asset left, and splits a contribution across classes and then assets', async (t) => {
      const { accessToken, portfolio } = await signInWithPortfolio(
        'class-targets@ex3.app'
      );

      for (const [symbol, type] of [
        ['BBAS3', 'STOCK'],
        ['HGLG11', 'REIT'],
        ['ITUB4', 'STOCK'],
        ['WEGE3', 'STOCK']
      ] as const)
        await createInstrument({ symbol, name: symbol, type, currency: 'BRL' });

      const quotedAt = new Date();
      mockMarketData(
        t,
        new FakeMarketDataProvider({
          BBAS3: [{ price: '20', currency: 'BRL', timestamp: quotedAt }],
          HGLG11: [{ price: '100', currency: 'BRL', timestamp: quotedAt }],
          ITUB4: [{ price: '80', currency: 'BRL', timestamp: quotedAt }],
          WEGE3: [{ price: '20', currency: 'BRL', timestamp: quotedAt }]
        })
      );

      for (const [symbol, quantity, unitPrice] of [
        ['BBAS3', '100', '20'],
        ['HGLG11', '20', '100'],
        ['ITUB4', '50', '80'],
        ['WEGE3', '100', '20']
      ] as const) {
        await client
          .post('/v1/asset')
          .set(bearer(accessToken))
          .send({ portfolioId: portfolio.id, symbol });
        await client.post('/v1/transaction').set(bearer(accessToken)).send({
          portfolioId: portfolio.id,
          assetSymbol: symbol,
          type: 'BUY',
          quantity,
          unitPrice,
          currency: 'BRL',
          executedAt: '2026-01-10T12:00:00.000Z'
        });
      }

      const saveAssetTargets = (
        targets: ReadonlyArray<Record<'symbol' | 'share', string>>
      ) =>
        client
          .put('/v1/portfolio/allocation/asset-targets')
          .set(bearer(accessToken))
          .send({ portfolioId: portfolio.id, targets });
      const readAllocation = () =>
        client
          .get('/v1/portfolio/allocation')
          .query({ portfolioId: portfolio.id })
          .set(bearer(accessToken));
      const splitByAsset = () =>
        client
          .get('/v1/portfolio/allocation/contribution')
          .query({ portfolioId: portfolio.id, amount: '1000', scope: 'asset' })
          .set(bearer(accessToken));

      const notWhole = await saveAssetTargets([
        { symbol: 'ITUB4', share: '0.5' },
        { symbol: 'WEGE3', share: '0.3' },
        { symbol: 'HGLG11', share: '0.6' }
      ]);

      assert.equal(notWhole.status, Errors.VALIDATION.status);
      assert.equal(
        notWhole.body.message,
        PortfolioMessages.ASSET_TARGETS_NOT_WHOLE
      );
      assert.deepEqual(
        notWhole.body.details.map(({ path }: { path: string }) => path),
        ['targets.REIT', 'targets.STOCK']
      );

      const saved = await saveAssetTargets([
        { symbol: 'ITUB4', share: '0.5' },
        { symbol: 'WEGE3', share: '0.5' },
        { symbol: 'HGLG11', share: '1' }
      ]);

      assert.equal(saved.status, 200, JSON.stringify(saved.body));
      assert.deepEqual(
        saved.body.targets.map(({ symbol, type }: Record<string, string>) => [
          symbol,
          type
        ]),
        [
          ['HGLG11', 'REIT'],
          ['ITUB4', 'STOCK'],
          ['WEGE3', 'STOCK']
        ]
      );

      const withinClass = await readAllocation();

      assert.equal(withinClass.status, 200, JSON.stringify(withinClass.body));
      assert.deepEqual(withinClass.body.assetTargetClasses, [
        { type: 'REIT', targetSum: '1', addsUpToWhole: true },
        { type: 'STOCK', targetSum: '1', addsUpToWhole: true }
      ]);
      assert.deepEqual(
        withinClass.body.assetTargets.map(
          ({
            symbol,
            target,
            allocation,
            classAllocation,
            gapValue
          }: Record<string, string>) => [
            symbol,
            target,
            allocation,
            classAllocation,
            gapValue
          ]
        ),
        [
          ['HGLG11', '1', '0.2', '1', '0'],
          ['BBAS3', '0', '0.2', '0.25', '-2000'],
          ['ITUB4', '0.5', '0.4', '0.5', '0'],
          ['WEGE3', '0.5', '0.2', '0.25', '2000']
        ]
      );
      assert.ok(
        withinClass.body.assetTargets.every(
          (row: object) => !('portfolioTarget' in row)
        )
      );

      const missingClassPlan = await splitByAsset();

      assert.equal(missingClassPlan.status, Errors.DOMAIN.status);
      assert.equal(
        missingClassPlan.body.message,
        PortfolioMessages.TARGETS_REQUIRED
      );

      await client
        .put('/v1/portfolio/allocation/targets')
        .set(bearer(accessToken))
        .send({
          portfolioId: portfolio.id,
          targets: [
            { type: 'STOCK', share: '0.8' },
            { type: 'REIT', share: '0.2' }
          ]
        });

      const withClassPlan = await readAllocation();

      assert.deepEqual(
        withClassPlan.body.assetTargets.map(
          ({ symbol, portfolioTarget }: Record<string, string>) => [
            symbol,
            portfolioTarget
          ]
        ),
        [
          ['HGLG11', '0.2'],
          ['BBAS3', '0'],
          ['ITUB4', '0.4'],
          ['WEGE3', '0.4']
        ]
      );

      const twoLevels = await splitByAsset();

      assert.equal(twoLevels.status, 200, JSON.stringify(twoLevels.body));
      assert.deepEqual(
        twoLevels.body.byType.map(
          ({ type, contribution }: Record<string, string>) => [
            type,
            contribution
          ]
        ),
        [
          ['REIT', '200'],
          ['STOCK', '800']
        ]
      );
      assert.deepEqual(
        twoLevels.body.byAsset.map(
          ({ symbol, contribution }: Record<string, string>) => [
            symbol,
            contribution
          ]
        ),
        [
          ['HGLG11', '200'],
          ['BBAS3', '0'],
          ['ITUB4', '114.29'],
          ['WEGE3', '685.71']
        ]
      );

      await prismaClient.instrument.updateMany({
        where: { symbol: 'WEGE3' },
        data: { type: 'ETF' }
      });

      const brokenClasses = await readAllocation();

      assert.deepEqual(brokenClasses.body.assetTargetClasses, [
        { type: 'ETF', targetSum: '0.5', addsUpToWhole: false },
        { type: 'REIT', targetSum: '1', addsUpToWhole: true },
        { type: 'STOCK', targetSum: '0.5', addsUpToWhole: false }
      ]);

      const incomplete = await splitByAsset();

      assert.equal(incomplete.status, Errors.DOMAIN.status);
      assert.equal(
        incomplete.body.message,
        PortfolioMessages.ASSET_TARGETS_INCOMPLETE
      );

      await saveAssetTargets([{ symbol: 'HGLG11', share: '1' }]);

      const reitOnly = await splitByAsset();

      assert.equal(reitOnly.status, 200, JSON.stringify(reitOnly.body));
      assert.deepEqual(
        reitOnly.body.byAsset.map(({ symbol }: { symbol: string }) => symbol),
        ['HGLG11']
      );
    });

    it('answers a goal whose portfolio is deleted while it is added as a conflict, and adds nothing', async () => {
      const { portfolio, accessToken } = await signInWithPortfolio();
      const deleter = new DatabaseClient({
        adapter: new PrismaPg({ connectionString: envs.dbAccessUrl, max: 1 })
      });
      const { promise: hasDeleted, resolve: markDeleted } =
        Promise.withResolvers<void>();
      const { promise: released, resolve: release } =
        Promise.withResolvers<void>();

      try {
        const deletion = deleter.$transaction(async (transactionClient) => {
          await transactionClient.$executeRaw`DELETE FROM portfolios WHERE id = ${portfolio.id}`;
          markDeleted();
          await released;
        });

        await hasDeleted;

        const [res] = await Promise.all([
          client.post('/v1/portfolio/goals').set(bearer(accessToken)).send({
            portfolioId: portfolio.id,
            name: 'Reserva',
            kind: 'NET_VALUE',
            targetAmount: '1000',
            currency: 'BRL'
          }),
          (async () => {
            await untilAQueryWaitsOnALock();
            release();
            await deletion;
          })()
        ]);

        assert.equal(
          res.status,
          Errors.CONFLICT.status,
          JSON.stringify(res.body)
        );
        assert.deepEqual(res.body, {
          code: Errors.CONFLICT.code,
          message: DatabaseMessages.REFERENCE_CHANGED,
          details: []
        });
        assert.equal(
          await prismaClient.portfolioGoal.count({
            where: { portfolioId: portfolio.id }
          }),
          0
        );
      } finally {
        release();
        await deleter.$disconnect();
      }
    });

    it('rejects invalid goal and asset target payloads and enforces cross-user isolation', async () => {
      const owner = await signInWithPortfolio('goals-owner@ex3.app');
      const intruder = await signInWithPortfolio('goals-intruder@ex3.app');

      await createInstrument({
        symbol: 'ITUB4',
        name: 'Itau Unibanco',
        type: 'STOCK',
        currency: 'BRL'
      });
      await createInstrument({
        symbol: 'WEGE3',
        name: 'WEG SA',
        type: 'STOCK',
        currency: 'BRL'
      });

      const zeroTarget = await client
        .post('/v1/portfolio/goals')
        .set(bearer(owner.accessToken))
        .send({
          portfolioId: owner.portfolio.id,
          name: 'Zero',
          kind: 'NET_VALUE',
          targetAmount: '0',
          currency: 'BRL'
        });

      assert.equal(zeroTarget.status, Errors.VALIDATION.status);

      const excessiveReturn = await client
        .post('/v1/portfolio/goals')
        .set(bearer(owner.accessToken))
        .send({
          portfolioId: owner.portfolio.id,
          name: 'Too High',
          kind: 'NET_VALUE',
          targetAmount: '10000',
          currency: 'BRL',
          expectedAnnualReturn: '11'
        });

      assert.equal(excessiveReturn.status, Errors.VALIDATION.status);

      const invalidSimulate = await client
        .post('/v1/portfolio/goals/simulate')
        .set(bearer(owner.accessToken))
        .send({ monthlyContribution: '500' });

      assert.equal(invalidSimulate.status, Errors.VALIDATION.status);

      const repeatedTargets = await client
        .put('/v1/portfolio/allocation/asset-targets')
        .set(bearer(owner.accessToken))
        .send({
          portfolioId: owner.portfolio.id,
          targets: [
            { symbol: 'ITUB4', share: '0.5', tolerance: '0.05' },
            { symbol: 'ITUB4', share: '0.5', tolerance: '0.05' }
          ]
        });

      assert.equal(repeatedTargets.status, Errors.VALIDATION.status);

      const zeroTolerance = await client
        .put('/v1/portfolio/allocation/asset-targets')
        .set(bearer(owner.accessToken))
        .send({
          portfolioId: owner.portfolio.id,
          targets: [{ symbol: 'ITUB4', share: '1', tolerance: '0' }]
        });

      assert.equal(zeroTolerance.status, Errors.VALIDATION.status);

      const highTolerance = await client
        .put('/v1/portfolio/allocation/asset-targets')
        .set(bearer(owner.accessToken))
        .send({
          portfolioId: owner.portfolio.id,
          targets: [{ symbol: 'ITUB4', share: '1', tolerance: '1.5' }]
        });

      assert.equal(highTolerance.status, Errors.VALIDATION.status);

      const createdGoal = await client
        .post('/v1/portfolio/goals')
        .set(bearer(owner.accessToken))
        .send({
          portfolioId: owner.portfolio.id,
          name: 'Privada',
          kind: 'NET_VALUE',
          targetAmount: '50000',
          currency: 'BRL'
        });

      assert.equal(createdGoal.status, 201, JSON.stringify(createdGoal.body));
      const goalId = createdGoal.body.goal.id as string;

      const crossUserPatch = await client
        .patch(`/v1/portfolio/goals/${goalId}`)
        .set(bearer(intruder.accessToken))
        .send({ name: 'Hijacked' });

      assert.equal(crossUserPatch.status, Errors.NOT_FOUND.status);

      const crossUserDelete = await client
        .delete(`/v1/portfolio/goals/${goalId}`)
        .set(bearer(intruder.accessToken));

      assert.equal(crossUserDelete.status, Errors.NOT_FOUND.status);

      const crossUserSimulate = await client
        .post('/v1/portfolio/goals/simulate')
        .set(bearer(intruder.accessToken))
        .send({ goalId, monthlyContribution: '500' });

      assert.equal(crossUserSimulate.status, Errors.NOT_FOUND.status);

      const crossUserTargets = await client
        .put('/v1/portfolio/allocation/asset-targets')
        .set(bearer(intruder.accessToken))
        .send({
          portfolioId: owner.portfolio.id,
          targets: [{ symbol: 'ITUB4', share: '1', tolerance: '0.05' }]
        });

      assert.equal(crossUserTargets.status, Errors.NOT_FOUND.status);
    });
  });
});
