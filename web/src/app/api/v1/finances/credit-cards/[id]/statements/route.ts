import type { NextRequest } from 'next/server';

import { forwardToApi } from '@/lib/api-proxy';

import type { CardStatementsOverview } from '../../../types';

type CardContext = Record<'params', Promise<Record<'id', string>>>;

export const GET = async (req: NextRequest, { params }: CardContext) => {
  const { id } = await params;

  return forwardToApi<CardStatementsOverview>({
    method: 'get',
    path: `/v1/finances/credit-cards/${encodeURIComponent(id)}/statements`,
    searchParams: req.nextUrl.searchParams
  });
};
