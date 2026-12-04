import type { NextRequest } from 'next/server';

import { forwardToApi } from '@/lib/api-proxy';

import type { ReceiveIncomeResponseData } from '../../../../types';

type ReceiptContext = Record<
  'params',
  Promise<Record<'id' | 'receiptId', string>>
>;

export const DELETE = async (req: NextRequest, { params }: ReceiptContext) => {
  const { id, receiptId } = await params;

  return forwardToApi<ReceiveIncomeResponseData>({
    method: 'delete',
    path: `/v1/finances/incomes/${encodeURIComponent(id)}/receipts/${encodeURIComponent(receiptId)}`,
    searchParams: req.nextUrl.searchParams
  });
};
