import assert from 'node:assert/strict';
import { before, describe, it } from 'node:test';

import { Errors, FinanceMessages } from '@/config';
import {
  addDays,
  addMonths,
  formatCalendarDay,
  formatCalendarMonth,
  parseCalendarDay,
  startOfMonth,
  utcToday
} from '@/domain/CalendarDay';
import {
  FinanceIncomeRepository,
  RecurringExpenseRepository
} from '@/infra/database';
import { PrismaClient } from '@/infra/database/PrismaClient';
import { GetCashFlowService } from '@/services/finance';
import { apiRequest, bearer, signInUser } from '@/test/ApiClient';
import { FIXTURE_PASSWORD, MISSING_UUID } from '@/test/Fixtures';
import { registerIntegrationHooks } from '@/test/IntegrationHooks';

const prismaClient = PrismaClient.getInstance();

describe('personal income, cash flow, category budgets and credit card statements', () => {
  let client: Awaited<ReturnType<typeof apiRequest>>;

  registerIntegrationHooks();

  before(async () => {
    client = await apiRequest();
  });

  describe('personal income, partial receipts, voiding and projected cash flow', () => {
    it('attributes partial receipts to their respective months, voids receipts with audit trail and permits deletion once all receipts are voided', async () => {
      const { user, accessToken } = await signInUser('income-flow@ex3.app');
      const today = utcToday();
      const todayStr = formatCalendarDay(today);
      const currentMonth = formatCalendarMonth(today);
      const prevMonth = formatCalendarMonth(addMonths(startOfMonth(today), -1));
      const prevReceiptDate = `${prevMonth}-15`;

      const created = await client
        .post('/v1/finances/incomes')
        .set(bearer(accessToken))
        .send({
          description: 'Consultoria',
          category: 'FREELANCE',
          amount: '1000',
          currency: 'BRL',
          expectedDate: todayStr
        });

      assert.equal(created.status, 201, JSON.stringify(created.body));
      assert.equal(created.body.message, FinanceMessages.INCOME_CREATED);
      const incomeId = created.body.id as string;

      const firstReceipt = await client
        .post(`/v1/finances/incomes/${incomeId}/receive`)
        .set(bearer(accessToken))
        .send({ amount: '400', receivedOn: prevReceiptDate, notes: 'Sinal' });

      assert.equal(firstReceipt.status, 200, JSON.stringify(firstReceipt.body));
      assert.equal(firstReceipt.body.income.receivedAmount, '400');
      assert.equal(firstReceipt.body.income.outstandingAmount, '600');
      assert.equal(firstReceipt.body.income.status, 'EXPECTED');
      assert.equal(firstReceipt.body.income.receipts.length, 1);

      const secondReceipt = await client
        .post(`/v1/finances/incomes/${incomeId}/receive`)
        .set(bearer(accessToken))
        .send({ amount: '600', receivedOn: todayStr, notes: 'Saldo' });

      assert.equal(
        secondReceipt.status,
        200,
        JSON.stringify(secondReceipt.body)
      );
      assert.equal(secondReceipt.body.income.receivedAmount, '1000');
      assert.equal(secondReceipt.body.income.outstandingAmount, '0');
      assert.equal(secondReceipt.body.income.status, 'RECEIVED');
      assert.equal(secondReceipt.body.income.receipts.length, 2);

      const receipt1Id = secondReceipt.body.income.receipts[0].id as string;
      const receipt2Id = secondReceipt.body.income.receipts[1].id as string;

      const currentCashFlow = await client
        .get('/v1/finances/cash-flow')
        .query({ currency: 'BRL', months: 3 })
        .set(bearer(accessToken));

      assert.equal(
        currentCashFlow.status,
        200,
        JSON.stringify(currentCashFlow.body)
      );
      assert.equal(currentCashFlow.body.months[0].month, currentMonth);
      assert.equal(currentCashFlow.body.months[0].receivedIncome, '600');

      const cashFlowService = GetCashFlowService.getInstance(
        FinanceIncomeRepository.getInstance(),
        RecurringExpenseRepository.getInstance()
      );
      const prevStartCashFlow = await cashFlowService.execute({
        userId: user.id,
        currency: 'BRL',
        months: 2,
        today: parseCalendarDay(prevReceiptDate) as Date
      });

      assert.equal(prevStartCashFlow.months[0].month, prevMonth);
      assert.equal(prevStartCashFlow.months[0].receivedIncome, '400');
      assert.equal(prevStartCashFlow.months[1].month, currentMonth);
      assert.equal(prevStartCashFlow.months[1].receivedIncome, '600');

      const voidedSecond = await client
        .delete(`/v1/finances/incomes/${incomeId}/receipts/${receipt2Id}`)
        .set(bearer(accessToken));

      assert.equal(voidedSecond.status, 200, JSON.stringify(voidedSecond.body));
      assert.equal(
        voidedSecond.body.message,
        FinanceMessages.INCOME_RECEIPT_VOIDED
      );
      assert.equal(voidedSecond.body.income.receivedAmount, '400');
      assert.equal(voidedSecond.body.income.outstandingAmount, '600');
      assert.equal(voidedSecond.body.income.status, 'EXPECTED');
      assert.equal(voidedSecond.body.income.receipts.length, 1);

      const voidEvent = await prismaClient.financeEvent.findFirst({
        where: {
          userId: user.id,
          recordType: 'INCOME_ENTRY',
          recordId: incomeId,
          type: 'RECEIPT_VOIDED'
        }
      });

      assert.ok(voidEvent !== null);

      const blockedDelete = await client
        .delete(`/v1/finances/incomes/${incomeId}`)
        .set(bearer(accessToken));

      assert.equal(blockedDelete.status, Errors.CONFLICT.status);
      assert.equal(
        blockedDelete.body.message,
        FinanceMessages.INCOME_HAS_RECEIPT
      );

      const voidedFirst = await client
        .delete(`/v1/finances/incomes/${incomeId}/receipts/${receipt1Id}`)
        .set(bearer(accessToken));

      assert.equal(voidedFirst.status, 200, JSON.stringify(voidedFirst.body));
      assert.equal(voidedFirst.body.income.receivedAmount, '0');
      assert.equal(voidedFirst.body.income.outstandingAmount, '1000');
      assert.equal(voidedFirst.body.income.receipts.length, 0);

      const deletedIncome = await client
        .delete(`/v1/finances/incomes/${incomeId}`)
        .set(bearer(accessToken));

      assert.equal(
        deletedIncome.status,
        200,
        JSON.stringify(deletedIncome.body)
      );
      assert.equal(deletedIncome.body.message, FinanceMessages.INCOME_DELETED);
    });

    it('carries overdue prior-month income and expenses into cumulative cash flow and manages recurring income lifecycle', async () => {
      const { accessToken } = await signInUser('cashflow-rec@ex3.app');
      const today = utcToday();
      const todayStr = formatCalendarDay(today);
      const prevMonth = formatCalendarMonth(addMonths(startOfMonth(today), -1));

      await client
        .post('/v1/finances/incomes')
        .set(bearer(accessToken))
        .send({
          description: 'Atrasado Cliente',
          category: 'FREELANCE',
          amount: '2500',
          currency: 'BRL',
          expectedDate: `${prevMonth}-10`
        });

      await client
        .post('/v1/finances/expenses')
        .set(bearer(accessToken))
        .send({
          description: 'Conta Atrasada',
          category: 'UTILITIES',
          amount: '900',
          currency: 'BRL',
          dueDate: `${prevMonth}-12`
        });

      await client.post('/v1/finances/incomes').set(bearer(accessToken)).send({
        description: 'Projeto Mes',
        category: 'BUSINESS',
        amount: '1000',
        currency: 'BRL',
        expectedDate: todayStr
      });

      await client.post('/v1/finances/expenses').set(bearer(accessToken)).send({
        description: 'Internet',
        category: 'UTILITIES',
        amount: '400',
        currency: 'BRL',
        dueDate: todayStr
      });

      const cashFlow = await client
        .get('/v1/finances/cash-flow')
        .query({ currency: 'BRL', months: 3 })
        .set(bearer(accessToken));

      assert.equal(cashFlow.status, 200, JSON.stringify(cashFlow.body));
      assert.equal(cashFlow.body.startsFromZero, true);
      assert.deepEqual(cashFlow.body.overdueCarryIn, {
        income: '2500',
        expenses: '900',
        net: '1600'
      });
      assert.equal(cashFlow.body.months[0].netPlanned, '600');
      assert.equal(cashFlow.body.months[0].cumulativeProjected, '2200');

      const recurring = await client
        .post('/v1/finances/recurring-incomes')
        .set(bearer(accessToken))
        .send({
          description: 'Aluguel Recebido',
          category: 'RENTAL',
          amount: '3000',
          currency: 'BRL',
          frequency: 'MONTHLY',
          startDate: todayStr
        });

      assert.equal(recurring.status, 201, JSON.stringify(recurring.body));
      const seriesId = recurring.body.id as string;

      const listedSeries = await client
        .get('/v1/finances/recurring-incomes')
        .set(bearer(accessToken));

      assert.equal(listedSeries.status, 200);
      assert.equal(listedSeries.body.items.length, 1);
      assert.equal(listedSeries.body.items[0].status, 'ACTIVE');

      const updatedSeries = await client
        .patch(`/v1/finances/recurring-incomes/${seriesId}`)
        .set(bearer(accessToken))
        .send({ amount: '3500' });

      assert.equal(
        updatedSeries.status,
        200,
        JSON.stringify(updatedSeries.body)
      );
      assert.equal(
        updatedSeries.body.message,
        FinanceMessages.RECURRING_INCOME_UPDATED
      );

      const occurrences = await client
        .get('/v1/finances/incomes')
        .query({ kind: 'RECURRING' })
        .set(bearer(accessToken));

      assert.equal(occurrences.status, 200);
      assert.ok(occurrences.body.items.length >= 1);
      const firstOccurrenceId = occurrences.body.items[0].id as string;

      const cancelledOcc = await client
        .patch(`/v1/finances/incomes/${firstOccurrenceId}`)
        .set(bearer(accessToken))
        .send({ cancelled: true });

      assert.equal(cancelledOcc.status, 200, JSON.stringify(cancelledOcc.body));

      const fetchedOcc = await client
        .get(`/v1/finances/incomes/${firstOccurrenceId}`)
        .set(bearer(accessToken));

      assert.equal(fetchedOcc.status, 200);
      assert.equal(fetchedOcc.body.status, 'CANCELLED');
      assert.ok(fetchedOcc.body.cancelledAt !== null);

      const cancelledSeries = await client
        .post(`/v1/finances/recurring-incomes/${seriesId}/cancel`)
        .set(bearer(accessToken))
        .send({});

      assert.equal(
        cancelledSeries.status,
        200,
        JSON.stringify(cancelledSeries.body)
      );
      assert.equal(
        cancelledSeries.body.message,
        FinanceMessages.RECURRING_INCOME_CANCELLED
      );

      const removableSeries = await client
        .post('/v1/finances/recurring-incomes')
        .set(bearer(accessToken))
        .send({
          description: 'Bolsa Temporaria',
          category: 'OTHER',
          amount: '500',
          currency: 'BRL',
          frequency: 'MONTHLY',
          startDate: todayStr
        });

      assert.equal(removableSeries.status, 201);

      const deletedSeries = await client
        .delete(`/v1/finances/recurring-incomes/${removableSeries.body.id}`)
        .set(bearer(accessToken));

      assert.equal(deletedSeries.status, 200);
      assert.equal(
        deletedSeries.body.message,
        FinanceMessages.RECURRING_INCOME_DELETED
      );
    });

    it('keeps investment withdrawals and refunds out of the earned income behind the savings rate', async () => {
      const { accessToken } = await signInUser('savings-rate@ex3.app');
      const expectedDate = formatCalendarDay(utcToday());
      const incomes = [
        { description: 'Salario', category: 'SALARY', amount: '10000' },
        {
          description: 'Resgate',
          category: 'INVESTMENT_WITHDRAWAL',
          amount: '5000'
        },
        { description: 'Estorno', category: 'REFUND', amount: '500' }
      ];

      for (const income of incomes) {
        const created = await client
          .post('/v1/finances/incomes')
          .set(bearer(accessToken))
          .send({ ...income, currency: 'BRL', expectedDate });

        assert.equal(created.status, 201, JSON.stringify(created.body));
      }

      const expense = await client
        .post('/v1/finances/expenses')
        .set(bearer(accessToken))
        .send({
          description: 'Reforma',
          category: 'HOUSING',
          amount: '12000',
          currency: 'BRL',
          dueDate: expectedDate
        });

      assert.equal(expense.status, 201, JSON.stringify(expense.body));

      const cashFlow = await client
        .get('/v1/finances/cash-flow')
        .query({ currency: 'BRL', months: 1 })
        .set(bearer(accessToken));

      assert.equal(cashFlow.status, 200, JSON.stringify(cashFlow.body));
      assert.equal(cashFlow.body.months[0].plannedIncome, '15500');
      assert.equal(cashFlow.body.months[0].netPlanned, '3500');
      assert.equal(cashFlow.body.months[0].savingsRate, '-0.15');
      assert.equal(cashFlow.body.totals.savingsRate, '-0.15');
    });

    it('enforces validation, domain and conflict refusals, missing receipts and cross-user isolation on incomes', async () => {
      const owner = await signInUser('inc-owner@ex3.app');
      const intruder = await signInUser('inc-intruder@ex3.app');
      const today = utcToday();
      const todayStr = formatCalendarDay(today);

      const zeroAmount = await client
        .post('/v1/finances/incomes')
        .set(bearer(owner.accessToken))
        .send({
          description: 'Zero',
          category: 'SALARY',
          amount: '0',
          currency: 'BRL',
          expectedDate: todayStr
        });

      assert.equal(zeroAmount.status, Errors.VALIDATION.status);

      const impreciseAmount = await client
        .post('/v1/finances/incomes')
        .set(bearer(owner.accessToken))
        .send({
          description: 'Imprecise',
          category: 'SALARY',
          amount: '10.123',
          currency: 'BRL',
          expectedDate: todayStr
        });

      assert.equal(impreciseAmount.status, Errors.VALIDATION.status);

      const badDate = await client
        .post('/v1/finances/incomes')
        .set(bearer(owner.accessToken))
        .send({
          description: 'Bad Date',
          category: 'SALARY',
          amount: '100',
          currency: 'BRL',
          expectedDate: '2026-02-30'
        });

      assert.equal(badDate.status, Errors.VALIDATION.status);

      const badCurrency = await client
        .post('/v1/finances/incomes')
        .set(bearer(owner.accessToken))
        .send({
          description: 'Bad Currency',
          category: 'SALARY',
          amount: '100',
          currency: '123',
          expectedDate: todayStr
        });

      assert.equal(badCurrency.status, Errors.VALIDATION.status);

      const created = await client
        .post('/v1/finances/incomes')
        .set(bearer(owner.accessToken))
        .send({
          description: 'Servico',
          category: 'FREELANCE',
          amount: '1000',
          currency: 'BRL',
          expectedDate: todayStr
        });

      assert.equal(created.status, 201);
      const incomeId = created.body.id as string;

      const futureReceipt = await client
        .post(`/v1/finances/incomes/${incomeId}/receive`)
        .set(bearer(owner.accessToken))
        .send({
          amount: '100',
          receivedOn: formatCalendarDay(addDays(today, 5))
        });

      assert.equal(futureReceipt.status, Errors.VALIDATION.status);

      const partial = await client
        .post(`/v1/finances/incomes/${incomeId}/receive`)
        .set(bearer(owner.accessToken))
        .send({ amount: '400', receivedOn: todayStr });

      assert.equal(partial.status, 200);
      const receiptId = partial.body.income.receipts[0].id as string;

      const overReceive = await client
        .post(`/v1/finances/incomes/${incomeId}/receive`)
        .set(bearer(owner.accessToken))
        .send({ amount: '600.01', receivedOn: todayStr });

      assert.equal(overReceive.status, Errors.DOMAIN.status);
      assert.equal(
        overReceive.body.message,
        FinanceMessages.INCOME_RECEIPT_EXCEEDS_AMOUNT
      );

      const lowerBelowReceived = await client
        .patch(`/v1/finances/incomes/${incomeId}`)
        .set(bearer(owner.accessToken))
        .send({ amount: '300' });

      assert.equal(lowerBelowReceived.status, Errors.DOMAIN.status);
      assert.equal(
        lowerBelowReceived.body.message,
        FinanceMessages.INCOME_AMOUNT_BELOW_RECEIVED
      );

      const deleteWithReceipt = await client
        .delete(`/v1/finances/incomes/${incomeId}`)
        .set(bearer(owner.accessToken));

      assert.equal(deleteWithReceipt.status, Errors.CONFLICT.status);
      assert.equal(
        deleteWithReceipt.body.message,
        FinanceMessages.INCOME_HAS_RECEIPT
      );

      const recurring = await client
        .post('/v1/finances/recurring-incomes')
        .set(bearer(owner.accessToken))
        .send({
          description: 'Salario Mensal',
          category: 'SALARY',
          amount: '5000',
          currency: 'BRL',
          frequency: 'MONTHLY',
          startDate: todayStr
        });

      assert.equal(recurring.status, 201);
      const seriesId = recurring.body.id as string;

      const recurringList = await client
        .get('/v1/finances/incomes')
        .query({ kind: 'RECURRING' })
        .set(bearer(owner.accessToken));
      const occurrenceId = recurringList.body.items[0].id as string;

      const deleteOccurrence = await client
        .delete(`/v1/finances/incomes/${occurrenceId}`)
        .set(bearer(owner.accessToken));

      assert.equal(deleteOccurrence.status, Errors.DOMAIN.status);
      assert.equal(
        deleteOccurrence.body.message,
        FinanceMessages.INCOME_MANAGED_BY_ORIGIN
      );

      const receiveOccurrence = await client
        .post(`/v1/finances/incomes/${occurrenceId}/receive`)
        .set(bearer(owner.accessToken))
        .send({ receivedOn: todayStr });

      assert.equal(receiveOccurrence.status, 200);

      const doubleReceiveOccurrence = await client
        .post(`/v1/finances/incomes/${occurrenceId}/receive`)
        .set(bearer(owner.accessToken))
        .send({ receivedOn: todayStr });

      assert.equal(doubleReceiveOccurrence.status, Errors.CONFLICT.status);
      assert.equal(
        doubleReceiveOccurrence.body.message,
        FinanceMessages.INCOME_ALREADY_RECEIVED
      );

      const deleteSeriesWithReceipts = await client
        .delete(`/v1/finances/recurring-incomes/${seriesId}`)
        .set(bearer(owner.accessToken));

      assert.equal(deleteSeriesWithReceipts.status, Errors.CONFLICT.status);
      assert.equal(
        deleteSeriesWithReceipts.body.message,
        FinanceMessages.RECURRING_INCOME_HAS_RECEIPTS
      );

      const missingReceiptVoid = await client
        .delete(`/v1/finances/incomes/${incomeId}/receipts/${MISSING_UUID}`)
        .set(bearer(owner.accessToken));

      assert.equal(missingReceiptVoid.status, Errors.NOT_FOUND.status);
      assert.equal(
        missingReceiptVoid.body.message,
        FinanceMessages.INCOME_RECEIPT_NOT_FOUND
      );

      const crossGet = await client
        .get(`/v1/finances/incomes/${incomeId}`)
        .set(bearer(intruder.accessToken));

      assert.equal(crossGet.status, Errors.NOT_FOUND.status);

      const crossPatch = await client
        .patch(`/v1/finances/incomes/${incomeId}`)
        .set(bearer(intruder.accessToken))
        .send({ description: 'Invadido' });

      assert.equal(crossPatch.status, Errors.NOT_FOUND.status);

      const crossReceive = await client
        .post(`/v1/finances/incomes/${incomeId}/receive`)
        .set(bearer(intruder.accessToken))
        .send({ amount: '100', receivedOn: todayStr });

      assert.equal(crossReceive.status, Errors.NOT_FOUND.status);

      const crossVoid = await client
        .delete(`/v1/finances/incomes/${incomeId}/receipts/${receiptId}`)
        .set(bearer(intruder.accessToken));

      assert.equal(crossVoid.status, Errors.NOT_FOUND.status);

      const crossDelete = await client
        .delete(`/v1/finances/incomes/${incomeId}`)
        .set(bearer(intruder.accessToken));

      assert.equal(crossDelete.status, Errors.NOT_FOUND.status);

      const crossSeriesPatch = await client
        .patch(`/v1/finances/recurring-incomes/${seriesId}`)
        .set(bearer(intruder.accessToken))
        .send({ amount: '10' });

      assert.equal(crossSeriesPatch.status, Errors.NOT_FOUND.status);

      const crossSeriesCancel = await client
        .post(`/v1/finances/recurring-incomes/${seriesId}/cancel`)
        .set(bearer(intruder.accessToken))
        .send({});

      assert.equal(crossSeriesCancel.status, Errors.NOT_FOUND.status);

      const crossSeriesDelete = await client
        .delete(`/v1/finances/recurring-incomes/${seriesId}`)
        .set(bearer(intruder.accessToken));

      assert.equal(crossSeriesDelete.status, Errors.NOT_FOUND.status);

      const firstVoid = await client
        .delete(`/v1/finances/incomes/${incomeId}/receipts/${receiptId}`)
        .set(bearer(owner.accessToken));

      assert.equal(firstVoid.status, 200);

      const doubleVoid = await client
        .delete(`/v1/finances/incomes/${incomeId}/receipts/${receiptId}`)
        .set(bearer(owner.accessToken));

      assert.equal(doubleVoid.status, Errors.NOT_FOUND.status);
      assert.equal(
        doubleVoid.body.message,
        FinanceMessages.INCOME_RECEIPT_NOT_FOUND
      );
    });
  });

  describe('category budgets, chained rollover and notifications', () => {
    it('flags exact 100% spend as REACHED in budgets and notifications and attributes card purchases by entryDate month', async () => {
      const { accessToken } = await signInUser('budgets-attr@ex3.app');
      const today = utcToday();
      const todayStr = formatCalendarDay(today);
      const currentMonth = formatCalendarMonth(today);
      const prevMonth = formatCalendarMonth(addMonths(startOfMonth(today), -1));

      await client.put('/v1/finances/budgets').set(bearer(accessToken)).send({
        category: 'FOOD',
        currency: 'BRL',
        month: currentMonth,
        amount: '500',
        rollover: false
      });

      await client.post('/v1/finances/expenses').set(bearer(accessToken)).send({
        description: 'Mercado Mes',
        category: 'FOOD',
        amount: '500',
        currency: 'BRL',
        dueDate: todayStr
      });

      const currentBudgets = await client
        .get('/v1/finances/budgets')
        .query({ month: currentMonth, currency: 'BRL' })
        .set(bearer(accessToken));

      assert.equal(
        currentBudgets.status,
        200,
        JSON.stringify(currentBudgets.body)
      );
      const foodBudget = currentBudgets.body.budgets.find(
        (item: { category: string }) => item.category === 'FOOD'
      );
      assert.equal(foodBudget.status, 'REACHED');
      assert.equal(foodBudget.usagePercent, '1');
      assert.equal(foodBudget.remaining, '0');
      assert.equal(currentBudgets.body.alerts.length, 1);
      assert.equal(currentBudgets.body.alerts[0].kind, 'BUDGET_REACHED');

      const notifications = await client
        .get('/v1/finances/notifications')
        .set(bearer(accessToken));

      assert.equal(notifications.status, 200);
      assert.equal(notifications.body.budgetAlerts.length, 1);
      assert.equal(notifications.body.budgetAlerts[0].kind, 'BUDGET_REACHED');

      const card = await client
        .post('/v1/finances/credit-cards')
        .set(bearer(accessToken))
        .send({
          name: 'Cartao Budget',
          lastFourDigits: '1234',
          brand: 'VISA',
          closingDay: 10,
          dueDay: 20,
          creditLimit: '5000',
          currency: 'BRL'
        });

      assert.equal(card.status, 201, JSON.stringify(card.body));

      const purchaseDate = `${prevMonth}-15`;
      const cardPurchase = await client
        .post('/v1/finances/expenses')
        .set(bearer(accessToken))
        .send({
          description: 'Compra Pos Fechamento',
          category: 'SHOPPING',
          amount: '400',
          currency: 'BRL',
          entryDate: purchaseDate,
          dueDate: purchaseDate,
          creditCardId: card.body.id
        });

      assert.equal(cardPurchase.status, 201, JSON.stringify(cardPurchase.body));

      const fetchedExpense = await client
        .get(`/v1/finances/expenses/${cardPurchase.body.id}`)
        .set(bearer(accessToken));

      assert.equal(fetchedExpense.status, 200);
      assert.equal(fetchedExpense.body.entryDate, purchaseDate);
      assert.equal(fetchedExpense.body.dueDate, `${currentMonth}-20`);

      for (const month of [prevMonth, currentMonth]) {
        const res = await client
          .put('/v1/finances/budgets')
          .set(bearer(accessToken))
          .send({
            category: 'SHOPPING',
            currency: 'BRL',
            month,
            amount: '1000',
            rollover: false
          });

        assert.equal(res.status, 200, JSON.stringify(res.body));
      }

      const prevMonthBudgets = await client
        .get('/v1/finances/budgets')
        .query({ month: prevMonth, currency: 'BRL' })
        .set(bearer(accessToken));
      const shoppingPrev = prevMonthBudgets.body.budgets.find(
        (item: { category: string }) => item.category === 'SHOPPING'
      );

      assert.equal(shoppingPrev.spent, '400');

      const currentMonthBudgets = await client
        .get('/v1/finances/budgets')
        .query({ month: currentMonth, currency: 'BRL' })
        .set(bearer(accessToken));
      const shoppingCurrent = currentMonthBudgets.body.budgets.find(
        (item: { category: string }) => item.category === 'SHOPPING'
      );

      assert.equal(shoppingCurrent.spent, '0');
    });

    it('chains 3-month rollover, respects rolloverNegative and preserves rolloverNegative on copy', async () => {
      const { accessToken } = await signInUser('budgets-roll@ex3.app');
      const today = utcToday();
      const monthStart = startOfMonth(today);
      const monthMinus2 = formatCalendarMonth(addMonths(monthStart, -2));
      const prevMonth = formatCalendarMonth(addMonths(monthStart, -1));
      const currentMonth = formatCalendarMonth(monthStart);
      const nextMonth = formatCalendarMonth(addMonths(monthStart, 1));

      await client.put('/v1/finances/budgets').set(bearer(accessToken)).send({
        category: 'TRANSPORTATION',
        currency: 'BRL',
        month: monthMinus2,
        amount: '1000',
        rollover: false
      });
      await client.put('/v1/finances/budgets').set(bearer(accessToken)).send({
        category: 'TRANSPORTATION',
        currency: 'BRL',
        month: prevMonth,
        amount: '1000',
        rollover: true
      });
      await client.put('/v1/finances/budgets').set(bearer(accessToken)).send({
        category: 'TRANSPORTATION',
        currency: 'BRL',
        month: currentMonth,
        amount: '1000',
        rollover: true
      });

      for (const [date, amount] of [
        [`${monthMinus2}-10`, '400'],
        [`${prevMonth}-10`, '800'],
        [`${currentMonth}-02`, '300']
      ] as const) {
        const res = await client
          .post('/v1/finances/expenses')
          .set(bearer(accessToken))
          .send({
            description: `Transporte ${date}`,
            category: 'TRANSPORTATION',
            amount,
            currency: 'BRL',
            dueDate: date
          });

        assert.equal(res.status, 201, JSON.stringify(res.body));
      }

      await client.put('/v1/finances/budgets').set(bearer(accessToken)).send({
        category: 'LEISURE',
        currency: 'BRL',
        month: prevMonth,
        amount: '500',
        rollover: false
      });
      await client
        .post('/v1/finances/expenses')
        .set(bearer(accessToken))
        .send({
          description: 'Show',
          category: 'LEISURE',
          amount: '700',
          currency: 'BRL',
          dueDate: `${prevMonth}-12`
        });

      await client.put('/v1/finances/budgets').set(bearer(accessToken)).send({
        category: 'LEISURE',
        currency: 'BRL',
        month: currentMonth,
        amount: '500',
        rollover: true,
        rolloverNegative: false
      });

      const suppressed = await client
        .get('/v1/finances/budgets')
        .query({ month: currentMonth, currency: 'BRL' })
        .set(bearer(accessToken));

      assert.equal(suppressed.status, 200, JSON.stringify(suppressed.body));
      const transport = suppressed.body.budgets.find(
        (item: { category: string }) => item.category === 'TRANSPORTATION'
      );
      const leisureNoNeg = suppressed.body.budgets.find(
        (item: { category: string }) => item.category === 'LEISURE'
      );

      assert.equal(transport.rolloverAmount, '800');
      assert.equal(transport.effectiveLimit, '1800');
      assert.equal(transport.spent, '300');
      assert.equal(transport.remaining, '1500');
      assert.equal(leisureNoNeg.rolloverAmount, '0');
      assert.equal(leisureNoNeg.effectiveLimit, '500');

      const carriedNegRes = await client
        .put('/v1/finances/budgets')
        .set(bearer(accessToken))
        .send({
          category: 'LEISURE',
          currency: 'BRL',
          month: currentMonth,
          amount: '500',
          rollover: true,
          rolloverNegative: true
        });

      assert.equal(carriedNegRes.status, 200);

      const withNeg = await client
        .get('/v1/finances/budgets')
        .query({ month: currentMonth, currency: 'BRL' })
        .set(bearer(accessToken));
      const leisureWithNeg = withNeg.body.budgets.find(
        (item: { category: string }) => item.category === 'LEISURE'
      );

      assert.equal(leisureWithNeg.rolloverAmount, '-200');
      assert.equal(leisureWithNeg.effectiveLimit, '300');

      const healthBudget = await client
        .put('/v1/finances/budgets')
        .set(bearer(accessToken))
        .send({
          category: 'HEALTH',
          currency: 'BRL',
          month: currentMonth,
          amount: '600',
          rollover: true,
          rolloverNegative: false
        });

      assert.equal(healthBudget.status, 200);

      const copied = await client
        .post('/v1/finances/budgets/copy')
        .set(bearer(accessToken))
        .send({
          fromMonth: currentMonth,
          toMonth: nextMonth,
          currency: 'BRL'
        });

      assert.equal(copied.status, 200, JSON.stringify(copied.body));
      assert.equal(copied.body.copiedCount, 3);

      const nextMonthBudgets = await client
        .get('/v1/finances/budgets')
        .query({ month: nextMonth, currency: 'BRL' })
        .set(bearer(accessToken));
      const copiedHealth = nextMonthBudgets.body.budgets.find(
        (item: { category: string }) => item.category === 'HEALTH'
      );
      const copiedLeisure = nextMonthBudgets.body.budgets.find(
        (item: { category: string }) => item.category === 'LEISURE'
      );

      assert.equal(copiedHealth.rollover, true);
      assert.equal(copiedHealth.rolloverNegative, false);
      assert.equal(copiedLeisure.rollover, true);
      assert.equal(copiedLeisure.rolloverNegative, true);

      const deleted = await client
        .delete(`/v1/finances/budgets/${healthBudget.body.budget.id}`)
        .set(bearer(accessToken));

      assert.equal(deleted.status, 200);
      assert.equal(deleted.body.message, FinanceMessages.BUDGET_DELETED);
    });

    it('rejects invalid budget inputs and prevents deleting another user budget', async () => {
      const owner = await signInUser('budget-owner@ex3.app');
      const intruder = await signInUser('budget-intruder@ex3.app');
      const currentMonth = formatCalendarMonth(utcToday());

      const badMonth = await client
        .put('/v1/finances/budgets')
        .set(bearer(owner.accessToken))
        .send({
          category: 'FOOD',
          currency: 'BRL',
          month: '2026-13',
          amount: '500'
        });

      assert.equal(badMonth.status, Errors.VALIDATION.status);

      const zeroAmount = await client
        .put('/v1/finances/budgets')
        .set(bearer(owner.accessToken))
        .send({
          category: 'FOOD',
          currency: 'BRL',
          month: currentMonth,
          amount: '0'
        });

      assert.equal(zeroAmount.status, Errors.VALIDATION.status);

      const badCategory = await client
        .put('/v1/finances/budgets')
        .set(bearer(owner.accessToken))
        .send({
          category: 'UNKNOWN_CAT',
          currency: 'BRL',
          month: currentMonth,
          amount: '500'
        });

      assert.equal(badCategory.status, Errors.VALIDATION.status);

      const sameMonthCopy = await client
        .post('/v1/finances/budgets/copy')
        .set(bearer(owner.accessToken))
        .send({ fromMonth: currentMonth, toMonth: currentMonth });

      assert.equal(sameMonthCopy.status, Errors.VALIDATION.status);

      const created = await client
        .put('/v1/finances/budgets')
        .set(bearer(owner.accessToken))
        .send({
          category: 'FOOD',
          currency: 'BRL',
          month: currentMonth,
          amount: '500'
        });

      assert.equal(created.status, 200);

      const crossDelete = await client
        .delete(`/v1/finances/budgets/${created.body.budget.id}`)
        .set(bearer(intruder.accessToken));

      assert.equal(crossDelete.status, Errors.NOT_FOUND.status);
    });
  });

  describe('credit card statements and batch payment', () => {
    it('computes limit usage metrics and settles open statement bills with ExpensePayment and PAYMENT_RECORDED events', async () => {
      const { user, accessToken } = await signInUser('card-stmt@ex3.app');
      const today = utcToday();
      const todayStr = formatCalendarDay(today);
      const currentMonth = formatCalendarMonth(today);

      const cardRes = await client
        .post('/v1/finances/credit-cards')
        .set(bearer(accessToken))
        .send({
          name: 'Nubank Ultravioleta',
          lastFourDigits: '9012',
          brand: 'MASTERCARD',
          closingDay: 5,
          dueDay: 15,
          creditLimit: '5000',
          currency: 'BRL'
        });

      assert.equal(cardRes.status, 201, JSON.stringify(cardRes.body));
      const cardId = cardRes.body.id as string;

      const chargeDay = `${currentMonth}-02`;
      const bill1 = await client
        .post('/v1/finances/expenses')
        .set(bearer(accessToken))
        .send({
          description: 'Farmacia',
          category: 'HEALTH',
          amount: '750',
          currency: 'BRL',
          dueDate: chargeDay,
          creditCardId: cardId
        });
      const bill2 = await client
        .post('/v1/finances/expenses')
        .set(bearer(accessToken))
        .send({
          description: 'Livros',
          category: 'EDUCATION',
          amount: '500',
          currency: 'BRL',
          dueDate: chargeDay,
          creditCardId: cardId
        });

      assert.equal(bill1.status, 201, JSON.stringify(bill1.body));
      assert.equal(bill2.status, 201, JSON.stringify(bill2.body));
      const billIds = [bill1.body.id as string, bill2.body.id as string];

      const cards = await client
        .get('/v1/finances/credit-cards')
        .set(bearer(accessToken));

      assert.equal(cards.status, 200);
      assert.equal(cards.body[0].committedLimit, '1250');
      assert.equal(cards.body[0].availableLimit, '3750');
      assert.equal(cards.body[0].limitUsageRatio, '0.25');

      const statements = await client
        .get(`/v1/finances/credit-cards/${cardId}/statements`)
        .query({ month: currentMonth })
        .set(bearer(accessToken));

      assert.equal(statements.status, 200, JSON.stringify(statements.body));
      assert.equal(statements.body.card.committedLimit, '1250');
      assert.equal(statements.body.card.availableLimit, '3750');
      assert.equal(statements.body.card.limitUsageRatio, '0.25');
      assert.equal(statements.body.items.length, 2);

      const paid = await client
        .post(
          `/v1/finances/credit-cards/${cardId}/statements/${currentMonth}/pay`
        )
        .set(bearer(accessToken))
        .send({ paidOn: todayStr, method: 'PIX', notes: 'Fatura quitada' });

      assert.equal(paid.status, 200, JSON.stringify(paid.body));
      assert.equal(paid.body.message, FinanceMessages.STATEMENT_PAID);
      assert.equal(paid.body.month, currentMonth);
      assert.equal(paid.body.paidCount, 2);
      assert.equal(paid.body.currency, 'BRL');
      assert.equal(paid.body.totalPaid, '1250');
      assert.deepEqual(paid.body.totalsByCurrency, [
        { currency: 'BRL', totalPaid: '1250', paidCount: 2 }
      ]);

      const payments = await prismaClient.expensePayment.findMany({
        where: { expenseId: { in: billIds }, voidedAt: null }
      });

      assert.equal(payments.length, 2);
      assert.ok(payments.every((payment) => payment.method === 'PIX'));

      const paymentEvents = await prismaClient.financeEvent.findMany({
        where: {
          userId: user.id,
          recordType: 'EXPENSE',
          recordId: { in: billIds },
          type: 'PAYMENT_RECORDED'
        }
      });

      assert.equal(paymentEvents.length, 2);

      const cardsAfter = await client
        .get('/v1/finances/credit-cards')
        .set(bearer(accessToken));

      assert.equal(cardsAfter.status, 200);
      assert.equal(cardsAfter.body[0].committedLimit, '0');
      assert.equal(cardsAfter.body[0].availableLimit, '5000');
      assert.equal(cardsAfter.body[0].limitUsageRatio, '0');

      const statementsAfter = await client
        .get(`/v1/finances/credit-cards/${cardId}/statements`)
        .query({ month: currentMonth })
        .set(bearer(accessToken));

      assert.equal(statementsAfter.status, 200);
      assert.equal(statementsAfter.body.statements[0].status, 'PAID');
      assert.equal(statementsAfter.body.statements[0].outstandingAmount, '0');
    });

    it('rejects invalid statement month, future paidOn, empty statements and cross-user statement access', async () => {
      const owner = await signInUser('card-owner@ex3.app');
      const intruder = await signInUser('card-intruder@ex3.app');
      const today = utcToday();
      const todayStr = formatCalendarDay(today);
      const currentMonth = formatCalendarMonth(today);

      const cardRes = await client
        .post('/v1/finances/credit-cards')
        .set(bearer(owner.accessToken))
        .send({
          name: 'Itau Black',
          lastFourDigits: '3456',
          brand: 'VISA',
          closingDay: 5,
          dueDay: 15,
          creditLimit: '8000',
          currency: 'BRL'
        });

      assert.equal(cardRes.status, 201);
      const cardId = cardRes.body.id as string;

      const badGetMonth = await client
        .get(`/v1/finances/credit-cards/${cardId}/statements`)
        .query({ month: '2026-99' })
        .set(bearer(owner.accessToken));

      assert.equal(badGetMonth.status, Errors.VALIDATION.status);

      const badPayMonth = await client
        .post(`/v1/finances/credit-cards/${cardId}/statements/2026-99/pay`)
        .set(bearer(owner.accessToken))
        .send({ paidOn: todayStr });

      assert.equal(badPayMonth.status, Errors.VALIDATION.status);

      const futurePaidOn = await client
        .post(
          `/v1/finances/credit-cards/${cardId}/statements/${currentMonth}/pay`
        )
        .set(bearer(owner.accessToken))
        .send({ paidOn: formatCalendarDay(addDays(today, 5)) });

      assert.equal(futurePaidOn.status, Errors.VALIDATION.status);

      const emptyStatementPay = await client
        .post(
          `/v1/finances/credit-cards/${cardId}/statements/${currentMonth}/pay`
        )
        .set(bearer(owner.accessToken))
        .send({ paidOn: todayStr });

      assert.equal(emptyStatementPay.status, Errors.CONFLICT.status);
      assert.equal(
        emptyStatementPay.body.message,
        FinanceMessages.STATEMENT_NOTHING_TO_PAY
      );

      const crossRead = await client
        .get(`/v1/finances/credit-cards/${cardId}/statements`)
        .query({ month: currentMonth })
        .set(bearer(intruder.accessToken));

      assert.equal(crossRead.status, Errors.NOT_FOUND.status);

      const crossPay = await client
        .post(
          `/v1/finances/credit-cards/${cardId}/statements/${currentMonth}/pay`
        )
        .set(bearer(intruder.accessToken))
        .send({ paidOn: todayStr });

      assert.equal(crossPay.status, Errors.NOT_FOUND.status);
    });
  });

  describe('account deletion', () => {
    it("removes the user's income and budget records and leaves other users' records", async () => {
      const owner = await signInUser('income-owner@ex3.app');
      const other = await signInUser('income-other@ex3.app');
      const todayStr = formatCalendarDay(utcToday());
      const income = {
        description: 'Consultoria',
        category: 'FREELANCE',
        amount: '1000',
        currency: 'BRL',
        expectedDate: todayStr
      };

      for (const { accessToken } of [owner, other]) {
        const created = await client
          .post('/v1/finances/incomes')
          .set(bearer(accessToken))
          .send(income);

        assert.equal(created.status, 201, JSON.stringify(created.body));

        const received = await client
          .post(`/v1/finances/incomes/${created.body.id}/receive`)
          .set(bearer(accessToken))
          .send({ amount: '400', receivedOn: todayStr });

        assert.equal(received.status, 200, JSON.stringify(received.body));
      }

      const series = await client
        .post('/v1/finances/recurring-incomes')
        .set(bearer(owner.accessToken))
        .send({
          description: 'Aluguel Recebido',
          category: 'RENTAL',
          amount: '3000',
          currency: 'BRL',
          frequency: 'MONTHLY',
          startDate: todayStr
        });
      const budget = await client
        .put('/v1/finances/budgets')
        .set(bearer(owner.accessToken))
        .send({
          category: 'FOOD',
          currency: 'BRL',
          month: formatCalendarMonth(utcToday()),
          amount: '500',
          rollover: false
        });

      assert.equal(series.status, 201, JSON.stringify(series.body));
      assert.equal(budget.status, 200, JSON.stringify(budget.body));

      const countsOf = (userId: string) => {
        const where = { where: { userId } };

        return Promise.all([
          prismaClient.incomeEntry.count(where),
          prismaClient.incomeReceipt.count(where),
          prismaClient.recurringIncome.count(where),
          prismaClient.categoryBudget.count(where),
          prismaClient.financeEvent.count(where)
        ]);
      };
      const ownerBefore = await countsOf(owner.user.id);
      const otherBefore = await countsOf(other.user.id);

      assert.ok(
        ownerBefore.every((count) => count > 0),
        JSON.stringify(ownerBefore)
      );

      const res = await client
        .delete('/v1/user')
        .set(bearer(owner.accessToken))
        .send({ password: FIXTURE_PASSWORD });

      assert.equal(res.status, 200, JSON.stringify(res.body));
      assert.deepEqual(await countsOf(owner.user.id), [0, 0, 0, 0, 0]);
      assert.deepEqual(await countsOf(other.user.id), otherBefore);
    });
  });
});
