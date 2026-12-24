import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { BudgetAlert } from '@/app/api/v1/finances';
import { NavigationHeader } from '@/components/sidebar';
import type { Locale } from '@/i18n/config';
import { calendarDayOf, currentInstant } from '@/lib/dates';
import { queryKeys } from '@/lib/react-query';
import {
  expenseOf,
  feedOf,
  notificationOf
} from '@/test/fixtures/finance-notifications';
import { nbsp, renderWithIntl, textOf } from '@/test/intl';
import { withLocaleSwitch } from '@/test/locale-switch';
import { withQueryData } from '@/test/queries';
import { withRouter } from '@/test/router';

import { BudgetAlertItem, NotificationItem } from './notifications-popover';

const TODAY = '2026-11-16';

const EXPENSE_ID = '3f2b1c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d';

const noop = () => undefined;

const itemOf = (notification: ReturnType<typeof notificationOf>) =>
  renderWithIntl(
    <ul>
      <NotificationItem
        notification={notification}
        today={TODAY}
        onOpen={noop}
        onMarkRead={noop}
        onDismiss={noop}
      />
    </ul>
  );

describe('a notification', () => {
  it('names its bill, how long it is overdue and what is left to pay, and links to the bill', () => {
    const markup = itemOf(
      notificationOf(
        'OVERDUE',
        expenseOf({
          id: EXPENSE_ID,
          description: 'Aluguel',
          dueDate: '2026-11-14',
          status: 'OVERDUE',
          outstandingAmount: '1200.50'
        }),
        { notifiedOn: '2026-11-15' }
      )
    );

    assert.match(
      markup,
      new RegExp(`href="/finances/bills\\?expense=${EXPENSE_ID}"`)
    );
    assert.equal(
      textOf(markup),
      `Não lidaAluguelOntemVenceu há 2 dias\u00a0· ${nbsp('R$ 1.200,50')}`
    );
    assert.match(markup, /aria-label="Marcar como lida: Aluguel"/);
    assert.match(markup, /aria-label="Dispensar notificação: Aluguel"/);
  });

  it('says when a bill falls due soon, and offers no read mark once read', () => {
    const markup = itemOf(
      notificationOf(
        'DUE_SOON',
        expenseOf({
          id: EXPENSE_ID,
          description: 'Internet',
          dueDate: '2026-11-17'
        }),
        { isRead: true, notifiedOn: TODAY }
      )
    );

    assert.match(textOf(markup), /^InternetHojeVence amanhã/);
    assert.doesNotMatch(markup, /Não lida|Marcar como lida/);
    assert.match(markup, /aria-label="Dispensar notificação: Internet"/);
  });
});

const phoneHeaderWith = (notifications: Parameters<typeof feedOf>[0]) => {
  const today = calendarDayOf(currentInstant());

  return renderWithIntl(
    withRouter(
      withQueryData(
        [[queryKeys.financeNotifications(today), feedOf(notifications)]],
        withLocaleSwitch(<NavigationHeader />)
      )
    )
  );
};

describe('the phone header', () => {
  it('counts the unread notifications on its trigger, for the eye and for a screen reader', () => {
    const unread = [1, 2, 3].map((n) =>
      notificationOf(
        'OVERDUE',
        expenseOf({
          id: `00000000-0000-4000-8000-00000000000${n}`,
          dueDate: '2026-11-01',
          status: 'OVERDUE'
        })
      )
    );
    const markup = phoneHeaderWith(unread);

    assert.match(markup, /aria-haspopup="dialog"/);
    assert.match(textOf(markup), /EX3.*3Notificações, 3 não lidas/);
  });

  it('shows no badge when every notification is read', () => {
    const text = textOf(phoneHeaderWith([]));

    assert.match(text, /NotificaçõesMinha conta$/);
    assert.doesNotMatch(text, /\d+Notificações/);
  });

  it('ends with the account menu, and keeps sign-out inside it rather than one tap away', () => {
    const markup = phoneHeaderWith([]);

    assert.match(
      markup,
      /<button type="button"[^>]*aria-haspopup="menu"[^>]*>(?:(?!<button).)*<span class="sr-only">Minha conta<\/span><\/button><\/div><\/header>$/
    );
    assert.doesNotMatch(textOf(markup), /Sair/);
  });
});

const budgetAlertOf = (
  kind: BudgetAlert['kind'],
  usagePercent: BudgetAlert['usagePercent']
): BudgetAlert => ({
  key: `budget:FOOD:2026-11:BRL:${kind}`,
  kind,
  category: 'FOOD',
  currency: 'BRL',
  month: '2026-11',
  effectiveLimit: '1000.00',
  spent: '1000.00',
  usagePercent
});

const budgetItemOf = (alert: BudgetAlert, locale: Locale = 'pt-BR') =>
  renderWithIntl(
    <ul>
      <BudgetAlertItem alert={alert} onOpen={noop} />
    </ul>,
    locale
  );

describe('a budget alert', () => {
  it('renders a BUDGET_REACHED alert with localized 100% status and distinct tone', () => {
    const ptMarkup = budgetItemOf(budgetAlertOf('BUDGET_REACHED', '1.00'));

    assert.match(
      ptMarkup,
      /href="\/finances\/budgets\?month=2026-11&amp;currency=BRL"/
    );
    assert.match(ptMarkup, /text-primary/);
    assert.equal(textOf(ptMarkup), 'AlimentaçãoOrçamento atingido (100%)100%');

    const enMarkup = budgetItemOf(
      budgetAlertOf('BUDGET_REACHED', '1.00'),
      'en-US'
    );

    assert.equal(textOf(enMarkup), 'FoodBudget reached (100%)100%');
  });

  it('distinguishes BUDGET_WARNING and BUDGET_EXCEEDED statuses and tones', () => {
    const warningMarkup = budgetItemOf(budgetAlertOf('BUDGET_WARNING', '0.85'));
    const exceededMarkup = budgetItemOf(
      budgetAlertOf('BUDGET_EXCEEDED', '1.25')
    );

    assert.match(warningMarkup, /text-warning/);
    assert.equal(textOf(warningMarkup), 'AlimentaçãoPróximo do limite85%');

    assert.match(exceededMarkup, /text-negative/);
    assert.equal(textOf(exceededMarkup), 'AlimentaçãoOrçamento excedido125%');
  });
});
