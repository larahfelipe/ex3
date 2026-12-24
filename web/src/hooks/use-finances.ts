import { useCallback } from 'react';

import {
  keepPreviousData,
  skipToken,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
  type QueryKey
} from '@tanstack/react-query';
import type { AxiosResponse } from 'axios';
import { toast } from 'sonner';
import { useTranslations } from 'use-intl';

import type {
  BudgetsParams,
  CancelRecurringExpenseRequestPayload,
  CancelRecurringIncomeRequestPayload,
  CardStatementsOverview,
  CashFlowParams,
  CopyBudgetsRequestPayload,
  CopyBudgetsResponseData,
  CreateCreditCardRequestPayload,
  CreateCreditCardResponseData,
  CreateExpenseRequestPayload,
  CreateExpenseResponseData,
  CreateIncomeRequestPayload,
  CreateIncomeResponseData,
  CreateInstallmentPlanRequestPayload,
  CreateInstallmentPlanResponseData,
  CreateRecurringExpenseRequestPayload,
  CreateRecurringExpenseResponseData,
  CreateRecurringIncomeRequestPayload,
  DeleteCreditCardResponseData,
  DeleteExpenseResponseData,
  ExpenseFilters,
  FinanceCalendarParams,
  FinanceReportParams,
  FinanceSummaryParams,
  GetBudgetsResponseData,
  GetCashFlowResponseData,
  GetCreditCardsResponseData,
  GetCreditCardStatementsParams,
  GetExpenseResponseData,
  GetExpensesRequestParams,
  GetExpensesResponseData,
  GetFinanceAlertsResponseData,
  GetFinanceCalendarResponseData,
  GetFinanceNotificationsResponseData,
  GetFinanceReportResponseData,
  GetFinanceSettingsResponseData,
  GetFinanceSummaryResponseData,
  GetIncomesResponseData,
  GetInstallmentPlanResponseData,
  GetInstallmentPlansResponseData,
  GetPaymentsResponseData,
  GetRecurringExpenseResponseData,
  GetRecurringExpensesResponseData,
  GetRecurringIncomesResponseData,
  IncomeFilters,
  InstallmentPlanChangeResponseData,
  InstallmentPlanFilters,
  MarkFinanceNotificationsRequestPayload,
  MarkFinanceNotificationsResponseData,
  PayCardStatementRequestPayload,
  PayCardStatementResponseData,
  PaymentEntryPayload,
  PaymentFilters,
  ReceiveIncomeRequestPayload,
  ReceiveIncomeResponseData,
  RecordPaymentResponseData,
  RecurringExpenseChangeResponseData,
  RecurringExpenseFilters,
  RecurringIncomeFilters,
  ReferenceDayParams,
  RescheduleInstallmentPlanRequestPayload,
  UpdateCreditCardRequestPayload,
  UpdateCreditCardResponseData,
  UpdateExpenseRequestPayload,
  UpdateExpenseResponseData,
  UpdateFinanceSettingsRequestPayload,
  UpdateFinanceSettingsResponseData,
  UpdateIncomeRequestPayload,
  UpdateInstallmentPlanRequestPayload,
  UpdatePaymentRequestPayload,
  UpdatePaymentResponseData,
  UpdateRecurringExpenseRequestPayload,
  UpdateRecurringIncomeRequestPayload,
  UpsertBudgetRequestPayload,
  UpsertBudgetResponseData,
  VoidPaymentResponseData
} from '@/app/api/v1/finances';
import type { Translator } from '@/i18n/translator';
import api, { type ApiProxyErrorData } from '@/lib/axios';
import { calendarDayOf, currentInstant } from '@/lib/dates';
import { feedWithMark } from '@/lib/finance-notifications';
import { queryKeys } from '@/lib/react-query';
import type { Maybe, WithId, WithMessage } from '@/types';

type FinanceChangeAnnouncement = Record<'title', string> &
  Partial<Record<'description', string>>;

type FinanceQuery<Data> = {
  queryKey: QueryKey;
  request: Maybe<() => Promise<AxiosResponse<Data>>>;
  keepsPreviousData?: boolean;
  refreshesOnFocus?: boolean;
};

type PaymentTarget = Record<'expenseId' | 'paymentId', string>;

type IncomeReceiptTarget = Record<'incomeId' | 'receiptId', string>;

export const useReferenceDay = () => calendarDayOf(currentInstant());

const referenceDayParams = (today: string): ReferenceDayParams => ({ today });

const useFinanceQuery = <Data>({
  queryKey,
  request,
  keepsPreviousData,
  refreshesOnFocus = false
}: FinanceQuery<Data>) =>
  useQuery<AxiosResponse<Data>, ApiProxyErrorData, Data>({
    queryKey,
    queryFn: request ?? skipToken,
    select: ({ data }) => data,
    placeholderData: keepsPreviousData ? keepPreviousData : undefined,
    refetchOnWindowFocus: refreshesOnFocus
  });

type FinanceInvalidationScope = 'all' | 'budgets' | 'incomes' | 'settings';

const SCOPED_FINANCE_KEYS: Record<
  Exclude<FinanceInvalidationScope, 'all'>,
  ReadonlyArray<QueryKey>
> = {
  budgets: [
    ['finances', 'budgets'],
    ['finances', 'notifications']
  ],
  incomes: [
    ['finances', 'incomes'],
    ['finances', 'recurring-incomes'],
    ['finances', 'cash-flow']
  ],
  settings: [
    ['finances', 'settings'],
    ['finances', 'alerts'],
    ['finances', 'notifications'],
    ['finances', 'summary']
  ]
};

export const refreshFinancesThenAnnounce = async (
  queryClient: QueryClient,
  { title, description }: FinanceChangeAnnouncement,
  scope: FinanceInvalidationScope = 'all'
) => {
  if (scope === 'all') {
    void queryClient.invalidateQueries({ queryKey: ['net-worth'] });
    await queryClient.invalidateQueries({ queryKey: queryKeys.finances() });
  } else {
    await Promise.all(
      SCOPED_FINANCE_KEYS[scope].map((queryKey) =>
        queryClient.invalidateQueries({ queryKey })
      )
    );
  }

  toast.success(title, { description });
};

const useAnnounceFinanceChange = (scope: FinanceInvalidationScope = 'all') => {
  const queryClient = useQueryClient();

  return useCallback(
    (announcement: FinanceChangeAnnouncement) =>
      refreshFinancesThenAnnounce(queryClient, announcement, scope),
    [queryClient, scope]
  );
};

const useFinanceMutation = <Variables, Data>(
  request: (variables: Variables) => Promise<AxiosResponse<Data>>,
  announcementOf: (
    t: Translator<'finances.notifications'>,
    data: Data,
    variables: Variables
  ) => FinanceChangeAnnouncement,
  scope: FinanceInvalidationScope = 'all'
) => {
  const t = useTranslations('finances.notifications');
  const announceChange = useAnnounceFinanceChange(scope);

  return useMutation<AxiosResponse<Data>, ApiProxyErrorData, Variables>({
    mutationFn: request,
    onSuccess: ({ data }, variables) =>
      announceChange(announcementOf(t, data, variables))
  });
};

const expensePath = (expenseId: string) =>
  `/v1/finances/expenses/${encodeURIComponent(expenseId)}`;

const paymentPath = ({ expenseId, paymentId }: PaymentTarget) =>
  `${expensePath(expenseId)}/payments/${encodeURIComponent(paymentId)}`;

const installmentPlanPath = (planId: string) =>
  `/v1/finances/installment-plans/${encodeURIComponent(planId)}`;

const recurringExpensePath = (seriesId: string) =>
  `/v1/finances/recurring-expenses/${encodeURIComponent(seriesId)}`;

const creditCardPath = (cardId: string) =>
  `/v1/finances/credit-cards/${encodeURIComponent(cardId)}`;

export const useFinanceSummary = (currency: Maybe<string>) => {
  const today = useReferenceDay();
  const params: FinanceSummaryParams = currency
    ? { today, currency }
    : { today };

  return useFinanceQuery<GetFinanceSummaryResponseData>({
    queryKey: queryKeys.financeSummary(params),
    request: () => api.getInstance().get('/v1/finances/summary', { params }),
    keepsPreviousData: true
  });
};

export const useFinanceAlerts = () => {
  const today = useReferenceDay();

  return useFinanceQuery<GetFinanceAlertsResponseData>({
    queryKey: queryKeys.financeAlerts(today),
    request: () =>
      api
        .getInstance()
        .get('/v1/finances/alerts', { params: referenceDayParams(today) })
  });
};

export const useFinanceNotifications = () => {
  const today = useReferenceDay();

  return useFinanceQuery<GetFinanceNotificationsResponseData>({
    queryKey: queryKeys.financeNotifications(today),
    request: () =>
      api.getInstance().get('/v1/finances/notifications', {
        params: referenceDayParams(today)
      }),
    refreshesOnFocus: true
  });
};

type NotificationFeedResponse =
  AxiosResponse<GetFinanceNotificationsResponseData>;

const NOTIFICATION_MARKS_KEY = ['finance-notification-marks'] as const;

export const useMarkFinanceNotifications = () => {
  const queryClient = useQueryClient();
  const today = useReferenceDay();
  const t = useTranslations('notifications');
  const queryKey = queryKeys.financeNotifications(today);

  return useMutation<
    AxiosResponse<MarkFinanceNotificationsResponseData>,
    ApiProxyErrorData,
    Omit<MarkFinanceNotificationsRequestPayload, 'today'>,
    Maybe<NotificationFeedResponse>
  >({
    mutationKey: NOTIFICATION_MARKS_KEY,
    mutationFn: (mark) =>
      api
        .getInstance()
        .post('/v1/finances/notifications/marks', { ...mark, today }),
    onMutate: async (mark) => {
      await queryClient.cancelQueries({ queryKey });

      const previous =
        queryClient.getQueryData<NotificationFeedResponse>(queryKey);

      if (previous)
        queryClient.setQueryData<NotificationFeedResponse>(queryKey, {
          ...previous,
          data: feedWithMark(previous.data, mark)
        });

      return previous;
    },
    onError: (_error, _mark, previous) => {
      if (previous)
        queryClient.setQueryData<NotificationFeedResponse>(queryKey, previous);

      void queryClient.invalidateQueries({ queryKey });
      toast.error(t('markFailed'));
    },
    onSuccess: ({ data }) => {
      if (queryClient.isMutating({ mutationKey: NOTIFICATION_MARKS_KEY }) > 1)
        return;

      queryClient.setQueryData<NotificationFeedResponse>(
        queryKey,
        (current) => current && { ...current, data }
      );
    }
  });
};

export const useFinanceSettings = () =>
  useFinanceQuery<GetFinanceSettingsResponseData>({
    queryKey: queryKeys.financeSettings(),
    request: () => api.getInstance().get('/v1/finances/settings')
  });

export const useCreditCards = (isEnabled = true) =>
  useFinanceQuery<GetCreditCardsResponseData>({
    queryKey: queryKeys.creditCards(),
    request: isEnabled
      ? () => api.getInstance().get('/v1/finances/credit-cards')
      : null
  });

export const useCreditCardStatements = (
  cardId: Maybe<string>,
  month?: string
) => {
  const today = useReferenceDay();
  const params: GetCreditCardStatementsParams = month
    ? { month, today }
    : { today };

  return useFinanceQuery<CardStatementsOverview>({
    queryKey: queryKeys.creditCardStatements(cardId ?? '', params),
    request: cardId
      ? () =>
          api
            .getInstance()
            .get(`${creditCardPath(cardId)}/statements`, { params })
      : null,
    keepsPreviousData: true
  });
};

export const usePayCreditCardStatement = () => {
  const today = useReferenceDay();

  return useFinanceMutation<
    Omit<PayCardStatementRequestPayload, 'today'> &
      Record<'cardId' | 'month', string>,
    PayCardStatementResponseData
  >(
    ({ cardId, month, ...payload }) =>
      api
        .getInstance()
        .post(
          `${creditCardPath(cardId)}/statements/${encodeURIComponent(month)}/pay`,
          { ...payload, today } satisfies PayCardStatementRequestPayload
        ),
    (t, { paidCount }) => ({
      title: t('statementPaid'),
      description: t('statementPaidDetail', { count: paidCount })
    })
  );
};

export const useIncomes = (filters: IncomeFilters) => {
  const today = useReferenceDay();

  return useFinanceQuery<GetIncomesResponseData>({
    queryKey: queryKeys.incomes(filters, today),
    request: () =>
      api
        .getInstance()
        .get('/v1/finances/incomes', { params: { ...filters, today } }),
    keepsPreviousData: true
  });
};

export const useCreateIncome = () =>
  useFinanceMutation<CreateIncomeRequestPayload, CreateIncomeResponseData>(
    (payload) => api.getInstance().post('/v1/finances/incomes', payload),
    (t) => ({ title: t('incomeAdded') }),
    'incomes'
  );

export const useUpdateIncome = () =>
  useFinanceMutation<UpdateIncomeRequestPayload & WithId, WithMessage>(
    ({ id, ...payload }) =>
      api
        .getInstance()
        .patch(
          `/v1/finances/incomes/${encodeURIComponent(id)}`,
          payload satisfies UpdateIncomeRequestPayload
        ),
    (t, _data, { cancelled }) => {
      if (cancelled === true) return { title: t('incomeCancelled') };
      if (cancelled === false) return { title: t('incomeRestored') };

      return { title: t('incomeUpdated') };
    },
    'incomes'
  );

export const useReceiveIncome = () => {
  const today = useReferenceDay();

  return useFinanceMutation<
    Omit<ReceiveIncomeRequestPayload, 'today'> & WithId,
    ReceiveIncomeResponseData
  >(
    ({ id, ...payload }) =>
      api
        .getInstance()
        .post(`/v1/finances/incomes/${encodeURIComponent(id)}/receive`, {
          ...payload,
          today
        } satisfies ReceiveIncomeRequestPayload),
    (t) => ({ title: t('incomeReceived') }),
    'incomes'
  );
};

export const useVoidIncomeReceipt = () => {
  const today = useReferenceDay();

  return useFinanceMutation<IncomeReceiptTarget, ReceiveIncomeResponseData>(
    ({ incomeId, receiptId }) =>
      api
        .getInstance()
        .delete(
          `/v1/finances/incomes/${encodeURIComponent(incomeId)}/receipts/${encodeURIComponent(receiptId)}`,
          { params: referenceDayParams(today) }
        ),
    (t) => ({ title: t('incomeReceiptVoided') }),
    'incomes'
  );
};

export const useDeleteIncome = () =>
  useFinanceMutation<WithId, WithMessage>(
    ({ id }) =>
      api
        .getInstance()
        .delete(`/v1/finances/incomes/${encodeURIComponent(id)}`),
    (t) => ({ title: t('incomeDeleted') }),
    'incomes'
  );

export const useRecurringIncomes = (filters: RecurringIncomeFilters) => {
  const today = useReferenceDay();

  return useFinanceQuery<GetRecurringIncomesResponseData>({
    queryKey: queryKeys.recurringIncomes(filters, today),
    request: () =>
      api.getInstance().get('/v1/finances/recurring-incomes', {
        params: { ...filters, today }
      }),
    keepsPreviousData: true
  });
};

export const useCreateRecurringIncome = () => {
  const today = useReferenceDay();

  return useFinanceMutation<
    Omit<CreateRecurringIncomeRequestPayload, 'today'>,
    CreateIncomeResponseData
  >(
    (payload) =>
      api.getInstance().post('/v1/finances/recurring-incomes', {
        ...payload,
        today
      } satisfies CreateRecurringIncomeRequestPayload),
    (t) => ({ title: t('recurringIncomeAdded') }),
    'incomes'
  );
};

export const useUpdateRecurringIncome = () => {
  const today = useReferenceDay();

  return useFinanceMutation<
    Omit<UpdateRecurringIncomeRequestPayload, 'today'> & WithId,
    WithMessage
  >(
    ({ id, ...payload }) =>
      api
        .getInstance()
        .patch(`/v1/finances/recurring-incomes/${encodeURIComponent(id)}`, {
          ...payload,
          today
        } satisfies UpdateRecurringIncomeRequestPayload),
    (t) => ({ title: t('recurringIncomeUpdated') }),
    'incomes'
  );
};

export const useCancelRecurringIncome = () => {
  const today = useReferenceDay();

  return useFinanceMutation<
    Omit<CancelRecurringIncomeRequestPayload, 'today'> & WithId,
    WithMessage
  >(
    ({ id, ...payload }) =>
      api
        .getInstance()
        .post(
          `/v1/finances/recurring-incomes/${encodeURIComponent(id)}/cancel`,
          {
            ...payload,
            today
          } satisfies CancelRecurringIncomeRequestPayload
        ),
    (t) => ({ title: t('recurringIncomeStopped') }),
    'incomes'
  );
};

export const useDeleteRecurringIncome = () =>
  useFinanceMutation<WithId, WithMessage>(
    ({ id }) =>
      api
        .getInstance()
        .delete(`/v1/finances/recurring-incomes/${encodeURIComponent(id)}`),
    (t) => ({ title: t('recurringIncomeDeleted') }),
    'incomes'
  );

export const useCashFlow = (params?: Omit<CashFlowParams, 'today'>) => {
  const today = useReferenceDay();
  const queryParams: CashFlowParams = {
    today,
    ...(params?.currency ? { currency: params.currency } : {}),
    ...(params?.months ? { months: params.months } : {})
  };

  return useFinanceQuery<GetCashFlowResponseData>({
    queryKey: queryKeys.cashFlow(queryParams),
    request: () =>
      api.getInstance().get('/v1/finances/cash-flow', { params: queryParams }),
    keepsPreviousData: true
  });
};

export const useBudgets = (params?: Omit<BudgetsParams, 'today'>) => {
  const today = useReferenceDay();
  const queryParams: BudgetsParams = {
    today,
    ...(params?.month ? { month: params.month } : {}),
    ...(params?.currency ? { currency: params.currency } : {})
  };

  return useFinanceQuery<GetBudgetsResponseData>({
    queryKey: queryKeys.budgets(queryParams),
    request: () =>
      api.getInstance().get('/v1/finances/budgets', { params: queryParams }),
    keepsPreviousData: true
  });
};

export const useUpsertBudget = () =>
  useFinanceMutation<UpsertBudgetRequestPayload, UpsertBudgetResponseData>(
    (payload) =>
      api
        .getInstance()
        .put(
          '/v1/finances/budgets',
          payload satisfies UpsertBudgetRequestPayload
        ),
    (t) => ({ title: t('budgetSaved') }),
    'budgets'
  );

export const useDeleteBudget = () =>
  useFinanceMutation<WithId, WithMessage>(
    ({ id }) =>
      api
        .getInstance()
        .delete(`/v1/finances/budgets/${encodeURIComponent(id)}`),
    (t) => ({ title: t('budgetDeleted') }),
    'budgets'
  );

export const useCopyBudgets = () =>
  useFinanceMutation<CopyBudgetsRequestPayload, CopyBudgetsResponseData>(
    (payload) => api.getInstance().post('/v1/finances/budgets/copy', payload),
    (t, { copiedCount }) => ({
      title: t('budgetsCopied'),
      description: t('budgetsCopiedDetail', { count: copiedCount })
    }),
    'budgets'
  );

export const useFinanceCalendar = (
  params: Omit<FinanceCalendarParams, 'today'>
) => {
  const today = useReferenceDay();
  const calendarParams: FinanceCalendarParams = { ...params, today };

  return useFinanceQuery<GetFinanceCalendarResponseData>({
    queryKey: queryKeys.financeCalendar(calendarParams),
    request: () =>
      api
        .getInstance()
        .get('/v1/finances/calendar', { params: calendarParams }),
    keepsPreviousData: true
  });
};

export const useFinanceReport = (
  params: Maybe<Omit<FinanceReportParams, 'today'>>
) => {
  const today = useReferenceDay();
  const reportParams: Maybe<FinanceReportParams> = params && {
    ...params,
    today
  };

  return useFinanceQuery<GetFinanceReportResponseData>({
    queryKey: queryKeys.financeReport(
      reportParams ?? { today, from: '', to: '' }
    ),
    request: reportParams
      ? () =>
          api
            .getInstance()
            .get('/v1/finances/reports', { params: reportParams })
      : null,
    keepsPreviousData: true
  });
};

export const useExpenses = (filters: ExpenseFilters, isEnabled = true) => {
  const today = useReferenceDay();

  return useFinanceQuery<GetExpensesResponseData>({
    queryKey: queryKeys.expenses(filters, today),
    request: isEnabled
      ? () =>
          api.getInstance().get('/v1/finances/expenses', {
            params: { ...filters, today } satisfies GetExpensesRequestParams
          })
      : null,
    keepsPreviousData: true
  });
};

export const useExpense = (expenseId: Maybe<string>) => {
  const today = useReferenceDay();

  return useFinanceQuery<GetExpenseResponseData>({
    queryKey: queryKeys.expense(expenseId ?? '', today),
    request: expenseId
      ? () =>
          api
            .getInstance()
            .get(expensePath(expenseId), { params: referenceDayParams(today) })
      : null
  });
};

export const usePayments = (filters: PaymentFilters) =>
  useFinanceQuery<GetPaymentsResponseData>({
    queryKey: queryKeys.payments(filters),
    request: () =>
      api.getInstance().get('/v1/finances/payments', { params: filters }),
    keepsPreviousData: true
  });

export const useInstallmentPlans = (filters: InstallmentPlanFilters) =>
  useFinanceQuery<GetInstallmentPlansResponseData>({
    queryKey: queryKeys.installmentPlans(filters),
    request: () =>
      api
        .getInstance()
        .get('/v1/finances/installment-plans', { params: filters }),
    keepsPreviousData: true
  });

export const useInstallmentPlan = (planId: Maybe<string>) => {
  const today = useReferenceDay();

  return useFinanceQuery<GetInstallmentPlanResponseData>({
    queryKey: queryKeys.installmentPlan(planId ?? '', today),
    request: planId
      ? () =>
          api.getInstance().get(installmentPlanPath(planId), {
            params: referenceDayParams(today)
          })
      : null
  });
};

export const useRecurringExpenses = (filters: RecurringExpenseFilters) => {
  const today = useReferenceDay();

  return useFinanceQuery<GetRecurringExpensesResponseData>({
    queryKey: queryKeys.recurringExpenses(filters, today),
    request: () =>
      api.getInstance().get('/v1/finances/recurring-expenses', {
        params: { ...filters, today }
      }),
    keepsPreviousData: true
  });
};

export const useRecurringExpense = (seriesId: Maybe<string>) => {
  const today = useReferenceDay();

  return useFinanceQuery<GetRecurringExpenseResponseData>({
    queryKey: queryKeys.recurringExpense(seriesId ?? '', today),
    request: seriesId
      ? () =>
          api.getInstance().get(recurringExpensePath(seriesId), {
            params: referenceDayParams(today)
          })
      : null
  });
};

export const useCreateExpense = () =>
  useFinanceMutation<CreateExpenseRequestPayload, CreateExpenseResponseData>(
    (payload) =>
      api.getInstance().post('/v1/finances/expenses/create', payload),
    (t, _data, { description }) => ({ title: t('billAdded'), description })
  );

export const useUpdateExpense = () =>
  useFinanceMutation<
    UpdateExpenseRequestPayload & WithId,
    UpdateExpenseResponseData
  >(
    ({ id, ...payload }) =>
      api
        .getInstance()
        .patch(expensePath(id), payload satisfies UpdateExpenseRequestPayload),
    (t, _data, { cancelled }) => {
      if (cancelled === true) return { title: t('billCancelled') };
      if (cancelled === false) return { title: t('billRestored') };

      return { title: t('billUpdated') };
    }
  );

export const useDeleteExpense = () =>
  useFinanceMutation<WithId, DeleteExpenseResponseData>(
    ({ id }) => api.getInstance().delete(expensePath(id)),
    (t) => ({ title: t('billDeleted') })
  );

export const useRecordPayment = () =>
  useFinanceMutation<
    PaymentEntryPayload & Record<'expenseId', string>,
    RecordPaymentResponseData
  >(
    ({ expenseId, ...payload }) =>
      api
        .getInstance()
        .post(
          `${expensePath(expenseId)}/payments/create`,
          payload satisfies PaymentEntryPayload
        ),
    (t) => ({ title: t('paymentRecorded') })
  );

export const useUpdatePayment = () =>
  useFinanceMutation<
    UpdatePaymentRequestPayload & PaymentTarget,
    UpdatePaymentResponseData
  >(
    ({ expenseId, paymentId, ...payload }) =>
      api
        .getInstance()
        .patch(
          paymentPath({ expenseId, paymentId }),
          payload satisfies UpdatePaymentRequestPayload
        ),
    (t) => ({ title: t('paymentUpdated') })
  );

export const useVoidPayment = () =>
  useFinanceMutation<PaymentTarget, VoidPaymentResponseData>(
    (target) => api.getInstance().delete(paymentPath(target)),
    (t) => ({ title: t('paymentVoided') })
  );

export const useCreateInstallmentPlan = () =>
  useFinanceMutation<
    CreateInstallmentPlanRequestPayload,
    CreateInstallmentPlanResponseData
  >(
    (payload) =>
      api.getInstance().post('/v1/finances/installment-plans/create', payload),
    (t, _data, { description, installmentCount }) => ({
      title: t('planAdded'),
      description: t('planAddedDetail', {
        description,
        count: installmentCount
      })
    })
  );

export const useUpdateInstallmentPlan = () =>
  useFinanceMutation<
    UpdateInstallmentPlanRequestPayload & WithId,
    InstallmentPlanChangeResponseData
  >(
    ({ id, ...payload }) =>
      api
        .getInstance()
        .patch(
          installmentPlanPath(id),
          payload satisfies UpdateInstallmentPlanRequestPayload
        ),
    (t) => ({ title: t('planUpdated') })
  );

export const useRescheduleInstallmentPlan = () =>
  useFinanceMutation<
    RescheduleInstallmentPlanRequestPayload & WithId,
    InstallmentPlanChangeResponseData
  >(
    ({ id, ...payload }) =>
      api
        .getInstance()
        .post(
          `${installmentPlanPath(id)}/reschedule`,
          payload satisfies RescheduleInstallmentPlanRequestPayload
        ),
    (t) => ({ title: t('planRescheduled') })
  );

export const useCancelInstallmentPlan = () =>
  useFinanceMutation<WithId, InstallmentPlanChangeResponseData>(
    ({ id }) => api.getInstance().post(`${installmentPlanPath(id)}/cancel`, {}),
    (t) => ({ title: t('planCancelled') })
  );

export const useDeleteInstallmentPlan = () =>
  useFinanceMutation<WithId, InstallmentPlanChangeResponseData>(
    ({ id }) => api.getInstance().delete(installmentPlanPath(id)),
    (t) => ({ title: t('planDeleted') })
  );

export const useCreateRecurringExpense = () =>
  useFinanceMutation<
    CreateRecurringExpenseRequestPayload,
    CreateRecurringExpenseResponseData
  >(
    (payload) =>
      api.getInstance().post('/v1/finances/recurring-expenses/create', payload),
    (t, _data, { description }) => ({ title: t('seriesAdded'), description })
  );

export const useUpdateRecurringExpense = () =>
  useFinanceMutation<
    UpdateRecurringExpenseRequestPayload & WithId,
    RecurringExpenseChangeResponseData
  >(
    ({ id, ...payload }) =>
      api
        .getInstance()
        .patch(
          recurringExpensePath(id),
          payload satisfies UpdateRecurringExpenseRequestPayload
        ),
    (t) => ({ title: t('seriesUpdated') })
  );

export const useCancelRecurringExpense = () =>
  useFinanceMutation<
    CancelRecurringExpenseRequestPayload & WithId,
    RecurringExpenseChangeResponseData
  >(
    ({ id, ...payload }) =>
      api
        .getInstance()
        .post(
          `${recurringExpensePath(id)}/cancel`,
          payload satisfies CancelRecurringExpenseRequestPayload
        ),
    (t) => ({ title: t('seriesStopped') })
  );

export const useDeleteRecurringExpense = () =>
  useFinanceMutation<WithId, RecurringExpenseChangeResponseData>(
    ({ id }) => api.getInstance().delete(recurringExpensePath(id)),
    (t) => ({ title: t('seriesDeleted') })
  );

export const useCreateCreditCard = () =>
  useFinanceMutation<
    CreateCreditCardRequestPayload,
    CreateCreditCardResponseData
  >(
    (payload) =>
      api.getInstance().post('/v1/finances/credit-cards/create', payload),
    (t, _data, { name }) => ({ title: t('cardAdded'), description: name })
  );

export const useUpdateCreditCard = () =>
  useFinanceMutation<
    UpdateCreditCardRequestPayload & WithId,
    UpdateCreditCardResponseData
  >(
    ({ id, ...payload }) =>
      api
        .getInstance()
        .patch(
          creditCardPath(id),
          payload satisfies UpdateCreditCardRequestPayload
        ),
    (t, { movedBills }) => ({
      title: t('cardUpdated'),
      description:
        movedBills > 0 ? t('cardBillsMoved', { count: movedBills }) : undefined
    })
  );

export const useDeleteCreditCard = () =>
  useFinanceMutation<WithId, DeleteCreditCardResponseData>(
    ({ id }) => api.getInstance().delete(creditCardPath(id)),
    (t) => ({ title: t('cardDeleted') })
  );

export const useUpdateFinanceSettings = () =>
  useFinanceMutation<
    UpdateFinanceSettingsRequestPayload,
    UpdateFinanceSettingsResponseData
  >(
    (payload) => api.getInstance().put('/v1/finances/settings', payload),
    (t, { settings }) => {
      const { reminderLeadDays, remindOverdue } = settings;
      const remindsUpcoming =
        settings.remindUpcomingBills || settings.remindUpcomingInstallments;

      return {
        title: t('remindersUpdated'),
        description: !remindsUpcoming
          ? remindOverdue
            ? t('remindersOverdueOnly')
            : t('remindersOff')
          : reminderLeadDays === 0
            ? t('remindersOnDueDay')
            : t('remindersLeadDays', { days: reminderLeadDays })
      };
    },
    'settings'
  );
