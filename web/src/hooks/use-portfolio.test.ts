import {
  MutationObserver,
  QueryClient,
  QueryObserver,
  type QueryKey
} from '@tanstack/react-query';
import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';

import type {
  GetPortfolioOverviewResponseData,
  MarketDataStatus
} from '@/app/api/v1/portfolio';
import type {
  GetPortfoliosResponseData,
  Portfolio
} from '@/app/api/v1/portfolios';
import { ApiProxyError } from '@/lib/axios';
import { queryKeys } from '@/lib/react-query';
import { PORTFOLIO_DEFAULTS } from '@/test/fixtures/portfolios';

import {
  fetchEveryPortfolio,
  listedPortfolioOf,
  mainPortfolioOf,
  portfolioPreferenceMutation,
  previousPageOfPortfolio,
  refreshPortfolioListings,
  refreshPortfolioScope,
  type PortfolioPreferenceChange
} from './use-portfolio';

const portfolioNamed = (id: string, name: string): Portfolio => ({
  id,
  name,
  baseCurrency: 'BRL',
  ...PORTFOLIO_DEFAULTS,
  createdAt: '2026-01-02T12:00:00.000Z',
  updatedAt: '2026-01-02T12:00:00.000Z'
});

const RETIREMENT = portfolioNamed('6f1c2a4e-3b5d-4c7e-8f90-1a2b3c4d5e6f', 'A');
const TRADING = portfolioNamed('0b6a9f1e-7c2d-4e3f-9a8b-5c4d3e2f1a0b', 'B');

const COMPLETE: MarketDataStatus = {
  valuedPositionCount: 1,
  missingQuotes: [],
  missingRates: [],
  isFallback: false,
  isStale: false
};

const overviewWith = (
  marketData: MarketDataStatus
): GetPortfolioOverviewResponseData => ({
  baseCurrency: 'BRL',
  heldPositionCount: 1,
  totalValue: '100',
  marketData
});

const clients: Array<QueryClient> = [];
const unsubscribers: Array<VoidFunction> = [];

const newQueryClient = () => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } }
  });

  clients.push(queryClient);

  return queryClient;
};

const observe = (
  queryClient: QueryClient,
  queryKey: QueryKey,
  queryFn: () => Promise<unknown>
) => {
  const observer = new QueryObserver(queryClient, { queryKey, queryFn });

  unsubscribers.push(observer.subscribe(() => undefined));
};

const settled = (queryClient: QueryClient) =>
  Promise.allSettled(
    queryClient
      .getQueryCache()
      .getAll()
      .flatMap(({ promise }) => (promise ? [promise] : []))
  );

afterEach(() => {
  unsubscribers.splice(0).forEach((unsubscribe) => unsubscribe());
  clients.splice(0).forEach((queryClient) => queryClient.clear());
});

describe('switching portfolios', () => {
  const previousQueryOf = (portfolioId: string) => ({
    queryKey: queryKeys.positions(portfolioId, { page: 2, pageSize: 10 })
  });

  it("keeps a portfolio's previous page on screen while its next one loads", () => {
    const previousPage = { items: ['PETR4'] };

    assert.equal(
      previousPageOfPortfolio(RETIREMENT.id)(
        previousPage,
        previousQueryOf(RETIREMENT.id)
      ),
      previousPage
    );
  });

  it("never stands another portfolio's figures in for the new one", () => {
    assert.equal(
      previousPageOfPortfolio(TRADING.id)(
        { items: ['PETR4'] },
        previousQueryOf(RETIREMENT.id)
      ),
      undefined
    );
    assert.equal(
      previousPageOfPortfolio(TRADING.id)({ items: [] }, undefined),
      undefined
    );
  });

  it('shows the chosen portfolio as a listed page has it, and nothing for one no page lists', () => {
    const queryClient = newQueryClient();
    const listing: GetPortfoliosResponseData = {
      portfolios: [RETIREMENT, TRADING],
      pagination: { page: 1, limit: 100, total: 2, totalPages: 1 }
    };

    queryClient.setQueryData(queryKeys.portfolioPage({ page: 1, limit: 100 }), {
      data: listing,
      status: 200
    });
    queryClient.setQueryData(
      queryKeys.portfolioDetails('5d4c3b2a-1f0e-4d9c-8b7a-6f5e4d3c2b1a'),
      { data: portfolioNamed('5d4c3b2a-1f0e-4d9c-8b7a-6f5e4d3c2b1a', 'C') }
    );

    assert.deepEqual(listedPortfolioOf(queryClient, TRADING.id), {
      data: TRADING,
      status: 200
    });
    assert.equal(
      listedPortfolioOf(queryClient, '5d4c3b2a-1f0e-4d9c-8b7a-6f5e4d3c2b1a'),
      undefined
    );
    assert.equal(listedPortfolioOf(queryClient, null), undefined);
  });
});

describe('refreshing a portfolio', () => {
  it('joins the requests already running instead of sending them again', async () => {
    const queryClient = newQueryClient();
    const pending: Array<VoidFunction> = [];
    let requests = 0;
    const answer = () => pending.splice(0).forEach((resolve) => resolve());

    observe(
      queryClient,
      queryKeys.portfolioOverview(RETIREMENT.id),
      () =>
        new Promise((resolve) => {
          requests += 1;
          pending.push(() => resolve({ data: overviewWith(COMPLETE) }));
        })
    );
    answer();
    await settled(queryClient);

    const refreshes = Promise.all([
      refreshPortfolioScope(queryClient, RETIREMENT.id, {
        cancelRefetch: false
      }),
      refreshPortfolioScope(queryClient, RETIREMENT.id, {
        cancelRefetch: false
      })
    ]);

    answer();

    assert.deepEqual(await refreshes, ['reloaded', 'reloaded']);
    assert.equal(requests, 2);
  });

  it("refreshes only the portfolio's own queries", async () => {
    const queryClient = newQueryClient();
    const requests = new Map<string, number>();
    const counting = (portfolio: Portfolio) => () => {
      requests.set(portfolio.id, (requests.get(portfolio.id) ?? 0) + 1);

      return Promise.resolve({ data: overviewWith(COMPLETE) });
    };

    observe(
      queryClient,
      queryKeys.portfolioOverview(RETIREMENT.id),
      counting(RETIREMENT)
    );
    observe(
      queryClient,
      queryKeys.portfolioOverview(TRADING.id),
      counting(TRADING)
    );
    await settled(queryClient);

    await refreshPortfolioScope(queryClient, RETIREMENT.id);

    assert.equal(requests.get(RETIREMENT.id), 2);
    assert.equal(requests.get(TRADING.id), 1);
  });

  it('tells a value still resting on missing, fallback or stale market data', async () => {
    for (const marketData of [
      { ...COMPLETE, isStale: true },
      { ...COMPLETE, isFallback: true },
      {
        ...COMPLETE,
        valuedPositionCount: 0,
        missingQuotes: [{ symbol: 'VALE3', reason: 'unavailable' as const }]
      }
    ]) {
      const queryClient = newQueryClient();

      observe(queryClient, queryKeys.portfolioOverview(RETIREMENT.id), () =>
        Promise.resolve({ data: overviewWith(marketData) })
      );

      assert.equal(
        await refreshPortfolioScope(queryClient, RETIREMENT.id),
        'degraded'
      );
    }
  });

  it('fails when a section on screen could load later, not when the API refused it', async () => {
    const failingWith = async (status: number) => {
      const queryClient = newQueryClient();

      observe(queryClient, queryKeys.portfolioOverview(RETIREMENT.id), () =>
        Promise.resolve({ data: overviewWith(COMPLETE) })
      );
      observe(queryClient, queryKeys.allocation(RETIREMENT.id), () =>
        Promise.reject(new ApiProxyError('Unexpected error', { status }))
      );

      return refreshPortfolioScope(queryClient, RETIREMENT.id);
    };

    assert.equal(await failingWith(503), 'failed');
    assert.equal(await failingWith(429), 'failed');
    assert.equal(await failingWith(404), 'reloaded');
  });
});

describe('fetchEveryPortfolio', () => {
  const pageOf = (
    portfolios: Array<Portfolio>,
    page: number,
    totalPages: number
  ): GetPortfoliosResponseData => ({
    portfolios,
    pagination: { page, limit: 100, total: 3, totalPages }
  });

  it('asks for each page once, in order, and keeps the first place of a portfolio a later page repeats', async () => {
    const OTHER = portfolioNamed('5d4c3b2a-1f0e-4d9c-8b7a-6f5e4d3c2b1a', 'C');
    const pages = [
      pageOf([RETIREMENT, TRADING], 1, 3),
      pageOf([TRADING], 2, 3),
      pageOf([OTHER], 3, 3)
    ];
    const asked: Array<number> = [];

    const portfolios = await fetchEveryPortfolio((page) => {
      asked.push(page);

      return Promise.resolve(pages[page - 1]);
    });

    assert.deepEqual(asked, [1, 2, 3]);
    assert.deepEqual(
      portfolios.map(({ name }) => name),
      ['A', 'B', 'C']
    );
  });

  it('stops after the first page when it is the only one', async () => {
    const asked: Array<number> = [];

    await fetchEveryPortfolio((page) => {
      asked.push(page);

      return Promise.resolve(pageOf([RETIREMENT], 1, 1));
    });

    assert.deepEqual(asked, [1]);
  });
});

describe('refreshPortfolioListings', () => {
  it('reloads the listed pages, the consolidated view and the net worth, and leaves a portfolio of its own alone', async () => {
    const queryClient = newQueryClient();
    const fetches = new Map<string, number>();
    const counted = (name: string) => () => {
      fetches.set(name, (fetches.get(name) ?? 0) + 1);

      return Promise.resolve(name);
    };

    observe(
      queryClient,
      queryKeys.portfolioPage({ page: 1, limit: 100 }),
      counted('page')
    );
    observe(
      queryClient,
      queryKeys.consolidatedPortfolio(null),
      counted('consolidated')
    );
    observe(
      queryClient,
      queryKeys.netWorth(null, '2026-12-24'),
      counted('netWorth')
    );
    observe(
      queryClient,
      queryKeys.portfolioOverview(RETIREMENT.id),
      counted('overview')
    );
    await settled(queryClient);

    await refreshPortfolioListings(queryClient);
    await settled(queryClient);

    assert.deepEqual(Object.fromEntries(fetches), {
      page: 2,
      consolidated: 2,
      netWorth: 2,
      overview: 1
    });
  });
});

describe('mainPortfolioOf', () => {
  it('opens the main portfolio wherever the page lists it, and the first one if none is marked', () => {
    const main = { ...TRADING, isMain: true };

    assert.equal(mainPortfolioOf([RETIREMENT, main]), main);
    assert.equal(mainPortfolioOf([RETIREMENT, TRADING]), RETIREMENT);
    assert.equal(mainPortfolioOf([]), undefined);
  });
});

describe('saving a portfolio preference', () => {
  const OTHER = portfolioNamed('5d4c3b2a-1f0e-4d9c-8b7a-6f5e4d3c2b1a', 'C');
  const FIRST_PAGE_KEY = queryKeys.portfolioPage({ page: 1, limit: 100 });
  const SECOND_PAGE_KEY = queryKeys.portfolioPage({ page: 2, limit: 100 });
  const DETAILS_KEY = queryKeys.portfolioDetails(RETIREMENT.id);

  const cachedPortfolios = () => {
    const queryClient = newQueryClient();

    queryClient.setQueryData(DETAILS_KEY, { data: RETIREMENT, status: 200 });
    queryClient.setQueryData(FIRST_PAGE_KEY, {
      data: {
        portfolios: [RETIREMENT, TRADING],
        pagination: { page: 1, limit: 100, total: 3, totalPages: 2 }
      },
      status: 200
    });
    queryClient.setQueryData(SECOND_PAGE_KEY, {
      data: {
        portfolios: [OTHER],
        pagination: { page: 2, limit: 100, total: 3, totalPages: 2 }
      },
      status: 200
    });

    return queryClient;
  };

  const cacheOf = (queryClient: QueryClient) =>
    [DETAILS_KEY, FIRST_PAGE_KEY, SECOND_PAGE_KEY].map((queryKey) =>
      queryClient.getQueryData(queryKey)
    );

  const deferred = () => {
    const outcome = Promise.withResolvers<unknown>();

    return { ...outcome, save: () => outcome.promise };
  };

  const mutationOf = (
    queryClient: QueryClient,
    save: (change: PortfolioPreferenceChange) => Promise<unknown>,
    onFailure: VoidFunction = () => undefined
  ) =>
    new MutationObserver(
      queryClient,
      portfolioPreferenceMutation(queryClient, RETIREMENT.id, {
        save,
        onFailure
      })
    );

  it('shows the change at once in the portfolio and in every listed page that has it', async () => {
    const queryClient = cachedPortfolios();
    const [, , secondPage] = cacheOf(queryClient);
    const seenBySave: Array<unknown> = [];

    await mutationOf(queryClient, (change) => {
      seenBySave.push(change, ...cacheOf(queryClient));

      return Promise.resolve({ status: 200 });
    }).mutate({ hideClosedPositions: true });

    const [change, details, firstPage, secondPageWhileSaving] = seenBySave;
    const changed = { ...RETIREMENT, hideClosedPositions: true };

    assert.deepEqual(change, { hideClosedPositions: true });
    assert.deepEqual(details, { data: changed, status: 200 });
    assert.deepEqual(firstPage, {
      data: {
        portfolios: [changed, TRADING],
        pagination: { page: 1, limit: 100, total: 3, totalPages: 2 }
      },
      status: 200
    });
    assert.equal(secondPageWhileSaving, secondPage);
    assert.ok(queryClient.getQueryState(DETAILS_KEY)?.isInvalidated);
    assert.ok(queryClient.getQueryState(FIRST_PAGE_KEY)?.isInvalidated);
  });

  it('puts every page back as it was and warns once when the API refuses the change', async () => {
    const queryClient = cachedPortfolios();
    const before = structuredClone(cacheOf(queryClient));
    let failures = 0;

    await assert.rejects(
      mutationOf(
        queryClient,
        () =>
          Promise.reject(
            new ApiProxyError('Unexpected error', { status: 500 })
          ),
        () => {
          failures += 1;
        }
      ).mutate({ hideClosedPositions: true })
    );

    assert.deepEqual(cacheOf(queryClient), before);
    assert.equal(failures, 1);
    assert.ok(queryClient.getQueryState(DETAILS_KEY)?.isInvalidated);
  });

  it('sends one change of a portfolio at a time, in the order they were made', async () => {
    const queryClient = cachedPortfolios();
    const first = deferred();
    const sent: Array<PortfolioPreferenceChange> = [];

    const firstSave = mutationOf(queryClient, (change) => {
      sent.push(change);

      return first.save();
    }).mutate({ hideClosedPositions: true });
    const secondSave = mutationOf(queryClient, (change) => {
      sent.push(change);

      return Promise.resolve({ status: 200 });
    }).mutate({ hideClosedPositions: false });

    await new Promise((resolve) => setTimeout(resolve, 10));

    assert.deepEqual(sent, [{ hideClosedPositions: true }]);

    first.resolve({ status: 200 });
    await Promise.all([firstSave, secondSave]);

    assert.deepEqual(sent, [
      { hideClosedPositions: true },
      { hideClosedPositions: false }
    ]);
    assert.equal(
      queryClient.getQueryData<{ data: Portfolio }>(DETAILS_KEY)?.data
        .hideClosedPositions,
      false
    );
  });

  it('shows a new default comparison at once and keeps the settings it does not name', async () => {
    const queryClient = cachedPortfolios();
    const seenBySave: Array<unknown> = [];
    const save = () => Promise.resolve({ status: 200 });

    await mutationOf(queryClient, save).mutate({ hideClosedPositions: true });
    await mutationOf(queryClient, (change) => {
      seenBySave.push(
        change,
        queryClient.getQueryData<{ data: Portfolio }>(DETAILS_KEY)?.data
      );

      return save();
    }).mutate({ benchmark: 'series:CDI' });

    assert.deepEqual(seenBySave, [
      { benchmark: 'series:CDI' },
      { ...RETIREMENT, hideClosedPositions: true, benchmark: 'series:CDI' }
    ]);
  });
});
