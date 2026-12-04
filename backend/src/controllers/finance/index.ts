import type { Request, Response } from 'express';

import {
  CategoryBudgetRepository,
  CreditCardRepository,
  ExpenseRepository,
  FinanceIncomeRepository,
  FinanceNotificationRepository,
  FinanceReportRepository,
  InstallmentPlanRepository,
  RecurringExpenseRepository
} from '@/infra/database';
import {
  CancelInstallmentPlanService,
  CancelRecurringExpenseService,
  CategoryBudgetService,
  CreateCreditCardService,
  CreateExpenseService,
  CreateInstallmentPlanService,
  CreateRecurringExpenseService,
  DeleteCreditCardService,
  DeleteExpenseService,
  DeleteInstallmentPlanService,
  DeleteRecurringExpenseService,
  GetAllCreditCardsService,
  GetAllExpensesService,
  GetAllInstallmentPlansService,
  GetAllPaymentsService,
  GetAllRecurringExpensesService,
  GetCashFlowService,
  GetCreditCardStatementsService,
  GetExpenseService,
  GetFinanceAlertsService,
  GetFinanceCalendarService,
  GetFinanceNotificationsService,
  GetFinanceReportService,
  GetFinanceSettingsService,
  GetFinanceSummaryService,
  GetInstallmentPlanService,
  GetRecurringExpenseService,
  IncomeEntryService,
  MarkFinanceNotificationsService,
  PayCreditCardStatementService,
  RecordPaymentService,
  RecurringIncomeService,
  RescheduleInstallmentPlanService,
  UpdateCreditCardService,
  UpdateExpenseService,
  UpdateFinanceSettingsService,
  UpdateInstallmentPlanService,
  UpdatePaymentService,
  UpdateRecurringExpenseService,
  VoidPaymentService
} from '@/services/finance';

import { CancelInstallmentPlanController } from './CancelInstallmentPlanController';
import { CancelRecurringExpenseController } from './CancelRecurringExpenseController';
import {
  CopyBudgetsController,
  DeleteBudgetController,
  GetBudgetsController,
  UpsertBudgetController
} from './CategoryBudgetControllers';
import { CreateCreditCardController } from './CreateCreditCardController';
import { CreateExpenseController } from './CreateExpenseController';
import { CreateInstallmentPlanController } from './CreateInstallmentPlanController';
import { CreateRecurringExpenseController } from './CreateRecurringExpenseController';
import { DeleteCreditCardController } from './DeleteCreditCardController';
import { DeleteExpenseController } from './DeleteExpenseController';
import { DeleteInstallmentPlanController } from './DeleteInstallmentPlanController';
import { DeleteRecurringExpenseController } from './DeleteRecurringExpenseController';
import {
  CancelRecurringIncomeController,
  CreateIncomeController,
  CreateRecurringIncomeController,
  DeleteIncomeController,
  DeleteRecurringIncomeController,
  GetAllIncomesController,
  GetAllRecurringIncomesController,
  GetCashFlowController,
  GetIncomeController,
  ReceiveIncomeController,
  UpdateIncomeController,
  UpdateRecurringIncomeController,
  VoidIncomeReceiptController
} from './FinanceIncomeControllers';
import { GetAllCreditCardsController } from './GetAllCreditCardsController';
import { GetAllExpensesController } from './GetAllExpensesController';
import { GetAllInstallmentPlansController } from './GetAllInstallmentPlansController';
import { GetAllPaymentsController } from './GetAllPaymentsController';
import { GetAllRecurringExpensesController } from './GetAllRecurringExpensesController';
import { GetCreditCardStatementsController } from './GetCreditCardStatementsController';
import { GetExpenseController } from './GetExpenseController';
import { GetFinanceAlertsController } from './GetFinanceAlertsController';
import { GetFinanceCalendarController } from './GetFinanceCalendarController';
import { GetFinanceNotificationsController } from './GetFinanceNotificationsController';
import { GetFinanceReportController } from './GetFinanceReportController';
import { GetFinanceSettingsController } from './GetFinanceSettingsController';
import { GetFinanceSummaryController } from './GetFinanceSummaryController';
import { GetInstallmentPlanController } from './GetInstallmentPlanController';
import { GetRecurringExpenseController } from './GetRecurringExpenseController';
import { MarkFinanceNotificationsController } from './MarkFinanceNotificationsController';
import { PayCreditCardStatementController } from './PayCreditCardStatementController';
import { RecordPaymentController } from './RecordPaymentController';
import { RescheduleInstallmentPlanController } from './RescheduleInstallmentPlanController';
import { UpdateCreditCardController } from './UpdateCreditCardController';
import { UpdateExpenseController } from './UpdateExpenseController';
import { UpdateFinanceSettingsController } from './UpdateFinanceSettingsController';
import { UpdateInstallmentPlanController } from './UpdateInstallmentPlanController';
import { UpdatePaymentController } from './UpdatePaymentController';
import { UpdateRecurringExpenseController } from './UpdateRecurringExpenseController';
import { VoidPaymentController } from './VoidPaymentController';

export const cancelInstallmentPlanControllerHandler = (
  req: Request,
  res: Response
) => {
  const installmentPlanRepository = InstallmentPlanRepository.getInstance();

  const cancelInstallmentPlanService = CancelInstallmentPlanService.getInstance(
    installmentPlanRepository
  );

  const cancelInstallmentPlanController =
    CancelInstallmentPlanController.getInstance(cancelInstallmentPlanService);

  return cancelInstallmentPlanController.handle(req, res);
};

export const cancelRecurringExpenseControllerHandler = (
  req: Request,
  res: Response
) => {
  const recurringExpenseRepository = RecurringExpenseRepository.getInstance();

  const cancelRecurringExpenseService =
    CancelRecurringExpenseService.getInstance(recurringExpenseRepository);

  const cancelRecurringExpenseController =
    CancelRecurringExpenseController.getInstance(cancelRecurringExpenseService);

  return cancelRecurringExpenseController.handle(req, res);
};

export const createCreditCardControllerHandler = (
  req: Request,
  res: Response
) => {
  const creditCardRepository = CreditCardRepository.getInstance();

  const createCreditCardService =
    CreateCreditCardService.getInstance(creditCardRepository);

  const createCreditCardController = CreateCreditCardController.getInstance(
    createCreditCardService
  );

  return createCreditCardController.handle(req, res);
};

export const createExpenseControllerHandler = (req: Request, res: Response) => {
  const expenseRepository = ExpenseRepository.getInstance();

  const createExpenseService =
    CreateExpenseService.getInstance(expenseRepository);

  const createExpenseController =
    CreateExpenseController.getInstance(createExpenseService);

  return createExpenseController.handle(req, res);
};

export const createInstallmentPlanControllerHandler = (
  req: Request,
  res: Response
) => {
  const installmentPlanRepository = InstallmentPlanRepository.getInstance();

  const createInstallmentPlanService = CreateInstallmentPlanService.getInstance(
    installmentPlanRepository
  );

  const createInstallmentPlanController =
    CreateInstallmentPlanController.getInstance(createInstallmentPlanService);

  return createInstallmentPlanController.handle(req, res);
};

export const createRecurringExpenseControllerHandler = (
  req: Request,
  res: Response
) => {
  const recurringExpenseRepository = RecurringExpenseRepository.getInstance();

  const createRecurringExpenseService =
    CreateRecurringExpenseService.getInstance(recurringExpenseRepository);

  const createRecurringExpenseController =
    CreateRecurringExpenseController.getInstance(createRecurringExpenseService);

  return createRecurringExpenseController.handle(req, res);
};

export const deleteCreditCardControllerHandler = (
  req: Request,
  res: Response
) => {
  const creditCardRepository = CreditCardRepository.getInstance();

  const deleteCreditCardService =
    DeleteCreditCardService.getInstance(creditCardRepository);

  const deleteCreditCardController = DeleteCreditCardController.getInstance(
    deleteCreditCardService
  );

  return deleteCreditCardController.handle(req, res);
};

export const deleteExpenseControllerHandler = (req: Request, res: Response) => {
  const expenseRepository = ExpenseRepository.getInstance();

  const deleteExpenseService =
    DeleteExpenseService.getInstance(expenseRepository);

  const deleteExpenseController =
    DeleteExpenseController.getInstance(deleteExpenseService);

  return deleteExpenseController.handle(req, res);
};

export const deleteInstallmentPlanControllerHandler = (
  req: Request,
  res: Response
) => {
  const installmentPlanRepository = InstallmentPlanRepository.getInstance();

  const deleteInstallmentPlanService = DeleteInstallmentPlanService.getInstance(
    installmentPlanRepository
  );

  const deleteInstallmentPlanController =
    DeleteInstallmentPlanController.getInstance(deleteInstallmentPlanService);

  return deleteInstallmentPlanController.handle(req, res);
};

export const deleteRecurringExpenseControllerHandler = (
  req: Request,
  res: Response
) => {
  const recurringExpenseRepository = RecurringExpenseRepository.getInstance();

  const deleteRecurringExpenseService =
    DeleteRecurringExpenseService.getInstance(recurringExpenseRepository);

  const deleteRecurringExpenseController =
    DeleteRecurringExpenseController.getInstance(deleteRecurringExpenseService);

  return deleteRecurringExpenseController.handle(req, res);
};

export const getAllCreditCardsControllerHandler = (
  req: Request,
  res: Response
) => {
  const creditCardRepository = CreditCardRepository.getInstance();

  const getAllCreditCardsService =
    GetAllCreditCardsService.getInstance(creditCardRepository);

  const getAllCreditCardsController = GetAllCreditCardsController.getInstance(
    getAllCreditCardsService
  );

  return getAllCreditCardsController.handle(req, res);
};

export const getAllExpensesControllerHandler = (
  req: Request,
  res: Response
) => {
  const expenseRepository = ExpenseRepository.getInstance();
  const recurringExpenseRepository = RecurringExpenseRepository.getInstance();

  const getAllExpensesService = GetAllExpensesService.getInstance(
    expenseRepository,
    recurringExpenseRepository
  );

  const getAllExpensesController = GetAllExpensesController.getInstance(
    getAllExpensesService
  );

  return getAllExpensesController.handle(req, res);
};

export const getAllInstallmentPlansControllerHandler = (
  req: Request,
  res: Response
) => {
  const installmentPlanRepository = InstallmentPlanRepository.getInstance();

  const getAllInstallmentPlansService =
    GetAllInstallmentPlansService.getInstance(installmentPlanRepository);

  const getAllInstallmentPlansController =
    GetAllInstallmentPlansController.getInstance(getAllInstallmentPlansService);

  return getAllInstallmentPlansController.handle(req, res);
};

export const getAllPaymentsControllerHandler = (
  req: Request,
  res: Response
) => {
  const expenseRepository = ExpenseRepository.getInstance();

  const getAllPaymentsService =
    GetAllPaymentsService.getInstance(expenseRepository);

  const getAllPaymentsController = GetAllPaymentsController.getInstance(
    getAllPaymentsService
  );

  return getAllPaymentsController.handle(req, res);
};

export const getAllRecurringExpensesControllerHandler = (
  req: Request,
  res: Response
) => {
  const recurringExpenseRepository = RecurringExpenseRepository.getInstance();

  const getAllRecurringExpensesService =
    GetAllRecurringExpensesService.getInstance(recurringExpenseRepository);

  const getAllRecurringExpensesController =
    GetAllRecurringExpensesController.getInstance(
      getAllRecurringExpensesService
    );

  return getAllRecurringExpensesController.handle(req, res);
};

export const getExpenseControllerHandler = (req: Request, res: Response) => {
  const expenseRepository = ExpenseRepository.getInstance();

  const getExpenseService = GetExpenseService.getInstance(expenseRepository);

  const getExpenseController =
    GetExpenseController.getInstance(getExpenseService);

  return getExpenseController.handle(req, res);
};

export const getFinanceAlertsControllerHandler = (
  req: Request,
  res: Response
) => {
  const financeReportRepository = FinanceReportRepository.getInstance();
  const recurringExpenseRepository = RecurringExpenseRepository.getInstance();

  const getFinanceAlertsService = GetFinanceAlertsService.getInstance(
    financeReportRepository,
    recurringExpenseRepository
  );

  const getFinanceAlertsController = GetFinanceAlertsController.getInstance(
    getFinanceAlertsService
  );

  return getFinanceAlertsController.handle(req, res);
};

const notificationSources = () => ({
  financeReportRepository: FinanceReportRepository.getInstance(),
  recurringExpenseRepository: RecurringExpenseRepository.getInstance(),
  financeNotificationRepository: FinanceNotificationRepository.getInstance(),
  categoryBudgetRepository: CategoryBudgetRepository.getInstance()
});

export const getFinanceNotificationsControllerHandler = (
  req: Request,
  res: Response
) => {
  const getFinanceNotificationsService =
    GetFinanceNotificationsService.getInstance(notificationSources());

  const getFinanceNotificationsController =
    GetFinanceNotificationsController.getInstance(
      getFinanceNotificationsService
    );

  return getFinanceNotificationsController.handle(req, res);
};

export const markFinanceNotificationsControllerHandler = (
  req: Request,
  res: Response
) => {
  const markFinanceNotificationsService =
    MarkFinanceNotificationsService.getInstance(notificationSources());

  const markFinanceNotificationsController =
    MarkFinanceNotificationsController.getInstance(
      markFinanceNotificationsService
    );

  return markFinanceNotificationsController.handle(req, res);
};

export const getFinanceCalendarControllerHandler = (
  req: Request,
  res: Response
) => {
  const financeReportRepository = FinanceReportRepository.getInstance();
  const recurringExpenseRepository = RecurringExpenseRepository.getInstance();

  const getFinanceCalendarService = GetFinanceCalendarService.getInstance(
    financeReportRepository,
    recurringExpenseRepository
  );

  const getFinanceCalendarController = GetFinanceCalendarController.getInstance(
    getFinanceCalendarService
  );

  return getFinanceCalendarController.handle(req, res);
};

export const getFinanceReportControllerHandler = (
  req: Request,
  res: Response
) => {
  const financeReportRepository = FinanceReportRepository.getInstance();
  const recurringExpenseRepository = RecurringExpenseRepository.getInstance();

  const getFinanceReportService = GetFinanceReportService.getInstance(
    financeReportRepository,
    recurringExpenseRepository
  );

  const getFinanceReportController = GetFinanceReportController.getInstance(
    getFinanceReportService
  );

  return getFinanceReportController.handle(req, res);
};

export const getFinanceSettingsControllerHandler = (
  req: Request,
  res: Response
) => {
  const financeReportRepository = FinanceReportRepository.getInstance();

  const getFinanceSettingsService = GetFinanceSettingsService.getInstance(
    financeReportRepository
  );

  const getFinanceSettingsController = GetFinanceSettingsController.getInstance(
    getFinanceSettingsService
  );

  return getFinanceSettingsController.handle(req, res);
};

export const getFinanceSummaryControllerHandler = (
  req: Request,
  res: Response
) => {
  const financeReportRepository = FinanceReportRepository.getInstance();
  const expenseRepository = ExpenseRepository.getInstance();
  const recurringExpenseRepository = RecurringExpenseRepository.getInstance();

  const getFinanceSummaryService = GetFinanceSummaryService.getInstance(
    financeReportRepository,
    expenseRepository,
    recurringExpenseRepository
  );

  const getFinanceSummaryController = GetFinanceSummaryController.getInstance(
    getFinanceSummaryService
  );

  return getFinanceSummaryController.handle(req, res);
};

export const getInstallmentPlanControllerHandler = (
  req: Request,
  res: Response
) => {
  const installmentPlanRepository = InstallmentPlanRepository.getInstance();

  const getInstallmentPlanService = GetInstallmentPlanService.getInstance(
    installmentPlanRepository
  );

  const getInstallmentPlanController = GetInstallmentPlanController.getInstance(
    getInstallmentPlanService
  );

  return getInstallmentPlanController.handle(req, res);
};

export const getRecurringExpenseControllerHandler = (
  req: Request,
  res: Response
) => {
  const recurringExpenseRepository = RecurringExpenseRepository.getInstance();

  const getRecurringExpenseService = GetRecurringExpenseService.getInstance(
    recurringExpenseRepository
  );

  const getRecurringExpenseController =
    GetRecurringExpenseController.getInstance(getRecurringExpenseService);

  return getRecurringExpenseController.handle(req, res);
};

export const recordPaymentControllerHandler = (req: Request, res: Response) => {
  const expenseRepository = ExpenseRepository.getInstance();

  const recordPaymentService =
    RecordPaymentService.getInstance(expenseRepository);

  const recordPaymentController =
    RecordPaymentController.getInstance(recordPaymentService);

  return recordPaymentController.handle(req, res);
};

export const rescheduleInstallmentPlanControllerHandler = (
  req: Request,
  res: Response
) => {
  const installmentPlanRepository = InstallmentPlanRepository.getInstance();

  const rescheduleInstallmentPlanService =
    RescheduleInstallmentPlanService.getInstance(installmentPlanRepository);

  const rescheduleInstallmentPlanController =
    RescheduleInstallmentPlanController.getInstance(
      rescheduleInstallmentPlanService
    );

  return rescheduleInstallmentPlanController.handle(req, res);
};

export const updateCreditCardControllerHandler = (
  req: Request,
  res: Response
) => {
  const creditCardRepository = CreditCardRepository.getInstance();

  const updateCreditCardService =
    UpdateCreditCardService.getInstance(creditCardRepository);

  const updateCreditCardController = UpdateCreditCardController.getInstance(
    updateCreditCardService
  );

  return updateCreditCardController.handle(req, res);
};

export const updateExpenseControllerHandler = (req: Request, res: Response) => {
  const expenseRepository = ExpenseRepository.getInstance();

  const updateExpenseService =
    UpdateExpenseService.getInstance(expenseRepository);

  const updateExpenseController =
    UpdateExpenseController.getInstance(updateExpenseService);

  return updateExpenseController.handle(req, res);
};

export const updateFinanceSettingsControllerHandler = (
  req: Request,
  res: Response
) => {
  const financeReportRepository = FinanceReportRepository.getInstance();

  const updateFinanceSettingsService = UpdateFinanceSettingsService.getInstance(
    financeReportRepository
  );

  const updateFinanceSettingsController =
    UpdateFinanceSettingsController.getInstance(updateFinanceSettingsService);

  return updateFinanceSettingsController.handle(req, res);
};

export const updateInstallmentPlanControllerHandler = (
  req: Request,
  res: Response
) => {
  const installmentPlanRepository = InstallmentPlanRepository.getInstance();

  const updateInstallmentPlanService = UpdateInstallmentPlanService.getInstance(
    installmentPlanRepository
  );

  const updateInstallmentPlanController =
    UpdateInstallmentPlanController.getInstance(updateInstallmentPlanService);

  return updateInstallmentPlanController.handle(req, res);
};

export const updatePaymentControllerHandler = (req: Request, res: Response) => {
  const expenseRepository = ExpenseRepository.getInstance();

  const updatePaymentService =
    UpdatePaymentService.getInstance(expenseRepository);

  const updatePaymentController =
    UpdatePaymentController.getInstance(updatePaymentService);

  return updatePaymentController.handle(req, res);
};

export const updateRecurringExpenseControllerHandler = (
  req: Request,
  res: Response
) => {
  const recurringExpenseRepository = RecurringExpenseRepository.getInstance();

  const updateRecurringExpenseService =
    UpdateRecurringExpenseService.getInstance(recurringExpenseRepository);

  const updateRecurringExpenseController =
    UpdateRecurringExpenseController.getInstance(updateRecurringExpenseService);

  return updateRecurringExpenseController.handle(req, res);
};

export const voidPaymentControllerHandler = (req: Request, res: Response) => {
  const expenseRepository = ExpenseRepository.getInstance();

  const voidPaymentService = VoidPaymentService.getInstance(expenseRepository);

  const voidPaymentController =
    VoidPaymentController.getInstance(voidPaymentService);

  return voidPaymentController.handle(req, res);
};

export const getCreditCardStatementsControllerHandler = (
  req: Request,
  res: Response
) => {
  const service = GetCreditCardStatementsService.getInstance(
    CreditCardRepository.getInstance(),
    RecurringExpenseRepository.getInstance()
  );

  return GetCreditCardStatementsController.getInstance(service).handle(
    req,
    res
  );
};

export const payCreditCardStatementControllerHandler = (
  req: Request,
  res: Response
) => {
  const service = PayCreditCardStatementService.getInstance(
    CreditCardRepository.getInstance(),
    RecurringExpenseRepository.getInstance()
  );

  return PayCreditCardStatementController.getInstance(service).handle(req, res);
};

const incomeEntryService = () =>
  IncomeEntryService.getInstance(FinanceIncomeRepository.getInstance());

const recurringIncomeService = () =>
  RecurringIncomeService.getInstance(FinanceIncomeRepository.getInstance());

const getCashFlowService = () =>
  GetCashFlowService.getInstance(
    FinanceIncomeRepository.getInstance(),
    RecurringExpenseRepository.getInstance()
  );

export const getAllIncomesControllerHandler = (req: Request, res: Response) =>
  GetAllIncomesController.getInstance(incomeEntryService()).handle(req, res);

export const getIncomeControllerHandler = (req: Request, res: Response) =>
  GetIncomeController.getInstance(incomeEntryService()).handle(req, res);

export const createIncomeControllerHandler = (req: Request, res: Response) =>
  CreateIncomeController.getInstance(incomeEntryService()).handle(req, res);

export const updateIncomeControllerHandler = (req: Request, res: Response) =>
  UpdateIncomeController.getInstance(incomeEntryService()).handle(req, res);

export const receiveIncomeControllerHandler = (req: Request, res: Response) =>
  ReceiveIncomeController.getInstance(incomeEntryService()).handle(req, res);

export const voidIncomeReceiptControllerHandler = (
  req: Request,
  res: Response
) =>
  VoidIncomeReceiptController.getInstance(incomeEntryService()).handle(
    req,
    res
  );

export const deleteIncomeControllerHandler = (req: Request, res: Response) =>
  DeleteIncomeController.getInstance(incomeEntryService()).handle(req, res);

export const getAllRecurringIncomesControllerHandler = (
  req: Request,
  res: Response
) =>
  GetAllRecurringIncomesController.getInstance(recurringIncomeService()).handle(
    req,
    res
  );

export const createRecurringIncomeControllerHandler = (
  req: Request,
  res: Response
) =>
  CreateRecurringIncomeController.getInstance(recurringIncomeService()).handle(
    req,
    res
  );

export const updateRecurringIncomeControllerHandler = (
  req: Request,
  res: Response
) =>
  UpdateRecurringIncomeController.getInstance(recurringIncomeService()).handle(
    req,
    res
  );

export const cancelRecurringIncomeControllerHandler = (
  req: Request,
  res: Response
) =>
  CancelRecurringIncomeController.getInstance(recurringIncomeService()).handle(
    req,
    res
  );

export const deleteRecurringIncomeControllerHandler = (
  req: Request,
  res: Response
) =>
  DeleteRecurringIncomeController.getInstance(recurringIncomeService()).handle(
    req,
    res
  );

export const getCashFlowControllerHandler = (req: Request, res: Response) =>
  GetCashFlowController.getInstance(getCashFlowService()).handle(req, res);

const budgetService = () =>
  CategoryBudgetService.getInstance(
    CategoryBudgetRepository.getInstance(),
    RecurringExpenseRepository.getInstance()
  );

export const getBudgetsControllerHandler = (req: Request, res: Response) =>
  GetBudgetsController.getInstance(budgetService()).handle(req, res);

export const upsertBudgetControllerHandler = (req: Request, res: Response) =>
  UpsertBudgetController.getInstance(budgetService()).handle(req, res);

export const deleteBudgetControllerHandler = (req: Request, res: Response) =>
  DeleteBudgetController.getInstance(budgetService()).handle(req, res);

export const copyBudgetsControllerHandler = (req: Request, res: Response) =>
  CopyBudgetsController.getInstance(budgetService()).handle(req, res);
