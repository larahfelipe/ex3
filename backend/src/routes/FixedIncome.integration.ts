import assert from 'node:assert/strict';
import { before, describe, it, type TestContext } from 'node:test';

import { AssetMessages, Errors, InstrumentMessages } from '@/config';
import {
  brazilianToday,
  isBrazilianBusinessDay,
  previousBrazilianBusinessDay
} from '@/domain/BrazilianCalendar';
import {
  addDays,
  addMonths,
  formatCalendarDay,
  formatCalendarMonth,
  startOfMonth
} from '@/domain/CalendarDay';
import { PrismaClient } from '@/infra/database/PrismaClient';
import { YahooFinanceProvider } from '@/infra/market-data';
import { apiRequest, bearer, signInWithPortfolio } from '@/test/ApiClient';
import { FakeMarketDataProvider } from '@/test/FakeMarketDataProvider';
import { createInstrument } from '@/test/Fixtures';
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

const seedDailySeriesThrough = async (
  series: 'CDI' | 'SELIC',
  from: Date,
  inclusiveEnd: Date,
  value: string
) => {
  const points: Array<{
    series: 'CDI' | 'SELIC';
    date: Date;
    value: string;
    source: string;
  }> = [];

  for (
    let cursor = from;
    cursor.getTime() <= inclusiveEnd.getTime();
    cursor = addDays(cursor, 1)
  )
    if (isBrazilianBusinessDay(cursor))
      points.push({ series, date: cursor, value, source: 'bcb-sgs' });

  if (points.length > 0)
    await prismaClient.economicSeriesPoint.createMany({ data: points });
};

describe('fixed income, economic benchmarks and real return', () => {
  let client: Awaited<ReturnType<typeof apiRequest>>;

  registerIntegrationHooks();

  before(async () => {
    client = await apiRequest();
  });

  it('creates a 16-char fixed-income asset, accrues D-1 CDI on the curve and updates valuation after editing terms', async (t) => {
    const { accessToken, portfolio } = await signInWithPortfolio();
    const today = brazilianToday();
    const issueDay = addDays(today, -30);
    const issueDate = formatCalendarDay(issueDay);
    const maturityDate = formatCalendarDay(addDays(today, 365));
    const publishedThrough = previousBrazilianBusinessDay(today);
    const symbol = 'CDBBANCO2028110A';

    assert.equal(symbol.length, 16);

    await seedDailySeriesThrough('CDI', issueDay, publishedThrough, '0.05');
    mockMarketData(t, new FakeMarketDataProvider({}));

    const created = await client
      .post('/v1/asset')
      .set(bearer(accessToken))
      .send({
        portfolioId: portfolio.id,
        symbol,
        fixedIncome: {
          name: 'CDB Banco 2028 110% CDI',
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
    assert.equal(created.body.asset.symbol, symbol);

    const buy = await client
      .post('/v1/transaction')
      .set(bearer(accessToken))
      .send({
        portfolioId: portfolio.id,
        assetSymbol: symbol,
        type: 'BUY',
        quantity: '10000',
        unitPrice: '1',
        currency: 'BRL',
        executedAt: `${issueDate}T12:00:00.000Z`
      });

    assert.equal(buy.status, 201, JSON.stringify(buy.body));

    const beforeEdit = await client
      .get(`/v1/portfolio/positions/${symbol}`)
      .query({ portfolioId: portfolio.id })
      .set(bearer(accessToken));

    assert.equal(beforeEdit.status, 200, JSON.stringify(beforeEdit.body));
    assert.equal(beforeEdit.body.quote.currency, 'BRL');
    assert.ok(
      Number(beforeEdit.body.quote.price) > 1,
      JSON.stringify(beforeEdit.body.quote)
    );
    assert.ok(
      Number(beforeEdit.body.marketValue) > 10000,
      JSON.stringify(beforeEdit.body)
    );
    assert.equal(beforeEdit.body.fixedIncome.indexer, 'CDI_PERCENT');
    assert.equal(beforeEdit.body.fixedIncome.rate, '110');
    assert.equal(beforeEdit.body.fixedIncome.curveStatus.isPartial, false);
    assert.equal(beforeEdit.body.fixedIncome.curveStatus.isEstimated, false);
    assert.ok(beforeEdit.body.fixedIncome.curveStatus.lastIndexDate !== null);

    if (isBrazilianBusinessDay(today)) {
      assert.ok(
        Number(beforeEdit.body.quote.dayChange) > 0,
        JSON.stringify(beforeEdit.body.quote)
      );
      assert.equal(
        beforeEdit.body.fixedIncome.curveStatus.lastIndexDate,
        formatCalendarDay(publishedThrough)
      );

      const overview = await client
        .get('/v1/portfolio/overview')
        .query({ portfolioId: portfolio.id })
        .set(bearer(accessToken));

      assert.equal(overview.status, 200, JSON.stringify(overview.body));
      assert.ok(
        Number(overview.body.dayChange) > 0,
        JSON.stringify(overview.body)
      );
    }

    const updated = await client
      .patch(`/v1/asset/${symbol}`)
      .set(bearer(accessToken))
      .send({
        portfolioId: portfolio.id,
        fixedIncome: {
          name: 'CDB Banco 2028 130% CDI',
          rate: '130',
          liquidity: 'D+1',
          isTaxExempt: true
        }
      });

    assert.equal(updated.status, 200, JSON.stringify(updated.body));
    assert.equal(updated.body.message, AssetMessages.UPDATED);

    const afterEdit = await client
      .get(`/v1/portfolio/positions/${symbol}`)
      .query({ portfolioId: portfolio.id })
      .set(bearer(accessToken));

    assert.equal(afterEdit.status, 200, JSON.stringify(afterEdit.body));
    assert.equal(afterEdit.body.name, 'CDB Banco 2028 130% CDI');
    assert.equal(afterEdit.body.fixedIncome.rate, '130');
    assert.equal(afterEdit.body.fixedIncome.liquidity, 'D+1');
    assert.equal(afterEdit.body.fixedIncome.isTaxExempt, true);
    assert.ok(
      Number(afterEdit.body.marketValue) > Number(beforeEdit.body.marketValue),
      JSON.stringify({
        before: beforeEdit.body.marketValue,
        after: afterEdit.body.marketValue
      })
    );
    assert.equal(afterEdit.body.fixedIncome.taxEstimate.taxRate, '0');
    assert.equal(afterEdit.body.fixedIncome.taxEstimate.estimatedTax, '0');
  });

  it('prices regressive tax from the FIFO buy lot date rather than the older bond issue date', async (t) => {
    const { accessToken, portfolio } = await signInWithPortfolio();
    const today = brazilianToday();
    const issueDate = formatCalendarDay(addDays(today, -800));
    const purchaseDate = formatCalendarDay(addDays(today, -30));
    const maturityDate = formatCalendarDay(addDays(today, 365));
    const symbol = 'TESOUROPRE2030AA';

    mockMarketData(t, new FakeMarketDataProvider({}));

    const created = await client
      .post('/v1/asset')
      .set(bearer(accessToken))
      .send({
        portfolioId: portfolio.id,
        symbol,
        fixedIncome: {
          name: 'Tesouro Prefixado 2030',
          type: 'TREASURY',
          currency: 'BRL',
          indexer: 'PREFIXED',
          rate: '12',
          issueDate,
          maturityDate,
          isTaxExempt: false
        }
      });

    assert.equal(created.status, 201, JSON.stringify(created.body));

    const buy = await client
      .post('/v1/transaction')
      .set(bearer(accessToken))
      .send({
        portfolioId: portfolio.id,
        assetSymbol: symbol,
        type: 'BUY',
        quantity: '1000',
        unitPrice: '1',
        currency: 'BRL',
        executedAt: `${purchaseDate}T12:00:00.000Z`
      });

    assert.equal(buy.status, 201, JSON.stringify(buy.body));

    const position = await client
      .get(`/v1/portfolio/positions/${symbol}`)
      .query({ portfolioId: portfolio.id })
      .set(bearer(accessToken));

    assert.equal(position.status, 200, JSON.stringify(position.body));
    assert.equal(position.body.fixedIncome.taxEstimate.holdingDays, 30);
    assert.equal(position.body.fixedIncome.taxEstimate.taxRate, '0.225');
    assert.ok(
      Number(position.body.fixedIncome.taxEstimate.estimatedTax) > 0,
      JSON.stringify(position.body.fixedIncome.taxEstimate)
    );
    assert.ok(
      Number(position.body.fixedIncome.taxEstimate.netMarketValue) <
        Number(position.body.marketValue)
    );
  });

  it('rejects invalid fixed-income inputs, duplicate symbols, non-fixed-income edits and cross-user updates', async () => {
    const owner = await signInWithPortfolio('fi-owner@ex3.app');
    const intruder = await signInWithPortfolio('fi-intruder@ex3.app');
    const today = brazilianToday();
    const issueDate = formatCalendarDay(addDays(today, -30));
    const beforeIssue = formatCalendarDay(addDays(today, -35));
    const maturityDate = formatCalendarDay(addDays(today, 365));

    const validFixedIncome = {
      name: 'CDB Validacao',
      type: 'BOND',
      currency: 'BRL',
      indexer: 'CDI_PERCENT',
      rate: '105',
      issueDate,
      maturityDate,
      isTaxExempt: false
    };

    const zeroRate = await client
      .post('/v1/asset')
      .set(bearer(owner.accessToken))
      .send({
        portfolioId: owner.portfolio.id,
        symbol: 'CDBZERO1',
        fixedIncome: { ...validFixedIncome, rate: '0' }
      });

    assert.equal(zeroRate.status, Errors.VALIDATION.status);

    const nonBrl = await client
      .post('/v1/asset')
      .set(bearer(owner.accessToken))
      .send({
        portfolioId: owner.portfolio.id,
        symbol: 'CDBUSD01',
        fixedIncome: { ...validFixedIncome, currency: 'USD' }
      });

    assert.equal(nonBrl.status, Errors.VALIDATION.status);

    const equalDates = await client
      .post('/v1/asset')
      .set(bearer(owner.accessToken))
      .send({
        portfolioId: owner.portfolio.id,
        symbol: 'CDBEQL01',
        fixedIncome: { ...validFixedIncome, maturityDate: issueDate }
      });

    assert.equal(equalDates.status, Errors.VALIDATION.status);

    const earlyApplication = await client
      .post('/v1/asset')
      .set(bearer(owner.accessToken))
      .send({
        portfolioId: owner.portfolio.id,
        symbol: 'CDBAPP01',
        fixedIncome: { ...validFixedIncome, applicationDate: beforeIssue }
      });

    assert.equal(earlyApplication.status, Errors.VALIDATION.status);

    const longEquitySymbol = await client
      .post('/v1/asset')
      .set(bearer(owner.accessToken))
      .send({
        portfolioId: owner.portfolio.id,
        symbol: 'ABCDEFG'
      });

    assert.equal(longEquitySymbol.status, Errors.VALIDATION.status);

    const created = await client
      .post('/v1/asset')
      .set(bearer(owner.accessToken))
      .send({
        portfolioId: owner.portfolio.id,
        symbol: 'CDBVALID202801',
        fixedIncome: validFixedIncome
      });

    assert.equal(created.status, 201, JSON.stringify(created.body));

    const duplicatePrivate = await client
      .post('/v1/asset')
      .set(bearer(owner.accessToken))
      .send({
        portfolioId: owner.portfolio.id,
        symbol: 'CDBVALID202801',
        fixedIncome: validFixedIncome
      });

    assert.equal(duplicatePrivate.status, Errors.CONFLICT.status);
    assert.equal(
      duplicatePrivate.body.message,
      InstrumentMessages.PRIVATE_ALREADY_EXISTS
    );

    await createInstrument({
      symbol: 'PETR4',
      name: 'Petrobras',
      type: 'STOCK',
      currency: 'BRL'
    });

    const catalogCollision = await client
      .post('/v1/asset')
      .set(bearer(owner.accessToken))
      .send({
        portfolioId: owner.portfolio.id,
        symbol: 'PETR4',
        fixedIncome: validFixedIncome
      });

    assert.equal(catalogCollision.status, Errors.CONFLICT.status);
    assert.equal(
      catalogCollision.body.message,
      InstrumentMessages.ALREADY_EXISTS
    );

    const emptyUpdate = await client
      .patch('/v1/asset/CDBVALID202801')
      .set(bearer(owner.accessToken))
      .send({ portfolioId: owner.portfolio.id, fixedIncome: {} });

    assert.equal(emptyUpdate.status, Errors.VALIDATION.status);

    const zeroRateUpdate = await client
      .patch('/v1/asset/CDBVALID202801')
      .set(bearer(owner.accessToken))
      .send({ portfolioId: owner.portfolio.id, fixedIncome: { rate: '0' } });

    assert.equal(zeroRateUpdate.status, Errors.VALIDATION.status);

    const invalidMaturityUpdate = await client
      .patch('/v1/asset/CDBVALID202801')
      .set(bearer(owner.accessToken))
      .send({
        portfolioId: owner.portfolio.id,
        fixedIncome: { maturityDate: issueDate }
      });

    assert.equal(invalidMaturityUpdate.status, Errors.VALIDATION.status);

    const invalidApplicationUpdate = await client
      .patch('/v1/asset/CDBVALID202801')
      .set(bearer(owner.accessToken))
      .send({
        portfolioId: owner.portfolio.id,
        fixedIncome: { applicationDate: beforeIssue }
      });

    assert.equal(invalidApplicationUpdate.status, Errors.VALIDATION.status);

    const mixedUpdate = await client
      .patch('/v1/asset/CDBVALID202801')
      .set(bearer(owner.accessToken))
      .send({
        portfolioId: owner.portfolio.id,
        newSymbol: 'PETR4',
        fixedIncome: { rate: '120' }
      });

    assert.equal(mixedUpdate.status, Errors.VALIDATION.status);

    await client
      .post('/v1/asset')
      .set(bearer(owner.accessToken))
      .send({ portfolioId: owner.portfolio.id, symbol: 'PETR4' });

    const editEquityAsFixedIncome = await client
      .patch('/v1/asset/PETR4')
      .set(bearer(owner.accessToken))
      .send({
        portfolioId: owner.portfolio.id,
        fixedIncome: { rate: '115' }
      });

    assert.equal(editEquityAsFixedIncome.status, Errors.DOMAIN.status);

    const migrateFixedIncomeTicker = await client
      .patch('/v1/asset/CDBVALID202801')
      .set(bearer(owner.accessToken))
      .send({
        portfolioId: owner.portfolio.id,
        newSymbol: 'PETR4'
      });

    assert.equal(migrateFixedIncomeTicker.status, Errors.DOMAIN.status);

    await client.post('/v1/asset').set(bearer(owner.accessToken)).send({
      portfolioId: owner.portfolio.id,
      symbol: 'CDB01',
      fixedIncome: validFixedIncome
    });

    const migrateEquityIntoFixedIncome = await client
      .patch('/v1/asset/PETR4')
      .set(bearer(owner.accessToken))
      .send({
        portfolioId: owner.portfolio.id,
        newSymbol: 'CDB01'
      });

    assert.equal(migrateEquityIntoFixedIncome.status, Errors.DOMAIN.status);

    const crossUserEdit = await client
      .patch('/v1/asset/CDBVALID202801')
      .set(bearer(intruder.accessToken))
      .send({
        portfolioId: owner.portfolio.id,
        fixedIncome: { rate: '999' }
      });

    assert.equal(crossUserEdit.status, Errors.NOT_FOUND.status);
  });

  it('serves series:CDI, series:IPCA, series:SELIC benchmarks, estimates short-window real return, disambiguates homonymous symbols and rejects invalid benchmarks', async (t) => {
    const { accessToken, portfolio } = await signInWithPortfolio();
    const today = brazilianToday();
    const issueDay = addDays(today, -35);
    const issueDate = formatCalendarDay(issueDay);
    const twoMonthsAgo = startOfMonth(addMonths(today, -2));

    await seedDailySeriesThrough('CDI', issueDay, today, '0.04');
    await seedDailySeriesThrough('SELIC', issueDay, today, '0.045');
    await prismaClient.economicSeriesPoint.create({
      data: {
        series: 'IPCA',
        date: twoMonthsAgo,
        value: '0.50',
        source: 'bcb-sgs'
      }
    });

    const created = await client
      .post('/v1/asset')
      .set(bearer(accessToken))
      .send({
        portfolioId: portfolio.id,
        symbol: 'PREBENCH202901',
        fixedIncome: {
          name: 'Prefixado Benchmark Test',
          type: 'BOND',
          currency: 'BRL',
          indexer: 'PREFIXED',
          rate: '12',
          issueDate,
          maturityDate: formatCalendarDay(addDays(today, 365)),
          isTaxExempt: false
        }
      });

    assert.equal(created.status, 201, JSON.stringify(created.body));

    const buy = await client
      .post('/v1/transaction')
      .set(bearer(accessToken))
      .send({
        portfolioId: portfolio.id,
        assetSymbol: 'PREBENCH202901',
        type: 'BUY',
        quantity: '1000',
        unitPrice: '1',
        currency: 'BRL',
        executedAt: `${issueDate}T12:00:00.000Z`
      });

    assert.equal(buy.status, 201, JSON.stringify(buy.body));

    await createInstrument({
      symbol: 'CDI',
      name: 'CDI Global Holdings',
      type: 'STOCK',
      currency: 'BRL'
    });

    const homonymousPrices = Array.from({ length: 45 }, (_, index) => ({
      price: String(100 + index),
      currency: 'BRL',
      timestamp: addDays(today, -44 + index)
    })) as [
      { price: string; currency: string; timestamp: Date },
      ...Array<{ price: string; currency: string; timestamp: Date }>
    ];

    mockMarketData(t, new FakeMarketDataProvider({ CDI: homonymousPrices }));

    for (const [queryBenchmark, expectedSymbol, expectedName] of [
      ['series:CDI', 'CDI', 'CDI'],
      ['series:IPCA', 'IPCA', 'IPCA'],
      ['series:SELIC', 'SELIC', 'Selic']
    ] as const) {
      const perf = await client
        .get('/v1/portfolio/performance')
        .query({
          portfolioId: portfolio.id,
          range: '1M',
          benchmark: queryBenchmark
        })
        .set(bearer(accessToken));

      assert.equal(perf.status, 200, JSON.stringify(perf.body));
      assert.equal(perf.body.benchmark.symbol, expectedSymbol);
      assert.equal(perf.body.benchmark.name, expectedName);
      assert.ok(
        perf.body.benchmark.series.length > 0,
        JSON.stringify(perf.body.benchmark)
      );
    }

    const homonymous = await client
      .get('/v1/portfolio/performance')
      .query({
        portfolioId: portfolio.id,
        range: '1M',
        benchmark: 'CDI'
      })
      .set(bearer(accessToken));

    assert.equal(homonymous.status, 200, JSON.stringify(homonymous.body));
    assert.equal(homonymous.body.benchmark.symbol, 'CDI');
    assert.equal(homonymous.body.benchmark.name, 'CDI Global Holdings');

    const realReturnPerf = await client
      .get('/v1/portfolio/performance')
      .query({
        portfolioId: portfolio.id,
        range: '1M',
        benchmark: 'series:CDI',
        realReturn: 'true'
      })
      .set(bearer(accessToken));

    assert.equal(
      realReturnPerf.status,
      200,
      JSON.stringify(realReturnPerf.body)
    );
    assert.equal(realReturnPerf.body.realReturn, true);
    assert.equal(realReturnPerf.body.inflationAvailable, true);
    assert.equal(realReturnPerf.body.inflationEstimated, true);
    assert.equal(
      realReturnPerf.body.inflationAvailableThrough,
      formatCalendarMonth(twoMonthsAgo)
    );

    const invalidSeries = await client
      .get('/v1/portfolio/performance')
      .query({
        portfolioId: portfolio.id,
        range: '1M',
        benchmark: 'series:INVALID'
      })
      .set(bearer(accessToken));

    assert.equal(invalidSeries.status, Errors.VALIDATION.status);

    const unknownTicker = await client
      .get('/v1/portfolio/performance')
      .query({
        portfolioId: portfolio.id,
        range: '1M',
        benchmark: 'NOPE99'
      })
      .set(bearer(accessToken));

    assert.equal(unknownTicker.status, Errors.NOT_FOUND.status);
    assert.equal(unknownTicker.body.message, InstrumentMessages.NOT_FOUND);
  });
});
