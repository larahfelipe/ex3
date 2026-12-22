import assert from 'node:assert/strict';
import { before, describe, it, type TestContext } from 'node:test';

import {
  Errors,
  FinanceMessages,
  PortfolioMessages,
  UploadRoutes,
  UserMessages
} from '@/config';
import {
  addDays,
  addMonths,
  formatCalendarDay,
  formatCalendarMonth,
  startOfMonth,
  utcToday
} from '@/domain/CalendarDay';
import { PrismaClient } from '@/infra/database/PrismaClient';
import { YahooFinanceProvider } from '@/infra/market-data';
import { apiRequest, bearer, signInWithPortfolio } from '@/test/ApiClient';
import { FakeMarketDataProvider } from '@/test/FakeMarketDataProvider';
import {
  createInstrument,
  createPortfolio,
  FIXTURE_PASSWORD
} from '@/test/Fixtures';
import { registerIntegrationHooks } from '@/test/IntegrationHooks';

const prismaClient = PrismaClient.getInstance();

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

describe('expanded portfolio, finance and user capabilities', () => {
  let client: Awaited<ReturnType<typeof apiRequest>>;

  registerIntegrationHooks();

  before(async () => {
    client = await apiRequest();
  });

  describe('fixed income, economic benchmarks and real return', () => {
    it('creates a fixed-income asset, values it on the curve with tax estimate and serves CDI benchmark + real return', async (t) => {
      const { accessToken, portfolio } = await signInWithPortfolio();
      const today = utcToday();
      const issueDate = formatCalendarDay(addDays(today, -30));
      const maturityDate = formatCalendarDay(addDays(today, 365));

      const cdiPoints = Array.from({ length: 31 }, (_, index) => ({
        series: 'CDI' as const,
        date: addDays(today, -30 + index),
        value: '0.05',
        source: 'bcb-sgs'
      }));
      const ipcaStart = startOfMonth(addMonths(today, -2));
      const ipcaPoints = [0, 1, 2].map((offset) => ({
        series: 'IPCA' as const,
        date: addMonths(ipcaStart, offset),
        value: '0.50',
        source: 'bcb-sgs'
      }));

      await prismaClient.economicSeriesPoint.createMany({
        data: [...cdiPoints, ...ipcaPoints]
      });

      const created = await client
        .post('/v1/asset')
        .set(bearer(accessToken))
        .send({
          portfolioId: portfolio.id,
          symbol: 'CDB110',
          fixedIncome: {
            name: 'CDB Banco Teste 110% CDI',
            type: 'BOND',
            currency: 'BRL',
            indexer: 'CDI_PERCENT',
            rate: '110',
            issueDate,
            maturityDate,
            liquidity: 'D+0',
            isTaxExempt: false
          }
        });

      assert.equal(created.status, 201, JSON.stringify(created.body));

      const buy = await client
        .post('/v1/transaction')
        .set(bearer(accessToken))
        .send({
          portfolioId: portfolio.id,
          assetSymbol: 'CDB110',
          type: 'BUY',
          quantity: '10000',
          unitPrice: '1',
          currency: 'BRL',
          executedAt: `${issueDate}T12:00:00.000Z`
        });

      assert.equal(buy.status, 201, JSON.stringify(buy.body));

      const marketData = new FakeMarketDataProvider({});
      mockMarketData(t, marketData);

      const position = await client
        .get('/v1/portfolio/positions/CDB110')
        .query({ portfolioId: portfolio.id })
        .set(bearer(accessToken));

      assert.equal(position.status, 200, JSON.stringify(position.body));
      assert.equal(position.body.fixedIncome.indexer, 'CDI_PERCENT');
      assert.equal(position.body.fixedIncome.rate, '110');
      assert.ok(
        Number(position.body.marketValue) > 10000,
        JSON.stringify(position.body)
      );
      assert.equal(position.body.fixedIncome.taxEstimate.taxRate, '0.225');
      assert.ok(
        Number(position.body.fixedIncome.taxEstimate.estimatedTax) > 0,
        JSON.stringify(position.body.fixedIncome.taxEstimate)
      );
      assert.ok(
        Number(position.body.fixedIncome.taxEstimate.netMarketValue) <
          Number(position.body.marketValue)
      );

      const perf = await client
        .get('/v1/portfolio/performance')
        .query({
          portfolioId: portfolio.id,
          range: '1M',
          benchmark: 'CDI',
          realReturn: 'true'
        })
        .set(bearer(accessToken));

      assert.equal(perf.status, 200, JSON.stringify(perf.body));
      assert.equal(perf.body.benchmark.symbol, 'CDI');
      assert.ok(
        perf.body.benchmark.series.length > 0,
        JSON.stringify(perf.body)
      );
      assert.equal(perf.body.realReturn, true);
      assert.equal(perf.body.inflationAvailable, true);
      assert.ok(perf.body.series.length > 0);
    });
  });

  describe('corporate actions and ticker history', () => {
    it('applies SPLIT, TRANSFER_IN and TRANSFER_OUT, migrates tickers with alias history and resolves aliases on CSV import', async () => {
      const { user, accessToken, portfolio } = await signInWithPortfolio();

      await createInstrument({
        symbol: 'OLDT3',
        name: 'Old Corp',
        type: 'STOCK',
        currency: 'BRL',
        ownerId: user.id
      });

      const created = await client
        .post('/v1/asset')
        .set(bearer(accessToken))
        .send({ portfolioId: portfolio.id, symbol: 'OLDT3' });

      assert.equal(created.status, 201, JSON.stringify(created.body));

      const buy = await client
        .post('/v1/transaction')
        .set(bearer(accessToken))
        .send({
          portfolioId: portfolio.id,
          assetSymbol: 'OLDT3',
          type: 'BUY',
          quantity: '10',
          unitPrice: '50',
          currency: 'BRL',
          executedAt: '2026-01-10T12:00:00.000Z'
        });

      assert.equal(buy.status, 201, JSON.stringify(buy.body));

      const split = await client
        .post('/v1/transaction')
        .set(bearer(accessToken))
        .send({
          portfolioId: portfolio.id,
          assetSymbol: 'OLDT3',
          type: 'SPLIT',
          quantity: '2',
          unitPrice: '0',
          currency: 'BRL',
          executedAt: '2026-01-15T12:00:00.000Z'
        });

      assert.equal(split.status, 201, JSON.stringify(split.body));

      const transferIn = await client
        .post('/v1/transaction')
        .set(bearer(accessToken))
        .send({
          portfolioId: portfolio.id,
          assetSymbol: 'OLDT3',
          type: 'TRANSFER_IN',
          quantity: '10',
          unitPrice: '40',
          currency: 'BRL',
          executedAt: '2026-01-20T12:00:00.000Z'
        });

      assert.equal(transferIn.status, 201, JSON.stringify(transferIn.body));

      const transferOut = await client
        .post('/v1/transaction')
        .set(bearer(accessToken))
        .send({
          portfolioId: portfolio.id,
          assetSymbol: 'OLDT3',
          type: 'TRANSFER_OUT',
          quantity: '5',
          unitPrice: '0',
          currency: 'BRL',
          executedAt: '2026-01-25T12:00:00.000Z'
        });

      assert.equal(transferOut.status, 201, JSON.stringify(transferOut.body));

      await createInstrument({
        symbol: 'NEWT3',
        name: 'New Corp',
        type: 'STOCK',
        currency: 'BRL',
        ownerId: user.id
      });

      const migrated = await client
        .patch('/v1/asset/OLDT3')
        .set(bearer(accessToken))
        .send({ portfolioId: portfolio.id, newSymbol: 'NEWT3' });

      assert.equal(migrated.status, 200, JSON.stringify(migrated.body));

      const detail = await client
        .get('/v1/portfolio/positions/NEWT3')
        .query({ portfolioId: portfolio.id })
        .set(bearer(accessToken));

      assert.equal(detail.status, 200, JSON.stringify(detail.body));
      assert.equal(detail.body.quantity, '25');
      assert.equal(detail.body.averageCost, '30');
      assert.equal(detail.body.aliases.length, 1);
      assert.equal(detail.body.aliases[0].oldSymbol, 'OLDT3');

      const csv = [
        'Data;Tipo;Ativo;Quantidade;Preço;Taxas;Moeda',
        '2026-02-01;BUY;OLDT3;5;30;0;BRL'
      ].join('\n');
      const preview = await client
        .post(UploadRoutes.TRANSACTION_IMPORT_PREVIEW)
        .set(bearer(accessToken))
        .send({
          portfolioId: portfolio.id,
          file: {
            name: 'alias.csv',
            content: Buffer.from(csv, 'utf8').toString('base64')
          }
        });

      assert.equal(preview.status, 200, JSON.stringify(preview.body));
      const previewData = preview.body.preview ?? preview.body;
      assert.equal(previewData.rows[0].status, 'ready');
      assert.equal(previewData.assets[0].resolution, 'held');
      assert.equal(previewData.assets[0].name, 'New Corp');

      const imported = await client
        .post(UploadRoutes.TRANSACTION_IMPORT)
        .set(bearer(accessToken))
        .send({
          portfolioId: portfolio.id,
          file: {
            name: 'alias.csv',
            content: Buffer.from(csv, 'utf8').toString('base64')
          },
          selectedKeys: previewData.selectedKeys
        });

      assert.equal(imported.status, 201, JSON.stringify(imported.body));

      const afterImport = await client
        .get('/v1/portfolio/positions/NEWT3')
        .query({ portfolioId: portfolio.id })
        .set(bearer(accessToken));

      assert.equal(afterImport.status, 200);
      assert.equal(afterImport.body.quantity, '30');
    });
  });

  describe('consolidated portfolio, goals, tolerance bands and asset targets', () => {
    it('consolidates multiple portfolios, evaluates goals, tolerance bands and asset-level contribution split', async (t) => {
      const {
        user,
        accessToken,
        portfolio: main
      } = await signInWithPortfolio();
      const second = await createPortfolio(user.id, {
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
      const marketData = new FakeMarketDataProvider({
        ITUB4: [{ price: '30', currency: 'BRL', timestamp: quotedAt }],
        VOO: [{ price: '500', currency: 'USD', timestamp: quotedAt }],
        USDBRL: [{ price: '5', currency: 'BRL', timestamp: quotedAt }]
      });
      mockMarketData(t, marketData);

      for (const [portfolioId, symbol, quantity, unitPrice, currency] of [
        [main.id, 'ITUB4', '100', '25', 'BRL'],
        [main.id, 'VOO', '2', '450', 'USD'],
        [second.id, 'VOO', '2', '480', 'USD']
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

      const consolidated = await client
        .get('/v1/portfolios/consolidated')
        .query({ currency: 'BRL' })
        .set(bearer(accessToken));

      assert.equal(consolidated.status, 200, JSON.stringify(consolidated.body));
      assert.equal(consolidated.body.overview.portfolioCount, 2);
      assert.equal(consolidated.body.overview.totalValue, '13000');
      assert.equal(consolidated.body.byPortfolio.length, 2);
      const mergedVoo = consolidated.body.allocation.byAsset.find(
        (item: { symbol: string }) => item.symbol === 'VOO'
      );
      assert.equal(mergedVoo.marketValue, '10000');

      const savedTargets = await client
        .put('/v1/portfolio/allocation/targets')
        .set(bearer(accessToken))
        .send({
          portfolioId: main.id,
          targets: [
            { type: 'STOCK', share: '0.5', tolerance: '0.05' },
            { type: 'ETF', share: '0.5', tolerance: '0.05' }
          ]
        });

      assert.equal(savedTargets.status, 200, JSON.stringify(savedTargets.body));
      assert.equal(savedTargets.body.targets[0].tolerance, '0.05');

      const assetTargets = await client
        .put('/v1/portfolio/allocation/asset-targets')
        .set(bearer(accessToken))
        .send({
          portfolioId: main.id,
          targets: [
            { symbol: 'ITUB4', share: '1', tolerance: '0.05' },
            { symbol: 'VOO', share: '1', tolerance: '0.05' }
          ]
        });

      assert.equal(assetTargets.status, 200, JSON.stringify(assetTargets.body));

      const allocation = await client
        .get('/v1/portfolio/allocation')
        .query({ portfolioId: main.id })
        .set(bearer(accessToken));

      assert.equal(allocation.status, 200, JSON.stringify(allocation.body));
      assert.deepEqual(
        allocation.body.assetTargets.map(
          (row: Record<string, string | boolean>) => [
            row.symbol,
            row.type,
            row.classAllocation,
            row.portfolioTarget,
            row.isOutsideBand
          ]
        ),
        [
          ['VOO', 'ETF', '1', '0.5', false],
          ['ITUB4', 'STOCK', '1', '0.5', false]
        ]
      );

      const split = await client
        .get('/v1/portfolio/allocation/contribution')
        .query({ portfolioId: main.id, amount: '2000', scope: 'asset' })
        .set(bearer(accessToken));

      assert.equal(split.status, 200, JSON.stringify(split.body));
      const itubPlan = split.body.byAsset.find(
        (row: { symbol: string }) => row.symbol === 'ITUB4'
      );
      assert.equal(itubPlan.contribution, '2000');

      const createdGoal = await client
        .post('/v1/portfolio/goals')
        .set(bearer(accessToken))
        .send({
          portfolioId: main.id,
          name: 'Independência',
          kind: 'NET_VALUE',
          targetAmount: '16000',
          currency: 'BRL',
          targetDate: formatCalendarDay(addMonths(utcToday(), 12))
        });

      assert.equal(createdGoal.status, 201, JSON.stringify(createdGoal.body));
      assert.equal(createdGoal.body.message, PortfolioMessages.GOAL_CREATED);

      const goals = await client
        .get('/v1/portfolio/goals')
        .query({ portfolioId: main.id })
        .set(bearer(accessToken));

      assert.equal(goals.status, 200, JSON.stringify(goals.body));
      assert.equal(goals.body.goals.length, 1);
      assert.equal(goals.body.goals[0].currentAmount, '8000');
      assert.equal(goals.body.goals[0].progress, '0.5');

      const deletedGoal = await client
        .delete(`/v1/portfolio/goals/${createdGoal.body.goal.id}`)
        .set(bearer(accessToken));

      assert.equal(deletedGoal.status, 200);
    });
  });

  describe('finances income, cash flow, category budgets and credit card statements', () => {
    it('tracks incomes, recurring incomes, projected cash flow, budgets with rollover/copy and card statement batch payment', async () => {
      const { accessToken } = await signInWithPortfolio();
      const today = utcToday();
      const todayStr = formatCalendarDay(today);
      const currentMonth = formatCalendarMonth(today);
      const prevMonth = formatCalendarMonth(addMonths(startOfMonth(today), -1));
      const nextMonth = formatCalendarMonth(addMonths(startOfMonth(today), 1));

      const recurringIncome = await client
        .post('/v1/finances/recurring-incomes')
        .set(bearer(accessToken))
        .send({
          description: 'Salário',
          category: 'SALARY',
          amount: '10000',
          currency: 'BRL',
          frequency: 'MONTHLY',
          startDate: todayStr
        });

      assert.equal(
        recurringIncome.status,
        201,
        JSON.stringify(recurringIncome.body)
      );

      const incomes = await client
        .get('/v1/finances/incomes')
        .set(bearer(accessToken));

      assert.equal(incomes.status, 200, JSON.stringify(incomes.body));
      assert.ok(incomes.body.items.length >= 1);

      const received = await client
        .post(`/v1/finances/incomes/${incomes.body.items[0].id}/receive`)
        .set(bearer(accessToken))
        .send({ receivedOn: todayStr });

      assert.equal(received.status, 200, JSON.stringify(received.body));
      assert.equal(received.body.income.status, 'RECEIVED');

      const eloCard = await client
        .post('/v1/finances/credit-cards')
        .set(bearer(accessToken))
        .send({
          name: 'Bradesco Elo',
          lastFourDigits: '5678',
          brand: 'ELO',
          closingDay: 5,
          dueDay: 15,
          creditLimit: '5000',
          currency: 'BRL'
        });

      assert.equal(eloCard.status, 201, JSON.stringify(eloCard.body));
      const cardId = eloCard.body.id as string;

      const cardPurchaseDay = `${currentMonth}-02`;
      const bill1 = await client
        .post('/v1/finances/expenses')
        .set(bearer(accessToken))
        .send({
          description: 'Supermercado',
          category: 'FOOD',
          amount: '900',
          currency: 'BRL',
          dueDate: cardPurchaseDay,
          creditCardId: cardId
        });
      const bill2 = await client
        .post('/v1/finances/expenses')
        .set(bearer(accessToken))
        .send({
          description: 'Restaurante',
          category: 'FOOD',
          amount: '300',
          currency: 'BRL',
          dueDate: cardPurchaseDay,
          creditCardId: cardId
        });

      assert.equal(bill1.status, 201, JSON.stringify(bill1.body));
      assert.equal(bill2.status, 201, JSON.stringify(bill2.body));

      const cards = await client
        .get('/v1/finances/credit-cards')
        .set(bearer(accessToken));

      assert.equal(cards.status, 200);
      assert.equal(cards.body[0].committedLimit, '1200');
      assert.equal(cards.body[0].availableLimit, '3800');

      const statements = await client
        .get(`/v1/finances/credit-cards/${cardId}/statements`)
        .query({ month: currentMonth })
        .set(bearer(accessToken));

      assert.equal(statements.status, 200, JSON.stringify(statements.body));
      assert.equal(statements.body.items.length, 2);
      assert.equal(statements.body.statements[0].totalAmount, '1200');

      await client.put('/v1/finances/budgets').set(bearer(accessToken)).send({
        category: 'FOOD',
        currency: 'BRL',
        month: prevMonth,
        amount: '1000',
        rollover: false
      });
      await client.put('/v1/finances/budgets').set(bearer(accessToken)).send({
        category: 'FOOD',
        currency: 'BRL',
        month: currentMonth,
        amount: '1000',
        rollover: true
      });

      const budgets = await client
        .get('/v1/finances/budgets')
        .query({ month: currentMonth, currency: 'BRL' })
        .set(bearer(accessToken));

      assert.equal(budgets.status, 200, JSON.stringify(budgets.body));
      assert.equal(budgets.body.budgets[0].rolloverAmount, '1000');
      assert.equal(budgets.body.budgets[0].effectiveLimit, '2000');
      assert.equal(budgets.body.budgets[0].spent, '1200');
      assert.equal(budgets.body.budgets[0].status, 'OK');

      const copied = await client
        .post('/v1/finances/budgets/copy')
        .set(bearer(accessToken))
        .send({ fromMonth: currentMonth, toMonth: nextMonth });

      assert.equal(copied.status, 200, JSON.stringify(copied.body));
      assert.equal(copied.body.copiedCount, 1);

      await client.put('/v1/finances/budgets').set(bearer(accessToken)).send({
        category: 'FOOD',
        currency: 'BRL',
        month: currentMonth,
        amount: '1000',
        rollover: false
      });

      const notifications = await client
        .get('/v1/finances/notifications')
        .set(bearer(accessToken));

      assert.equal(notifications.status, 200);
      assert.equal(notifications.body.budgetAlerts.length, 1);
      assert.equal(notifications.body.budgetAlerts[0].kind, 'BUDGET_EXCEEDED');

      const cashFlow = await client
        .get('/v1/finances/cash-flow')
        .query({ currency: 'BRL', months: 6 })
        .set(bearer(accessToken));

      assert.equal(cashFlow.status, 200, JSON.stringify(cashFlow.body));
      assert.equal(cashFlow.body.months.length, 6);
      assert.equal(cashFlow.body.months[0].plannedIncome, '10000');
      assert.equal(cashFlow.body.months[0].plannedExpenses, '1200');
      assert.equal(cashFlow.body.months[0].netPlanned, '8800');

      const paid = await client
        .post(
          `/v1/finances/credit-cards/${cardId}/statements/${currentMonth}/pay`
        )
        .set(bearer(accessToken))
        .send({ paidOn: todayStr, method: 'PIX' });

      assert.equal(paid.status, 200, JSON.stringify(paid.body));
      assert.equal(paid.body.paidCount, 2);
      assert.equal(paid.body.totalPaid, '1200');
      assert.equal(paid.body.message, FinanceMessages.STATEMENT_PAID);

      const doublePay = await client
        .post(
          `/v1/finances/credit-cards/${cardId}/statements/${currentMonth}/pay`
        )
        .set(bearer(accessToken))
        .send({ paidOn: todayStr });

      assert.equal(doublePay.status, Errors.CONFLICT.status);
    });
  });

  describe('user theme preference and read-only net worth', () => {
    it('persists user theme and computes net worth across investments and open liabilities', async (t) => {
      const { accessToken, portfolio } = await signInWithPortfolio();
      const todayStr = formatCalendarDay(utcToday());

      const updatedTheme = await client
        .patch('/v1/user')
        .set(bearer(accessToken))
        .send({ theme: 'light' });

      assert.equal(updatedTheme.status, 200, JSON.stringify(updatedTheme.body));
      assert.equal(updatedTheme.body.user.theme, 'light');
      assert.equal(updatedTheme.body.message, UserMessages.UPDATED);

      const invalidTheme = await client
        .patch('/v1/user')
        .set(bearer(accessToken))
        .send({ theme: 'neon' });

      assert.equal(invalidTheme.status, Errors.VALIDATION.status);

      await createInstrument({
        symbol: 'VALE3',
        name: 'Vale SA',
        type: 'STOCK',
        currency: 'BRL'
      });

      const marketData = new FakeMarketDataProvider({
        VALE3: [{ price: '60', currency: 'BRL', timestamp: new Date() }]
      });
      mockMarketData(t, marketData);

      await client
        .post('/v1/asset')
        .set(bearer(accessToken))
        .send({ portfolioId: portfolio.id, symbol: 'VALE3' });
      const buyVale = await client
        .post('/v1/transaction')
        .set(bearer(accessToken))
        .send({
          portfolioId: portfolio.id,
          assetSymbol: 'VALE3',
          type: 'BUY',
          quantity: '100',
          unitPrice: '50',
          currency: 'BRL',
          executedAt: '2026-01-10T12:00:00.000Z'
        });

      assert.equal(buyVale.status, 201, JSON.stringify(buyVale.body));

      await client.post('/v1/finances/expenses').set(bearer(accessToken)).send({
        description: 'Aluguel',
        category: 'HOUSING',
        amount: '1500',
        currency: 'BRL',
        dueDate: todayStr
      });

      const netWorth = await client
        .get('/v1/net-worth')
        .query({ currency: 'BRL' })
        .set(bearer(accessToken));

      assert.equal(netWorth.status, 200, JSON.stringify(netWorth.body));
      assert.equal(netWorth.body.isComplete, true);
      assert.equal(netWorth.body.assets.total, '6000');
      assert.equal(netWorth.body.liabilities.total, '1500');
      assert.equal(netWorth.body.netWorth, '4500');

      const deleted = await client
        .delete('/v1/user')
        .set(bearer(accessToken))
        .send({ password: FIXTURE_PASSWORD });

      assert.equal(deleted.status, 200, JSON.stringify(deleted.body));
    });
  });
});
