import type { NextRequest } from 'next/server';

import { forwardToApi } from '@/lib/api-proxy';

import type { ReceiveIncomeResponseData } from '../../../types';

type IncomeContext = Record<'params', Promise<Record<'id', string>>>;

export const POST = async (req: NextRequest, { params }: IncomeContext) => {
  const { id } = await params;

  return forwardToApi<ReceiveIncomeResponseData>({
    method: 'post',
    path: `/v1/finances/incomes/${encodeURIComponent(id)}/receive`,
    payloadFrom: req
  });
};
