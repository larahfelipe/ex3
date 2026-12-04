import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { AxiosResponse } from 'axios';
import { useTranslations } from 'use-intl';

import type {
  CreateAssetRequestPayload,
  CreateAssetResponseData,
  DeleteAssetRequestPayload,
  DeleteAssetResponseData,
  MigrateAssetRequestPayload,
  MigrateAssetResponseData,
  UpdateFixedIncomeAssetRequestPayload
} from '@/app/api/v1/assets';
import type { Portfolio } from '@/app/api/v1/portfolios';
import api, { type ApiProxyErrorData } from '@/lib/axios';
import { queryKeys } from '@/lib/react-query';
import type { Maybe } from '@/types';

import { requirePortfolio, useAnnouncePortfolioChange } from './use-portfolio';

export const useCreateAsset = (
  portfolio: Maybe<Portfolio>,
  addTransactionFor?: (symbol: string) => void
) => {
  const queryClient = useQueryClient();
  const announceChange = useAnnouncePortfolioChange(portfolio);
  const t = useTranslations('investments.assets.notifications');

  return useMutation<
    AxiosResponse<CreateAssetResponseData>,
    ApiProxyErrorData,
    Omit<CreateAssetRequestPayload, 'portfolioId'>
  >({
    mutationFn: (payload) =>
      api.getInstance().post('/v1/assets/create', {
        ...payload,
        portfolioId: requirePortfolio(portfolio).id
      } satisfies CreateAssetRequestPayload),
    onSuccess: ({ data: { asset } }, { listing, fixedIncome }) => {
      announceChange({
        title: t('added'),
        description: portfolio
          ? t('addedTo', { symbol: asset.symbol, portfolio: portfolio.name })
          : undefined,
        action: addTransactionFor && {
          label: t('addTransaction'),
          onSelect: () => addTransactionFor(asset.symbol)
        }
      });

      if (listing !== undefined || fixedIncome !== undefined)
        void queryClient.invalidateQueries({
          queryKey: queryKeys.visibleInstruments()
        });
    }
  });
};

export const useMigrateAsset = (portfolio: Maybe<Portfolio>) => {
  const queryClient = useQueryClient();
  const announceChange = useAnnouncePortfolioChange(portfolio);
  const t = useTranslations('investments.assets.notifications');

  return useMutation<
    AxiosResponse<MigrateAssetResponseData>,
    ApiProxyErrorData,
    Omit<MigrateAssetRequestPayload, 'portfolioId'>
  >({
    mutationFn: ({ symbol, newSymbol }) =>
      api.getInstance().patch(`/v1/assets/${encodeURIComponent(symbol)}`, {
        portfolioId: requirePortfolio(portfolio).id,
        newSymbol
      }),
    onSuccess: (_response, { symbol, newSymbol }) => {
      announceChange({
        title: t('migrated'),
        description: t('migratedDetail', { from: symbol, to: newSymbol })
      });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.visibleInstruments()
      });
    }
  });
};

export const useUpdateFixedIncomeAsset = (portfolio: Maybe<Portfolio>) => {
  const queryClient = useQueryClient();
  const announceChange = useAnnouncePortfolioChange(portfolio);
  const t = useTranslations('investments.assets.notifications');

  return useMutation<
    AxiosResponse<MigrateAssetResponseData>,
    ApiProxyErrorData,
    Omit<UpdateFixedIncomeAssetRequestPayload, 'portfolioId'>
  >({
    mutationFn: ({ symbol, fixedIncome }) =>
      api.getInstance().patch(`/v1/assets/${encodeURIComponent(symbol)}`, {
        portfolioId: requirePortfolio(portfolio).id,
        fixedIncome
      } satisfies Omit<UpdateFixedIncomeAssetRequestPayload, 'symbol'>),
    onSuccess: () => {
      announceChange({ title: t('updated') });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.visibleInstruments()
      });
    }
  });
};

export const useDeleteAsset = (portfolio: Maybe<Portfolio>) => {
  const announceChange = useAnnouncePortfolioChange(portfolio);
  const t = useTranslations('investments.assets.notifications');

  return useMutation<
    AxiosResponse<DeleteAssetResponseData>,
    ApiProxyErrorData,
    DeleteAssetRequestPayload
  >({
    mutationFn: ({ symbol }) =>
      api.getInstance().delete(`/v1/assets/${encodeURIComponent(symbol)}`, {
        params: { portfolioId: requirePortfolio(portfolio).id }
      }),
    onSuccess: () => announceChange({ title: t('deleted') })
  });
};
