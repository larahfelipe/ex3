import type { NextRequest } from 'next/server';

import { forwardToApi } from '@/lib/api-proxy';

import type {
  GetBudgetsResponseData,
  UpsertBudgetResponseData
} from '../types';

export const GET = (req: NextRequest) =>
  forwardToApi<GetBudgetsResponseData>({
    method: 'get',
    path: '/v1/finances/budgets',
    searchParams: req.nextUrl.searchParams
  });

export const PUT = (req: NextRequest) =>
  forwardToApi<UpsertBudgetResponseData>({
    method: 'put',
    path: '/v1/finances/budgets',
    payloadFrom: req
  });
