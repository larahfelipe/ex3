import type { NextRequest } from 'next/server';

import { forwardToApi } from '@/lib/api-proxy';

import type { PayCardStatementResponseData } from '../../../../../types';

type StatementPayContext = Record<
  'params',
  Promise<Record<'id' | 'month', string>>
>;

export const POST = async (
  req: NextRequest,
  { params }: StatementPayContext
) => {
  const { id, month } = await params;

  return forwardToApi<PayCardStatementResponseData>({
    method: 'post',
    path: `/v1/finances/credit-cards/${encodeURIComponent(id)}/statements/${encodeURIComponent(month)}/pay`,
    payloadFrom: req
  });
};
