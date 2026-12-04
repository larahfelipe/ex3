import { FinanceLimits } from '@/config/Constants';
import { addDays, formatCalendarMonth } from '@/domain/CalendarDay';
import {
  groupStatementAlerts,
  type CardStatementAlertSummary
} from '@/domain/CardStatementSummary';
import {
  budgetAlertsOf,
  evaluateCategoryBudgets,
  type BudgetAlert
} from '@/domain/FinanceBudgets';
import {
  activeNotificationsOf,
  visibleNotificationsOf,
  type FinanceNotification
} from '@/domain/FinanceNotifications';
import type {
  CategoryBudgetRepository,
  FinanceNotificationRepository,
  FinanceReportRepository,
  RecurringExpenseRepository
} from '@/infra/database';

import { generateDueOccurrences } from './OccurrenceHorizon';

export type NotificationSources = Record<
  'financeReportRepository',
  FinanceReportRepository
> &
  Record<'recurringExpenseRepository', RecurringExpenseRepository> &
  Record<'financeNotificationRepository', FinanceNotificationRepository> &
  Partial<Record<'categoryBudgetRepository', CategoryBudgetRepository>>;

export type NotificationFeed = Record<
  'notifications',
  Array<FinanceNotification>
> &
  Record<'unreadCount' | 'total', number> & {
    budgetAlerts: Array<BudgetAlert>;
    statementSummaries: Array<CardStatementAlertSummary>;
  };

type FeedQuery = Record<'userId', string> & Record<'today', Date>;

const loadReminderExpenses = async (
  { financeReportRepository, recurringExpenseRepository }: NotificationSources,
  { userId, today }: FeedQuery
) => {
  await generateDueOccurrences(recurringExpenseRepository, { userId, today });

  const reminders = await financeReportRepository.getSettings(userId);
  const expenses = await financeReportRepository.getOpenDueThrough({
    userId,
    through: addDays(today, reminders.reminderLeadDays),
    today
  });

  return { expenses, reminders };
};

export const activeNotificationsFor = async (
  sources: NotificationSources,
  query: FeedQuery
) => {
  const { expenses, reminders } = await loadReminderExpenses(sources, query);

  return activeNotificationsOf({ expenses, reminders, today: query.today });
};

const currentBudgetAlertsFor = async (
  repository: CategoryBudgetRepository | undefined,
  { userId, today }: FeedQuery
): Promise<Array<BudgetAlert>> => {
  if (!repository) return [];

  const month = formatCalendarMonth(today);
  const { budgets, currentExpenses, history } =
    await repository.getEvaluationInputs({ userId, month });

  if (budgets.length === 0) return [];

  return budgetAlertsOf(
    evaluateCategoryBudgets({
      budgets,
      currentExpenses,
      history
    })
  );
};

export const notificationFeedFor = async (
  sources: NotificationSources,
  query: FeedQuery
): Promise<NotificationFeed> => {
  const { expenses, reminders } = await loadReminderExpenses(sources, query);
  const active = activeNotificationsOf({
    expenses,
    reminders,
    today: query.today
  });
  const [marks, budgetAlerts] = await Promise.all([
    sources.financeNotificationRepository.getMarks({
      userId: query.userId,
      activeKeys: active.map(({ key }) => key)
    }),
    currentBudgetAlertsFor(sources.categoryBudgetRepository, query)
  ]);
  const visible = visibleNotificationsOf(active, marks);
  const statementSummaries = groupStatementAlerts(expenses, query.today);

  return {
    notifications: visible.slice(0, FinanceLimits.NOTIFICATION_ITEMS_LIMIT),
    unreadCount: visible.filter(({ isRead }) => !isRead).length,
    total: visible.length,
    budgetAlerts,
    statementSummaries
  };
};
