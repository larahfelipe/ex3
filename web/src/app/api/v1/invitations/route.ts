import type { NextRequest } from 'next/server';

import { forwardToApi } from '@/lib/api-proxy';

import type {
  CreateInvitationResponseData,
  GetInvitationsResponseData
} from './types';

export const GET = (req: NextRequest) =>
  forwardToApi<GetInvitationsResponseData>({
    method: 'get',
    path: '/v1/invitations',
    searchParams: req.nextUrl.searchParams
  });

export const POST = () =>
  forwardToApi<CreateInvitationResponseData>({
    method: 'post',
    path: '/v1/invitations'
  });
