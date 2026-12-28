import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient
} from '@tanstack/react-query';
import type { AxiosResponse } from 'axios';
import { toast } from 'sonner';
import { useTranslations } from 'use-intl';

import type {
  CreateInvitationResponseData,
  GetInvitationsResponseData,
  Invitation
} from '@/app/api/v1/invitations';
import { apiErrorMessageOf } from '@/lib/api-error-message';
import api, { type ApiProxyErrorData } from '@/lib/axios';
import { queryKeys } from '@/lib/react-query';
import type { PageParams, WithMessage } from '@/types';

export const useInvitations = (requestedPage: PageParams) =>
  useQuery<
    AxiosResponse<GetInvitationsResponseData>,
    ApiProxyErrorData,
    GetInvitationsResponseData
  >({
    queryKey: queryKeys.invitationPage(requestedPage),
    queryFn: () =>
      api.getInstance().get('/v1/invitations', { params: requestedPage }),
    select: ({ data }) => data,
    placeholderData: keepPreviousData
  });

export const useCreateInvitation = () => {
  const queryClient = useQueryClient();
  const t = useTranslations('account.invitations');
  const tErrors = useTranslations('errors');

  return useMutation<
    AxiosResponse<CreateInvitationResponseData>,
    ApiProxyErrorData
  >({
    mutationFn: () => api.getInstance().post('/v1/invitations'),
    gcTime: 0,
    onSuccess: () =>
      void queryClient.invalidateQueries({ queryKey: queryKeys.invitations() }),
    onError: (error) =>
      toast.error(apiErrorMessageOf(error, tErrors, t('createFailed')))
  });
};

export const useRevokeInvitation = () => {
  const queryClient = useQueryClient();
  const t = useTranslations('account.invitations');

  return useMutation<
    AxiosResponse<WithMessage>,
    ApiProxyErrorData,
    Pick<Invitation, 'id'>
  >({
    mutationFn: ({ id }) =>
      api.getInstance().delete(`/v1/invitations/${encodeURIComponent(id)}`),
    onSuccess: () => toast.success(t('revoked')),
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: queryKeys.invitations() })
  });
};
