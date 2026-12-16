import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type { AxiosResponse } from 'axios';

import type { NetWorthSnapshot } from '@/app/api/v1/net-worth';
import { useReferenceDay } from '@/hooks/use-finances';
import api, { type ApiProxyErrorData } from '@/lib/axios';
import { queryKeys } from '@/lib/react-query';
import type { Maybe } from '@/types';

export const useNetWorth = (currency: Maybe<string>) => {
  const today = useReferenceDay();

  return useQuery<
    AxiosResponse<NetWorthSnapshot>,
    ApiProxyErrorData,
    NetWorthSnapshot
  >({
    queryKey: queryKeys.netWorth(currency, today),
    queryFn: () =>
      api.getInstance().get('/v1/net-worth', {
        params: { ...(currency ? { currency } : {}), today }
      }),
    select: ({ data }) => data,
    placeholderData: keepPreviousData
  });
};
