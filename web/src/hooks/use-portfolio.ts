import { useCallback, useEffect, useRef, useSyncExternalStore } from 'react';

import {
  keepPreviousData,
  partialMatchKey,
  skipToken,
  useMutation,
  useQuery,
  useQueryClient,
  type InvalidateOptions,
  type MutationOptions,
  type Query,
  type QueryClient,
  type QueryKey
} from '@tanstack/react-query';
import type { AxiosResponse } from 'axios';
import { toast } from 'sonner';
import { useTranslations } from 'use-intl';

import type {
  ContributionScope,
  CreatePortfolioGoalRequestPayload,
  GetAllocationContributionRequestParams,
  GetAllocationContributionResponseData,
  GetConsolidatedPortfolioResponseData,
  GetPortfolioAllocationResponseData,
  GetPortfolioGoalsResponseData,
  GetPortfolioIncomeResponseData,
  GetPortfolioOverviewResponseData,
  GetPortfolioPerformanceRequestParams,
  GetPortfolioPerformanceResponseData,
  GetPortfolioPositionResponseData,
  GetPortfolioPositionsRequestParams,
  GetPortfolioPositionsResponseData,
  GetPositionFundamentalsResponseData,
  GetPositionIndicatorsResponseData,
  PerformanceParams,
  PortfolioGoalResponseData,
  PortfolioScopeParams,
  PositionListingParams,
  SimulatePortfolioGoalRequestPayload,
  SimulatePortfolioGoalResponseData,
  UpdateAllocationTargetsRequestPayload,
  UpdateAllocationTargetsResponseData,
  UpdateAssetAllocationTargetsRequestPayload,
  UpdateAssetAllocationTargetsResponseData,
  UpdatePortfolioGoalRequestPayload
} from '@/app/api/v1/portfolio';
import type {
  CreatePortfolioRequestPayload,
  CreatePortfolioResponseData,
  DeletePortfolioResponseData,
  GetPortfolioResponseData,
  GetPortfoliosRequestParams,
  GetPortfoliosResponseData,
  Portfolio,
  ReorderPortfoliosRequestPayload,
  ReorderPortfoliosResponseData,
  UpdatePortfolioRequestPayload,
  UpdatePortfolioResponseData
} from '@/app/api/v1/portfolios';
import { APP_STORAGE_KEYS } from '@/common/constants';
import api, {
  isNotFoundError,
  isValidationError,
  type ApiProxyErrorData
} from '@/lib/axios';
import { isMarketDataDegraded } from '@/lib/market-data';
import { FIRST_PAGE } from '@/lib/pagination';
import { isReloadable, queryKeys } from '@/lib/react-query';
import { toastLifetimeOf } from '@/lib/toast-lifetime';
import type { DecimalString, Maybe } from '@/types';

// The main-portfolio fallback and the portfolio switcher read the same page,
// so a screen showing both asks for the portfolios once.
export const LISTED_PORTFOLIOS_PAGE: GetPortfoliosRequestParams = {
  page: FIRST_PAGE,
  limit: 100
};

const activePortfolioSubscribers = new Set<VoidFunction>();

const readActivePortfolioId = (): Maybe<string> => {
  try {
    return localStorage.getItem(APP_STORAGE_KEYS.ActivePortfolio);
  } catch {
    return null;
  }
};

const subscribeToActivePortfolio = (onChange: VoidFunction) => {
  const onStorageChange = ({ key }: StorageEvent) => {
    if (key === null || key === APP_STORAGE_KEYS.ActivePortfolio) onChange();
  };

  activePortfolioSubscribers.add(onChange);
  window.addEventListener('storage', onStorageChange);

  return () => {
    activePortfolioSubscribers.delete(onChange);
    window.removeEventListener('storage', onStorageChange);
  };
};

export const selectActivePortfolio = (portfolioId: Maybe<string>) => {
  try {
    if (portfolioId) {
      localStorage.setItem(APP_STORAGE_KEYS.ActivePortfolio, portfolioId);
    } else {
      localStorage.removeItem(APP_STORAGE_KEYS.ActivePortfolio);
    }
  } catch {
    return false;
  }

  activePortfolioSubscribers.forEach((notify) => notify());

  return true;
};

export const requirePortfolio = (portfolio: Maybe<Portfolio>): Portfolio => {
  if (!portfolio) throw new Error('Missing portfolio');

  return portfolio;
};

export type RefreshOutcome = 'reloaded' | 'degraded' | 'failed';

export const refreshPortfolioScope = async (
  queryClient: QueryClient,
  portfolioId: Maybe<string> | undefined,
  options?: InvalidateOptions
): Promise<RefreshOutcome> => {
  const queryKey = queryKeys.portfolio(portfolioId);

  void queryClient.invalidateQueries({
    queryKey: ['portfolios', 'consolidated']
  });
  void queryClient.invalidateQueries({ queryKey: ['net-worth'] });
  await queryClient.invalidateQueries({ queryKey }, options);

  const queryCache = queryClient.getQueryCache();

  if (
    queryCache
      .findAll({ queryKey, type: 'active' })
      .some(({ state: { error } }) => error !== null && isReloadable(error))
  )
    return 'failed';

  const overview = queryCache.find<
    AxiosResponse<GetPortfolioOverviewResponseData>
  >({
    queryKey: queryKeys.portfolioOverview(portfolioId),
    exact: true,
    type: 'active'
  })?.state.data?.data;

  return overview && isMarketDataDegraded(overview.marketData)
    ? 'degraded'
    : 'reloaded';
};

export const useRefreshPortfolio = (portfolio: Maybe<Portfolio>) => {
  const queryClient = useQueryClient();
  const portfolioId = portfolio?.id;

  return useCallback(
    (options?: InvalidateOptions) =>
      refreshPortfolioScope(queryClient, portfolioId, options),
    [queryClient, portfolioId]
  );
};

type PortfolioScopedQuery<Data> = {
  queryKey: QueryKey;
  portfolio: Maybe<Portfolio>;
  request: (portfolioId: string) => Promise<AxiosResponse<Data>>;
  keepsPreviousPage?: boolean;
};

export const previousPageOfPortfolio =
  (portfolioId: Maybe<string> | undefined) =>
  <Data>(
    previousData: Data | undefined,
    previousQuery: Maybe<Pick<Query, 'queryKey'>> | undefined
  ) =>
    previousQuery &&
    partialMatchKey(previousQuery.queryKey, queryKeys.portfolio(portfolioId))
      ? previousData
      : undefined;

export const usePortfolioScopedQuery = <Data>({
  queryKey,
  portfolio,
  request,
  keepsPreviousPage
}: PortfolioScopedQuery<Data>) =>
  useQuery<AxiosResponse<Data>, ApiProxyErrorData, Data>({
    queryKey,
    queryFn: portfolio ? () => request(portfolio.id) : skipToken,
    select: ({ data }) => data,
    placeholderData: keepsPreviousPage
      ? previousPageOfPortfolio(portfolio?.id)
      : undefined
  });

type PortfolioChangeAction = Record<'label', string> &
  Record<'onSelect', VoidFunction>;

type PortfolioChangeAnnouncement = Record<'title', string> &
  Partial<Record<'description', string>> &
  Partial<Record<'action', PortfolioChangeAction>>;

const ACTIONABLE_TOAST_DURATION_MS = 10_000;

export const useAnnouncePortfolioChange = (portfolio: Maybe<Portfolio>) => {
  const refreshPortfolio = useRefreshPortfolio(portfolio);
  const actionableToasts = useRef(new Set<string | number>());

  useEffect(() => {
    const announcedToasts = actionableToasts.current;

    return () => announcedToasts.forEach((toastId) => toast.dismiss(toastId));
  }, []);

  return useCallback(
    ({ title, description, action }: PortfolioChangeAnnouncement) => {
      const toastId = toast.success(
        title,
        action === undefined
          ? { description }
          : {
              description,
              ...toastLifetimeOf(ACTIONABLE_TOAST_DURATION_MS),
              action: { label: action.label, onClick: action.onSelect }
            }
      );

      if (action !== undefined) actionableToasts.current.add(toastId);

      void refreshPortfolio();
    },
    [refreshPortfolio]
  );
};

export const listedPortfolioOf = (
  queryClient: QueryClient,
  portfolioId: Maybe<string> | undefined
): AxiosResponse<GetPortfolioResponseData> | undefined => {
  if (!portfolioId) return undefined;

  for (const [, response] of queryClient.getQueriesData<
    AxiosResponse<GetPortfoliosResponseData>
  >({ queryKey: queryKeys.portfolioPages() })) {
    const listed = response?.data.portfolios.find(
      ({ id }) => id === portfolioId
    );

    if (response && listed) return { ...response, data: listed };
  }

  return undefined;
};

export const mainPortfolioOf = (portfolios: ReadonlyArray<Portfolio>) =>
  portfolios.find(({ isMain }) => isMain) ?? portfolios.at(0);

export const useActivePortfolio = () => {
  const queryClient = useQueryClient();
  const activePortfolioId = useSyncExternalStore(
    subscribeToActivePortfolio,
    readActivePortfolioId,
    () => undefined
  );

  const chosenPortfolioQuery = useQuery<
    AxiosResponse<GetPortfolioResponseData>,
    ApiProxyErrorData,
    Maybe<Portfolio>
  >({
    queryKey: queryKeys.portfolioDetails(activePortfolioId),
    queryFn: activePortfolioId
      ? () =>
          api.getInstance().get('/v1/portfolio', {
            params: {
              portfolioId: activePortfolioId
            } satisfies PortfolioScopeParams
          })
      : skipToken,
    select: ({ data }) => data,
    placeholderData: () => listedPortfolioOf(queryClient, activePortfolioId)
  });

  const { error } = chosenPortfolioQuery;
  const isChoiceLost =
    error !== null && (isNotFoundError(error) || isValidationError(error));
  const isChoiceUsable = !!activePortfolioId && !isChoiceLost;

  const mainPortfolioQuery = useQuery<
    AxiosResponse<GetPortfoliosResponseData>,
    ApiProxyErrorData,
    Maybe<Portfolio>
  >({
    queryKey: queryKeys.portfolioPage(LISTED_PORTFOLIOS_PAGE),
    queryFn:
      activePortfolioId === null || isChoiceLost
        ? () =>
            api
              .getInstance()
              .get('/v1/portfolios', { params: LISTED_PORTFOLIOS_PAGE })
        : skipToken,
    select: ({ data }) => mainPortfolioOf(data.portfolios)
  });

  useEffect(() => {
    if (isChoiceLost) selectActivePortfolio(null);
  }, [isChoiceLost]);

  return isChoiceUsable ? chosenPortfolioQuery : mainPortfolioQuery;
};

export const usePortfolios = (requestedPage: GetPortfoliosRequestParams) =>
  useQuery<
    AxiosResponse<GetPortfoliosResponseData>,
    ApiProxyErrorData,
    GetPortfoliosResponseData
  >({
    queryKey: queryKeys.portfolioPage(requestedPage),
    queryFn: () =>
      api.getInstance().get('/v1/portfolios', { params: requestedPage }),
    select: ({ data }) => data,
    placeholderData: keepPreviousData
  });

const EVERY_PORTFOLIO_PAGE_SIZE = 100;

export const fetchEveryPortfolio = async (
  fetchPage: (page: number) => Promise<GetPortfoliosResponseData>
): Promise<ReadonlyArray<Portfolio>> => {
  const { portfolios, pagination } = await fetchPage(FIRST_PAGE);
  const fetched = [...portfolios];

  for (let page = FIRST_PAGE + 1; page <= pagination.totalPages; page++)
    fetched.push(...(await fetchPage(page)).portfolios);

  return [
    ...new Map(fetched.map((portfolio) => [portfolio.id, portfolio])).values()
  ];
};

export const useEveryPortfolio = () =>
  useQuery<
    Pick<AxiosResponse<ReadonlyArray<Portfolio>>, 'data'>,
    ApiProxyErrorData,
    ReadonlyArray<Portfolio>
  >({
    queryKey: queryKeys.everyPortfolio(),
    queryFn: async () => ({
      data: await fetchEveryPortfolio(
        async (page) =>
          (
            await api
              .getInstance()
              .get<GetPortfoliosResponseData>('/v1/portfolios', {
                params: {
                  page,
                  limit: EVERY_PORTFOLIO_PAGE_SIZE
                } satisfies GetPortfoliosRequestParams
              })
          ).data
      )
    }),
    select: ({ data }) => data
  });

export const refreshPortfolioListings = async (queryClient: QueryClient) => {
  void queryClient.invalidateQueries({ queryKey: ['net-worth'] });
  await queryClient.invalidateQueries({ queryKey: queryKeys.portfolios() });
};

const useAnnouncePortfoliosChange = (
  change: 'created' | 'updated' | 'deleted'
) => {
  const queryClient = useQueryClient();
  const t = useTranslations('portfolios.notifications');

  return useCallback(
    async (description?: string) => {
      toast.success(t(change), { description });
      await refreshPortfolioListings(queryClient);
    },
    [queryClient, change, t]
  );
};

export const useCreatePortfolio = () => {
  const announceChange = useAnnouncePortfoliosChange('created');

  return useMutation<
    AxiosResponse<CreatePortfolioResponseData>,
    ApiProxyErrorData,
    CreatePortfolioRequestPayload
  >({
    mutationFn: (payload) =>
      api
        .getInstance()
        .post(
          '/v1/portfolios/create',
          payload satisfies CreatePortfolioRequestPayload
        ),
    onSuccess: () => announceChange()
  });
};

export const useUpdatePortfolio = () => {
  const queryClient = useQueryClient();
  const announceChange = useAnnouncePortfoliosChange('updated');

  return useMutation<
    AxiosResponse<UpdatePortfolioResponseData>,
    ApiProxyErrorData,
    UpdatePortfolioRequestPayload
  >({
    mutationFn: (payload) =>
      api
        .getInstance()
        .patch(
          '/v1/portfolio',
          payload satisfies UpdatePortfolioRequestPayload
        ),
    onSuccess: async (_response, { portfolioId }) => {
      await Promise.all([
        announceChange(),
        queryClient.invalidateQueries({
          queryKey: queryKeys.portfolio(portfolioId)
        })
      ]);
    }
  });
};

export const useMakeMainPortfolio = () => {
  const queryClient = useQueryClient();
  const t = useTranslations('portfolios.notifications');

  return useMutation<
    AxiosResponse<UpdatePortfolioResponseData>,
    ApiProxyErrorData,
    Pick<Portfolio, 'id' | 'name'>
  >({
    mutationFn: ({ id }) =>
      api.getInstance().patch('/v1/portfolio', {
        portfolioId: id,
        isMain: true
      } satisfies UpdatePortfolioRequestPayload),
    onSuccess: async (_response, { name }) => {
      toast.success(t('madeMain', { name }));
      await refreshPortfolioListings(queryClient);
    },
    onError: () => toast.error(t('makeMainFailed'))
  });
};

export const useReorderPortfolios = () => {
  const queryClient = useQueryClient();
  const t = useTranslations('portfolios.notifications');

  return useMutation<
    AxiosResponse<ReorderPortfoliosResponseData>,
    ApiProxyErrorData,
    ReorderPortfoliosRequestPayload
  >({
    mutationFn: (payload) =>
      api
        .getInstance()
        .put(
          '/v1/portfolios/order',
          payload satisfies ReorderPortfoliosRequestPayload
        ),
    onSuccess: async () => {
      toast.success(t('orderSaved'));
      await refreshPortfolioListings(queryClient);
    }
  });
};

export const useDeletePortfolio = () => {
  const queryClient = useQueryClient();
  const announceChange = useAnnouncePortfoliosChange('deleted');
  const t = useTranslations('portfolios.notifications');

  return useMutation<
    AxiosResponse<DeletePortfolioResponseData>,
    ApiProxyErrorData,
    PortfolioScopeParams
  >({
    mutationFn: (params) =>
      api.getInstance().delete('/v1/portfolio', {
        params: params satisfies PortfolioScopeParams
      }),
    onSuccess: async ({ data: { newMainPortfolio } }, { portfolioId }) => {
      if (readActivePortfolioId() === portfolioId) selectActivePortfolio(null);

      queryClient.removeQueries({
        queryKey: queryKeys.portfolioDetails(portfolioId)
      });

      await announceChange(
        newMainPortfolio
          ? t('newMain', { name: newMainPortfolio.name })
          : undefined
      );

      queryClient.removeQueries({ queryKey: queryKeys.portfolio(portfolioId) });
    }
  });
};

export type PortfolioPreferenceChange = Partial<
  Pick<Portfolio, 'hideClosedPositions' | 'benchmark'>
>;

export type PortfolioCacheSnapshot = Array<[QueryKey, unknown]>;

export const applyPortfolioChange = (
  queryClient: QueryClient,
  portfolioId: Portfolio['id'],
  change: Partial<Portfolio>
): PortfolioCacheSnapshot => {
  const detailsKey = queryKeys.portfolioDetails(portfolioId);
  const snapshot: PortfolioCacheSnapshot = [
    ...queryClient.getQueriesData({ queryKey: detailsKey }),
    ...queryClient.getQueriesData({ queryKey: queryKeys.portfolioPages() })
  ];

  queryClient.setQueryData<AxiosResponse<GetPortfolioResponseData>>(
    detailsKey,
    (current) => current && { ...current, data: { ...current.data, ...change } }
  );
  queryClient.setQueriesData<AxiosResponse<GetPortfoliosResponseData>>(
    { queryKey: queryKeys.portfolioPages() },
    (current) =>
      current?.data.portfolios.some(({ id }) => id === portfolioId)
        ? {
            ...current,
            data: {
              ...current.data,
              portfolios: current.data.portfolios.map((listed) =>
                listed.id === portfolioId ? { ...listed, ...change } : listed
              )
            }
          }
        : current
  );

  return snapshot;
};

export const restorePortfolioCache = (
  queryClient: QueryClient,
  snapshot: PortfolioCacheSnapshot
) => {
  for (const [queryKey, data] of snapshot)
    queryClient.setQueryData(queryKey, data);
};

export const portfolioPreferenceMutation = (
  queryClient: QueryClient,
  portfolioId: Portfolio['id'],
  {
    save,
    onFailure
  }: Record<'save', (change: PortfolioPreferenceChange) => Promise<unknown>> &
    Record<'onFailure', VoidFunction>
): MutationOptions<
  unknown,
  ApiProxyErrorData,
  PortfolioPreferenceChange,
  PortfolioCacheSnapshot
> => ({
  scope: { id: `portfolio-preferences:${portfolioId}` },
  mutationFn: save,
  onMutate: async (change) => {
    await Promise.all([
      queryClient.cancelQueries({
        queryKey: queryKeys.portfolioDetails(portfolioId)
      }),
      queryClient.cancelQueries({ queryKey: queryKeys.portfolioPages() })
    ]);

    return applyPortfolioChange(queryClient, portfolioId, change);
  },
  onError: (_error, _change, snapshot) => {
    if (snapshot) restorePortfolioCache(queryClient, snapshot);

    onFailure();
  },
  onSettled: () =>
    Promise.all([
      queryClient.invalidateQueries({
        queryKey: queryKeys.portfolioDetails(portfolioId)
      }),
      queryClient.invalidateQueries({ queryKey: queryKeys.portfolioPages() })
    ])
});

export const useSavePortfolioPreference = (portfolio: Portfolio) => {
  const queryClient = useQueryClient();
  const t = useTranslations('portfolios.notifications');

  return useMutation(
    portfolioPreferenceMutation(queryClient, portfolio.id, {
      save: (change) =>
        api.getInstance().patch('/v1/portfolio', {
          portfolioId: portfolio.id,
          ...change
        } satisfies UpdatePortfolioRequestPayload),
      onFailure: () => toast.error(t('preferenceFailed'))
    })
  );
};

export const usePortfolioOverview = (portfolio: Maybe<Portfolio>) =>
  usePortfolioScopedQuery<GetPortfolioOverviewResponseData>({
    queryKey: queryKeys.portfolioOverview(portfolio?.id),
    portfolio,
    request: (portfolioId) =>
      api.getInstance().get('/v1/portfolio/overview', {
        params: { portfolioId } satisfies PortfolioScopeParams
      })
  });

export const usePositions = (
  portfolio: Maybe<Portfolio>,
  listing: PositionListingParams
) =>
  usePortfolioScopedQuery<GetPortfolioPositionsResponseData>({
    queryKey: queryKeys.positions(portfolio?.id, listing),
    portfolio,
    request: (portfolioId) =>
      api.getInstance().get('/v1/portfolio/positions', {
        params: {
          ...listing,
          portfolioId
        } satisfies GetPortfolioPositionsRequestParams
      }),
    keepsPreviousPage: true
  });

export const usePosition = (portfolio: Maybe<Portfolio>, symbol: string) =>
  usePortfolioScopedQuery<GetPortfolioPositionResponseData>({
    queryKey: queryKeys.position(portfolio?.id, symbol),
    portfolio,
    request: (portfolioId) =>
      api
        .getInstance()
        .get(`/v1/portfolio/positions/${encodeURIComponent(symbol)}`, {
          params: { portfolioId } satisfies PortfolioScopeParams
        })
  });

export const usePositionIndicators = (
  portfolio: Maybe<Portfolio>,
  symbol: string
) =>
  usePortfolioScopedQuery<GetPositionIndicatorsResponseData>({
    queryKey: queryKeys.positionIndicators(portfolio?.id, symbol),
    portfolio,
    request: (portfolioId) =>
      api
        .getInstance()
        .get(
          `/v1/portfolio/positions/${encodeURIComponent(symbol)}/indicators`,
          { params: { portfolioId } satisfies PortfolioScopeParams }
        )
  });

export const usePositionFundamentals = (
  portfolio: Maybe<Portfolio>,
  symbol: string
) =>
  usePortfolioScopedQuery<GetPositionFundamentalsResponseData>({
    queryKey: queryKeys.positionFundamentals(portfolio?.id, symbol),
    portfolio,
    request: (portfolioId) =>
      api
        .getInstance()
        .get(
          `/v1/portfolio/positions/${encodeURIComponent(symbol)}/fundamentals`,
          { params: { portfolioId } satisfies PortfolioScopeParams }
        )
  });

export const usePerformance = (
  portfolio: Maybe<Portfolio>,
  performance: PerformanceParams
) =>
  usePortfolioScopedQuery<GetPortfolioPerformanceResponseData>({
    queryKey: queryKeys.performance(portfolio?.id, performance),
    portfolio,
    request: (portfolioId) =>
      api.getInstance().get('/v1/portfolio/performance', {
        params: {
          ...performance,
          portfolioId
        } satisfies GetPortfolioPerformanceRequestParams
      }),
    keepsPreviousPage: true
  });

export const useAllocation = (portfolio: Maybe<Portfolio>) =>
  usePortfolioScopedQuery<GetPortfolioAllocationResponseData>({
    queryKey: queryKeys.allocation(portfolio?.id),
    portfolio,
    request: (portfolioId) =>
      api.getInstance().get('/v1/portfolio/allocation', {
        params: { portfolioId } satisfies PortfolioScopeParams
      })
  });

export const useUpdateAllocationTargets = () => {
  const queryClient = useQueryClient();
  const t = useTranslations('investments.allocation.targets.notifications');

  return useMutation<
    AxiosResponse<UpdateAllocationTargetsResponseData>,
    ApiProxyErrorData,
    UpdateAllocationTargetsRequestPayload
  >({
    mutationFn: (payload) =>
      api
        .getInstance()
        .put(
          '/v1/portfolio/allocation/targets',
          payload satisfies UpdateAllocationTargetsRequestPayload
        ),
    onSuccess: async ({ data: { targets } }, { portfolioId }) => {
      toast.success(t(targets.length > 0 ? 'saved' : 'cleared'));
      await queryClient.invalidateQueries({
        queryKey: queryKeys.allocation(portfolioId)
      });
    }
  });
};

export const useUpdateAssetAllocationTargets = () => {
  const queryClient = useQueryClient();
  const t = useTranslations('investments.allocation.targets.notifications');

  return useMutation<
    AxiosResponse<UpdateAssetAllocationTargetsResponseData>,
    ApiProxyErrorData,
    UpdateAssetAllocationTargetsRequestPayload
  >({
    mutationFn: (payload) =>
      api
        .getInstance()
        .put(
          '/v1/portfolio/allocation/asset-targets',
          payload satisfies UpdateAssetAllocationTargetsRequestPayload
        ),
    onSuccess: async ({ data: { targets } }, { portfolioId }) => {
      toast.success(t(targets.length > 0 ? 'saved' : 'cleared'));
      await queryClient.invalidateQueries({
        queryKey: queryKeys.allocation(portfolioId)
      });
    }
  });
};

export const useAllocationContribution = (
  portfolio: Maybe<Portfolio>,
  amount: DecimalString | null,
  scope: ContributionScope = 'type'
) =>
  useQuery<
    AxiosResponse<GetAllocationContributionResponseData>,
    ApiProxyErrorData,
    GetAllocationContributionResponseData
  >({
    queryKey: queryKeys.allocationContribution(portfolio?.id, amount, scope),
    queryFn:
      portfolio && amount
        ? () =>
            api.getInstance().get('/v1/portfolio/allocation/contribution', {
              params: {
                portfolioId: portfolio.id,
                amount,
                scope
              } satisfies GetAllocationContributionRequestParams
            })
        : skipToken,
    select: ({ data }) => data
  });

export const useIncome = (portfolio: Maybe<Portfolio>) =>
  usePortfolioScopedQuery<GetPortfolioIncomeResponseData>({
    queryKey: queryKeys.income(portfolio?.id),
    portfolio,
    request: (portfolioId) =>
      api.getInstance().get('/v1/portfolio/income', {
        params: { portfolioId } satisfies PortfolioScopeParams
      })
  });

export const useConsolidatedPortfolio = (currency: Maybe<string>) =>
  useQuery<
    AxiosResponse<GetConsolidatedPortfolioResponseData>,
    ApiProxyErrorData,
    GetConsolidatedPortfolioResponseData
  >({
    queryKey: queryKeys.consolidatedPortfolio(currency),
    queryFn: () =>
      api.getInstance().get('/v1/portfolios/consolidated', {
        params: currency ? { currency } : undefined
      }),
    select: ({ data }) => data,
    placeholderData: keepPreviousData
  });

export const usePortfolioGoals = (portfolio: Maybe<Portfolio>) =>
  usePortfolioScopedQuery<GetPortfolioGoalsResponseData>({
    queryKey: queryKeys.portfolioGoals(portfolio?.id),
    portfolio,
    request: (portfolioId) =>
      api.getInstance().get('/v1/portfolio/goals', {
        params: { portfolioId } satisfies PortfolioScopeParams
      })
  });

export const useCreatePortfolioGoal = (portfolio: Maybe<Portfolio>) => {
  const queryClient = useQueryClient();
  const t = useTranslations('investments.goals.notifications');

  return useMutation<
    AxiosResponse<PortfolioGoalResponseData>,
    ApiProxyErrorData,
    Omit<CreatePortfolioGoalRequestPayload, 'portfolioId'>
  >({
    mutationFn: (payload) =>
      api.getInstance().post('/v1/portfolio/goals', {
        ...payload,
        portfolioId: requirePortfolio(portfolio).id
      } satisfies CreatePortfolioGoalRequestPayload),
    onSuccess: async () => {
      toast.success(t('created'));
      await queryClient.invalidateQueries({
        queryKey: queryKeys.portfolioGoals(portfolio?.id)
      });
    }
  });
};

export const useUpdatePortfolioGoal = (portfolio: Maybe<Portfolio>) => {
  const queryClient = useQueryClient();
  const t = useTranslations('investments.goals.notifications');

  return useMutation<
    AxiosResponse<PortfolioGoalResponseData>,
    ApiProxyErrorData,
    UpdatePortfolioGoalRequestPayload
  >({
    mutationFn: ({ id, ...patch }) =>
      api
        .getInstance()
        .patch(`/v1/portfolio/goals/${encodeURIComponent(id)}`, patch),
    onSuccess: async () => {
      toast.success(t('updated'));
      await queryClient.invalidateQueries({
        queryKey: queryKeys.portfolioGoals(portfolio?.id)
      });
    }
  });
};

export const useDeletePortfolioGoal = (portfolio: Maybe<Portfolio>) => {
  const queryClient = useQueryClient();
  const t = useTranslations('investments.goals.notifications');

  return useMutation<
    AxiosResponse<Record<'message', string>>,
    ApiProxyErrorData,
    Record<'id', string>
  >({
    mutationFn: ({ id }) =>
      api.getInstance().delete(`/v1/portfolio/goals/${encodeURIComponent(id)}`),
    onSuccess: async () => {
      toast.success(t('deleted'));
      await queryClient.invalidateQueries({
        queryKey: queryKeys.portfolioGoals(portfolio?.id)
      });
    }
  });
};

export const useSimulatePortfolioGoal = () =>
  useMutation<
    AxiosResponse<SimulatePortfolioGoalResponseData>,
    ApiProxyErrorData,
    SimulatePortfolioGoalRequestPayload
  >({
    mutationFn: (payload) =>
      api
        .getInstance()
        .post(
          '/v1/portfolio/goals/simulate',
          payload satisfies SimulatePortfolioGoalRequestPayload
        )
  });
