import type { NextRequest } from 'next/server';

import { forwardToApi } from '@/lib/api-proxy';
import type { WithMessage } from '@/types';

type RecurringIncomeContext = Record<'params', Promise<Record<'id', string>>>;

export const PATCH = async (
  req: NextRequest,
  { params }: RecurringIncomeContext
) => {
  const { id } = await params;

  return forwardToApi<WithMessage>({
    method: 'patch',
    path: `/v1/finances/recurring-incomes/${encodeURIComponent(id)}`,
    payloadFrom: req
  });
};

export const DELETE = async (
  _req: NextRequest,
  { params }: RecurringIncomeContext
) => {
  const { id } = await params;

  return forwardToApi<WithMessage>({
    method: 'delete',
    path: `/v1/finances/recurring-incomes/${encodeURIComponent(id)}`
  });
};
