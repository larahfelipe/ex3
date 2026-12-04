import type { NextRequest } from 'next/server';

import { forwardToApi } from '@/lib/api-proxy';
import type { WithMessage } from '@/types';

import type { IncomeEntry } from '../../types';

type IncomeContext = Record<'params', Promise<Record<'id', string>>>;

export const GET = async (req: NextRequest, { params }: IncomeContext) => {
  const { id } = await params;

  return forwardToApi<IncomeEntry>({
    method: 'get',
    path: `/v1/finances/incomes/${encodeURIComponent(id)}`,
    searchParams: req.nextUrl.searchParams
  });
};

export const PATCH = async (req: NextRequest, { params }: IncomeContext) => {
  const { id } = await params;

  return forwardToApi<WithMessage>({
    method: 'patch',
    path: `/v1/finances/incomes/${encodeURIComponent(id)}`,
    payloadFrom: req
  });
};

export const DELETE = async (_req: NextRequest, { params }: IncomeContext) => {
  const { id } = await params;

  return forwardToApi<WithMessage>({
    method: 'delete',
    path: `/v1/finances/incomes/${encodeURIComponent(id)}`
  });
};
