import type { NextRequest } from 'next/server';

import { forwardToApi } from '@/lib/api-proxy';
import type { WithMessage } from '@/types';

type RecurringIncomeContext = Record<'params', Promise<Record<'id', string>>>;

export const POST = async (
  req: NextRequest,
  { params }: RecurringIncomeContext
) => {
  const { id } = await params;

  return forwardToApi<WithMessage>({
    method: 'post',
    path: `/v1/finances/recurring-incomes/${encodeURIComponent(id)}/cancel`,
    payloadFrom: req
  });
};
