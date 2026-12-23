-- Moves referential integrity from Prisma's emulation (relationMode "prisma",
-- a leftover of the MySQL era) into the database: every relation becomes a
-- foreign key, including each record's owner in "users". Deleting a referenced
-- row is refused, as the emulation did for required relations; the application
-- already deletes children before their parents.
--
-- The check below refuses to start while any reference is dangling and lists
-- every affected relation with its count. Nothing is changed or deleted to make
-- it pass: dangling rows must be reviewed and fixed by hand first.
DO $$
DECLARE
  relation RECORD;
  dangling BIGINT;
  report TEXT := '';
BEGIN
  FOR relation IN SELECT * FROM (VALUES
    ('portfolios', 'userId', 'users'),
    ('allocation_targets', 'portfolioId', 'portfolios'),
    ('asset_allocation_targets', 'portfolioId', 'portfolios'),
    ('asset_allocation_targets', 'instrumentId', 'instruments'),
    ('portfolio_goals', 'portfolioId', 'portfolios'),
    ('fixed_income_specs', 'instrumentId', 'instruments'),
    ('instrument_aliases', 'instrumentId', 'instruments'),
    ('instrument_aliases', 'userId', 'users'),
    ('instruments', 'ownerId', 'users'),
    ('market_quotes', 'instrumentId', 'instruments'),
    ('positions', 'instrumentId', 'instruments'),
    ('positions', 'portfolioId', 'portfolios'),
    ('transactions', 'portfolioId', 'portfolios'),
    ('transactions', 'instrumentId', 'instruments'),
    ('transactions', 'importId', 'transaction_imports'),
    ('transaction_imports', 'portfolioId', 'portfolios'),
    ('expenses', 'installmentPlanId', 'installment_plans'),
    ('expenses', 'recurringExpenseId', 'recurring_expenses'),
    ('expenses', 'creditCardId', 'credit_cards'),
    ('expenses', 'userId', 'users'),
    ('expense_payments', 'expenseId', 'expenses'),
    ('expense_payments', 'userId', 'users'),
    ('installment_plans', 'creditCardId', 'credit_cards'),
    ('installment_plans', 'userId', 'users'),
    ('recurring_expenses', 'creditCardId', 'credit_cards'),
    ('recurring_expenses', 'userId', 'users'),
    ('credit_cards', 'userId', 'users'),
    ('income_entries', 'recurringIncomeId', 'recurring_incomes'),
    ('income_entries', 'userId', 'users'),
    ('income_receipts', 'incomeEntryId', 'income_entries'),
    ('income_receipts', 'userId', 'users'),
    ('recurring_incomes', 'userId', 'users'),
    ('category_budgets', 'userId', 'users'),
    ('finance_events', 'userId', 'users'),
    ('finance_settings', 'userId', 'users'),
    ('finance_notification_marks', 'userId', 'users')
  ) AS reference(child_table, child_column, parent_table)
  LOOP
    EXECUTE format(
      'SELECT count(*) FROM %I AS child WHERE child.%I IS NOT NULL AND NOT EXISTS (SELECT 1 FROM %I AS parent WHERE parent."id" = child.%I)',
      relation.child_table, relation.child_column, relation.parent_table, relation.child_column
    ) INTO dangling;

    IF dangling > 0 THEN
      report := report || format(E'\n  %s.%s -> %s: %s row(s)', relation.child_table, relation.child_column, relation.parent_table, dangling);
    END IF;
  END LOOP;

  IF report <> '' THEN
    RAISE EXCEPTION 'foreign keys not added, dangling references found:%', report;
  END IF;
END $$;

ALTER TABLE "portfolios" ADD CONSTRAINT "portfolios_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "allocation_targets" ADD CONSTRAINT "allocation_targets_portfolioId_fkey" FOREIGN KEY ("portfolioId") REFERENCES "portfolios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "asset_allocation_targets" ADD CONSTRAINT "asset_allocation_targets_portfolioId_fkey" FOREIGN KEY ("portfolioId") REFERENCES "portfolios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "asset_allocation_targets" ADD CONSTRAINT "asset_allocation_targets_instrumentId_fkey" FOREIGN KEY ("instrumentId") REFERENCES "instruments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "portfolio_goals" ADD CONSTRAINT "portfolio_goals_portfolioId_fkey" FOREIGN KEY ("portfolioId") REFERENCES "portfolios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "fixed_income_specs" ADD CONSTRAINT "fixed_income_specs_instrumentId_fkey" FOREIGN KEY ("instrumentId") REFERENCES "instruments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "instrument_aliases" ADD CONSTRAINT "instrument_aliases_instrumentId_fkey" FOREIGN KEY ("instrumentId") REFERENCES "instruments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "instrument_aliases" ADD CONSTRAINT "instrument_aliases_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "instruments" ADD CONSTRAINT "instruments_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "market_quotes" ADD CONSTRAINT "market_quotes_instrumentId_fkey" FOREIGN KEY ("instrumentId") REFERENCES "instruments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "positions" ADD CONSTRAINT "positions_instrumentId_fkey" FOREIGN KEY ("instrumentId") REFERENCES "instruments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "positions" ADD CONSTRAINT "positions_portfolioId_fkey" FOREIGN KEY ("portfolioId") REFERENCES "portfolios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_portfolioId_fkey" FOREIGN KEY ("portfolioId") REFERENCES "portfolios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_instrumentId_fkey" FOREIGN KEY ("instrumentId") REFERENCES "instruments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_importId_fkey" FOREIGN KEY ("importId") REFERENCES "transaction_imports"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "transaction_imports" ADD CONSTRAINT "transaction_imports_portfolioId_fkey" FOREIGN KEY ("portfolioId") REFERENCES "portfolios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_installmentPlanId_fkey" FOREIGN KEY ("installmentPlanId") REFERENCES "installment_plans"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_recurringExpenseId_fkey" FOREIGN KEY ("recurringExpenseId") REFERENCES "recurring_expenses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_creditCardId_fkey" FOREIGN KEY ("creditCardId") REFERENCES "credit_cards"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "expense_payments" ADD CONSTRAINT "expense_payments_expenseId_fkey" FOREIGN KEY ("expenseId") REFERENCES "expenses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "expense_payments" ADD CONSTRAINT "expense_payments_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "installment_plans" ADD CONSTRAINT "installment_plans_creditCardId_fkey" FOREIGN KEY ("creditCardId") REFERENCES "credit_cards"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "installment_plans" ADD CONSTRAINT "installment_plans_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "recurring_expenses" ADD CONSTRAINT "recurring_expenses_creditCardId_fkey" FOREIGN KEY ("creditCardId") REFERENCES "credit_cards"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "recurring_expenses" ADD CONSTRAINT "recurring_expenses_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "credit_cards" ADD CONSTRAINT "credit_cards_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "income_entries" ADD CONSTRAINT "income_entries_recurringIncomeId_fkey" FOREIGN KEY ("recurringIncomeId") REFERENCES "recurring_incomes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "income_entries" ADD CONSTRAINT "income_entries_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "income_receipts" ADD CONSTRAINT "income_receipts_incomeEntryId_fkey" FOREIGN KEY ("incomeEntryId") REFERENCES "income_entries"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "income_receipts" ADD CONSTRAINT "income_receipts_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "recurring_incomes" ADD CONSTRAINT "recurring_incomes_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "category_budgets" ADD CONSTRAINT "category_budgets_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "finance_events" ADD CONSTRAINT "finance_events_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "finance_settings" ADD CONSTRAINT "finance_settings_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "finance_notification_marks" ADD CONSTRAINT "finance_notification_marks_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
