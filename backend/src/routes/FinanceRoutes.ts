import { Router, type Application } from 'express';

import {
  cancelInstallmentPlanControllerHandler,
  cancelRecurringExpenseControllerHandler,
  cancelRecurringIncomeControllerHandler,
  copyBudgetsControllerHandler,
  createCreditCardControllerHandler,
  createExpenseControllerHandler,
  createIncomeControllerHandler,
  createInstallmentPlanControllerHandler,
  createRecurringExpenseControllerHandler,
  createRecurringIncomeControllerHandler,
  deleteBudgetControllerHandler,
  deleteCreditCardControllerHandler,
  deleteExpenseControllerHandler,
  deleteIncomeControllerHandler,
  deleteInstallmentPlanControllerHandler,
  deleteRecurringExpenseControllerHandler,
  deleteRecurringIncomeControllerHandler,
  getAllCreditCardsControllerHandler,
  getAllExpensesControllerHandler,
  getAllIncomesControllerHandler,
  getAllInstallmentPlansControllerHandler,
  getAllPaymentsControllerHandler,
  getAllRecurringExpensesControllerHandler,
  getAllRecurringIncomesControllerHandler,
  getBudgetsControllerHandler,
  getCashFlowControllerHandler,
  getCreditCardStatementsControllerHandler,
  getExpenseControllerHandler,
  getFinanceAlertsControllerHandler,
  getFinanceCalendarControllerHandler,
  getFinanceNotificationsControllerHandler,
  getFinanceReportControllerHandler,
  getFinanceSettingsControllerHandler,
  getFinanceSummaryControllerHandler,
  getIncomeControllerHandler,
  getInstallmentPlanControllerHandler,
  getRecurringExpenseControllerHandler,
  markFinanceNotificationsControllerHandler,
  payCreditCardStatementControllerHandler,
  receiveIncomeControllerHandler,
  recordPaymentControllerHandler,
  rescheduleInstallmentPlanControllerHandler,
  updateCreditCardControllerHandler,
  updateExpenseControllerHandler,
  updateFinanceSettingsControllerHandler,
  updateIncomeControllerHandler,
  updateInstallmentPlanControllerHandler,
  updatePaymentControllerHandler,
  updateRecurringExpenseControllerHandler,
  updateRecurringIncomeControllerHandler,
  upsertBudgetControllerHandler,
  voidIncomeReceiptControllerHandler,
  voidPaymentControllerHandler
} from '@/controllers/finance';
import { authMiddleware } from '@/middleware';

const financeRouter = Router();

financeRouter.get(
  '/v1/finances/summary',
  authMiddleware,
  getFinanceSummaryControllerHandler as Application
);

financeRouter.get(
  '/v1/finances/calendar',
  authMiddleware,
  getFinanceCalendarControllerHandler as Application
);

financeRouter.get(
  '/v1/finances/reports',
  authMiddleware,
  getFinanceReportControllerHandler as Application
);

financeRouter.get(
  '/v1/finances/alerts',
  authMiddleware,
  getFinanceAlertsControllerHandler as Application
);

financeRouter.get(
  '/v1/finances/notifications',
  authMiddleware,
  getFinanceNotificationsControllerHandler as Application
);

financeRouter.post(
  '/v1/finances/notifications/marks',
  authMiddleware,
  markFinanceNotificationsControllerHandler as Application
);

financeRouter.get(
  '/v1/finances/settings',
  authMiddleware,
  getFinanceSettingsControllerHandler as Application
);

financeRouter.put(
  '/v1/finances/settings',
  authMiddleware,
  updateFinanceSettingsControllerHandler as Application
);

financeRouter.get(
  '/v1/finances/credit-cards',
  authMiddleware,
  getAllCreditCardsControllerHandler as Application
);

financeRouter.post(
  '/v1/finances/credit-cards',
  authMiddleware,
  createCreditCardControllerHandler as Application
);

financeRouter.patch(
  '/v1/finances/credit-cards/:id',
  authMiddleware,
  updateCreditCardControllerHandler as Application
);

financeRouter.delete(
  '/v1/finances/credit-cards/:id',
  authMiddleware,
  deleteCreditCardControllerHandler as Application
);

financeRouter.get(
  '/v1/finances/credit-cards/:id/statements',
  authMiddleware,
  getCreditCardStatementsControllerHandler as Application
);

financeRouter.post(
  '/v1/finances/credit-cards/:id/statements/:month/pay',
  authMiddleware,
  payCreditCardStatementControllerHandler as Application
);

financeRouter.get(
  '/v1/finances/expenses',
  authMiddleware,
  getAllExpensesControllerHandler as Application
);

financeRouter.post(
  '/v1/finances/expenses',
  authMiddleware,
  createExpenseControllerHandler as Application
);

financeRouter.get(
  '/v1/finances/expenses/:id',
  authMiddleware,
  getExpenseControllerHandler as Application
);

financeRouter.patch(
  '/v1/finances/expenses/:id',
  authMiddleware,
  updateExpenseControllerHandler as Application
);

financeRouter.delete(
  '/v1/finances/expenses/:id',
  authMiddleware,
  deleteExpenseControllerHandler as Application
);

financeRouter.post(
  '/v1/finances/expenses/:id/payments',
  authMiddleware,
  recordPaymentControllerHandler as Application
);

financeRouter.patch(
  '/v1/finances/expenses/:id/payments/:paymentId',
  authMiddleware,
  updatePaymentControllerHandler as Application
);

financeRouter.delete(
  '/v1/finances/expenses/:id/payments/:paymentId',
  authMiddleware,
  voidPaymentControllerHandler as Application
);

financeRouter.get(
  '/v1/finances/payments',
  authMiddleware,
  getAllPaymentsControllerHandler as Application
);

financeRouter.get(
  '/v1/finances/installment-plans',
  authMiddleware,
  getAllInstallmentPlansControllerHandler as Application
);

financeRouter.post(
  '/v1/finances/installment-plans',
  authMiddleware,
  createInstallmentPlanControllerHandler as Application
);

financeRouter.get(
  '/v1/finances/installment-plans/:id',
  authMiddleware,
  getInstallmentPlanControllerHandler as Application
);

financeRouter.patch(
  '/v1/finances/installment-plans/:id',
  authMiddleware,
  updateInstallmentPlanControllerHandler as Application
);

financeRouter.post(
  '/v1/finances/installment-plans/:id/reschedule',
  authMiddleware,
  rescheduleInstallmentPlanControllerHandler as Application
);

financeRouter.post(
  '/v1/finances/installment-plans/:id/cancel',
  authMiddleware,
  cancelInstallmentPlanControllerHandler as Application
);

financeRouter.delete(
  '/v1/finances/installment-plans/:id',
  authMiddleware,
  deleteInstallmentPlanControllerHandler as Application
);

financeRouter.get(
  '/v1/finances/recurring-expenses',
  authMiddleware,
  getAllRecurringExpensesControllerHandler as Application
);

financeRouter.post(
  '/v1/finances/recurring-expenses',
  authMiddleware,
  createRecurringExpenseControllerHandler as Application
);

financeRouter.get(
  '/v1/finances/recurring-expenses/:id',
  authMiddleware,
  getRecurringExpenseControllerHandler as Application
);

financeRouter.patch(
  '/v1/finances/recurring-expenses/:id',
  authMiddleware,
  updateRecurringExpenseControllerHandler as Application
);

financeRouter.post(
  '/v1/finances/recurring-expenses/:id/cancel',
  authMiddleware,
  cancelRecurringExpenseControllerHandler as Application
);

financeRouter.delete(
  '/v1/finances/recurring-expenses/:id',
  authMiddleware,
  deleteRecurringExpenseControllerHandler as Application
);

financeRouter.get(
  '/v1/finances/incomes',
  authMiddleware,
  getAllIncomesControllerHandler as Application
);

financeRouter.post(
  '/v1/finances/incomes',
  authMiddleware,
  createIncomeControllerHandler as Application
);

financeRouter.get(
  '/v1/finances/incomes/:id',
  authMiddleware,
  getIncomeControllerHandler as Application
);

financeRouter.patch(
  '/v1/finances/incomes/:id',
  authMiddleware,
  updateIncomeControllerHandler as Application
);

financeRouter.post(
  '/v1/finances/incomes/:id/receive',
  authMiddleware,
  receiveIncomeControllerHandler as Application
);

financeRouter.delete(
  '/v1/finances/incomes/:id/receipts/:receiptId',
  authMiddleware,
  voidIncomeReceiptControllerHandler as Application
);

financeRouter.delete(
  '/v1/finances/incomes/:id',
  authMiddleware,
  deleteIncomeControllerHandler as Application
);

financeRouter.get(
  '/v1/finances/recurring-incomes',
  authMiddleware,
  getAllRecurringIncomesControllerHandler as Application
);

financeRouter.post(
  '/v1/finances/recurring-incomes',
  authMiddleware,
  createRecurringIncomeControllerHandler as Application
);

financeRouter.patch(
  '/v1/finances/recurring-incomes/:id',
  authMiddleware,
  updateRecurringIncomeControllerHandler as Application
);

financeRouter.post(
  '/v1/finances/recurring-incomes/:id/cancel',
  authMiddleware,
  cancelRecurringIncomeControllerHandler as Application
);

financeRouter.delete(
  '/v1/finances/recurring-incomes/:id',
  authMiddleware,
  deleteRecurringIncomeControllerHandler as Application
);

financeRouter.get(
  '/v1/finances/cash-flow',
  authMiddleware,
  getCashFlowControllerHandler as Application
);

financeRouter.get(
  '/v1/finances/budgets',
  authMiddleware,
  getBudgetsControllerHandler as Application
);

financeRouter.put(
  '/v1/finances/budgets',
  authMiddleware,
  upsertBudgetControllerHandler as Application
);

financeRouter.post(
  '/v1/finances/budgets/copy',
  authMiddleware,
  copyBudgetsControllerHandler as Application
);

financeRouter.delete(
  '/v1/finances/budgets/:id',
  authMiddleware,
  deleteBudgetControllerHandler as Application
);

export { financeRouter };
