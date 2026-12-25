import type { LocaleMessages, Messages } from '../catalog';

export default {
  categories: {
    HOUSING: 'Housing',
    UTILITIES: 'Utilities',
    SUBSCRIPTIONS: 'Subscriptions',
    FOOD: 'Food',
    TRANSPORTATION: 'Transportation',
    HEALTH: 'Health & wellness',
    EDUCATION: 'Education',
    LEISURE: 'Leisure',
    SHOPPING: 'Shopping',
    FINANCIAL: 'Financial',
    OTHER: 'Other'
  },
  categoryExamples: {
    HOUSING: 'Rent, condo fees, property tax, repairs',
    UTILITIES: 'Electricity, water, gas, internet, phone',
    SUBSCRIPTIONS: 'Streaming, apps, software, subscription boxes',
    FOOD: 'Groceries, restaurants, delivery',
    TRANSPORTATION: 'Fuel, vehicle tax, car insurance, parking, public transit',
    HEALTH: 'Health plan, pharmacy, appointments, gym, personal care',
    EDUCATION: 'School, college, courses, books, supplies',
    LEISURE: 'Travel, outings, events, hobbies',
    SHOPPING: 'Clothing, electronics, home goods, gifts',
    FINANCIAL: 'Loans, credit card bill, taxes, insurance, bank fees',
    OTHER: 'Anything that fits nowhere else'
  },
  retiredCategories: {
    INSURANCE: 'Insurance',
    TAXES: 'Taxes',
    DEBT: 'Debt',
    PERSONAL_CARE: 'Personal care'
  },
  paymentMethods: {
    CASH: 'Cash',
    DEBIT_CARD: 'Debit card',
    CREDIT_CARD: 'Credit card',
    BANK_TRANSFER: 'Bank transfer',
    PIX: 'Pix',
    BOLETO: 'Boleto',
    DIRECT_DEBIT: 'Direct debit',
    OTHER: 'Other'
  },
  cardBrands: {
    VISA: 'Visa',
    MASTERCARD: 'Mastercard',
    ELO: 'Elo',
    AMEX: 'American Express',
    HIPERCARD: 'Hipercard'
  },
  frequencies: {
    WEEKLY: 'Weekly',
    MONTHLY: 'Monthly',
    YEARLY: 'Yearly'
  },
  perPeriod: {
    WEEKLY: 'per week',
    MONTHLY: 'per month',
    YEARLY: 'per year'
  },
  kinds: {
    ONE_TIME: 'One-time',
    INSTALLMENT: 'Installment',
    RECURRING: 'Recurring'
  },
  statuses: {
    PENDING: 'Pending',
    OVERDUE: 'Overdue',
    PAID: 'Paid',
    CANCELLED: 'Cancelled'
  },
  statusFilters: {
    OPEN: 'Open',
    PENDING: 'Pending',
    OVERDUE: 'Overdue',
    PAID: 'Paid',
    CANCELLED: 'Cancelled'
  },
  planStatuses: {
    ACTIVE: 'Active',
    COMPLETED: 'Completed',
    CANCELLED: 'Cancelled'
  },
  seriesStatuses: {
    ACTIVE: 'Active',
    ENDED: 'Ended',
    CANCELLED: 'Stopped'
  },
  events: {
    CREATED: 'Created',
    UPDATED: 'Edited',
    CANCELLED: 'Cancelled',
    RESTORED: 'Restored',
    PAYMENT_RECORDED: 'Payment recorded',
    PAYMENT_CORRECTED: 'Payment corrected',
    PAYMENT_VOIDED: 'Payment voided',
    RECEIPT_RECORDED: 'Receipt recorded',
    RECEIPT_VOIDED: 'Receipt voided',
    RESCHEDULED: 'Rescheduled'
  },
  changedFields: {
    description: 'description',
    category: 'category',
    subcategory: 'subcategory',
    paymentMethod: 'payment method',
    account: 'bank account or card',
    notes: 'notes',
    amount: 'amount',
    dueDate: 'due date',
    effectiveFrom: 'effective date',
    entryDate: 'purchase date',
    principalAmount: 'cash price',
    isVariable: 'variable amount',
    endDate: 'end date',
    discount: 'discount',
    fees: 'interest and late fees',
    paidOn: 'payment date',
    method: 'payment method',
    originalDueDate: 'bill due date',
    creditCard: 'card'
  },
  display: {
    toPay: 'To pay',
    toPayDue:
      'Due <day></day>{distance, select, none {} other {\u00a0· {distance}}}',
    installmentsPaid: 'Installments paid',
    progress: '{paid, number} of {count, number} paid',
    installmentOf: 'Installment {number, number} of {count, number}',
    dueIn:
      '{days, plural, =0 {Due today} =1 {Due tomorrow} other {Due in # days}}',
    overdueBy:
      '{days, plural, =1 {Was due yesterday} other {Was due # days ago}}'
  },
  history: {
    empty: 'No changes recorded',
    none: 'none',
    yes: 'yes',
    no: 'no',
    change: '{field}: {from} → {to}',
    effectiveFrom: 'Applies from {day}',
    showAll: 'Show {count, plural, one {the # event} other {all # events}}',
    showLatest:
      'Show only {count, plural, one {the latest} other {the latest #}}',
    card: '{name} ending in {lastFour}',
    changesFrom: '{changes}, from {day}',
    paid: '{amount} paid',
    paidOn: '{amount} paid on {day}',
    rescheduled:
      '{replaced, plural, =0 {No open installments replaced} one {# open installment replaced} other {# open installments replaced}} with {scheduled, number}',
    stopped:
      'Stopped from {day}; {dropped, plural, =0 {no unpaid occurrences removed} one {# unpaid occurrence removed} other {# unpaid occurrences removed}}'
  },
  summary: {
    settledLabel: 'How much of the planned amount is settled',
    settled: '{settled} settled of {scheduled} planned',
    withPercent: '{amount} ({percent})',
    same: '{period, select, lastMonth {Same as last month} other {Same amount as {period}}}',
    more: '{amount} more than {period, select, lastMonth {last month} other {{period}}}',
    less: '{amount} less than {period, select, lastMonth {last month} other {{period}}}'
  },
  charts: {
    table: 'Table: {title}',
    caption: '{title}, in {currency}',
    month: 'Month',
    showTable: 'Show table',
    hideTable: 'Hide table',
    column: '{month}: {values}',
    columnValue: '{label} {amount}',
    columnWithLink: '{description}. {link}'
  },
  navigation: {
    label: 'Finance sections',
    overview: 'Overview',
    bills: 'Bills',
    cards: 'Cards & statements',
    income: 'Income',
    budgets: 'Budgets',
    installments: 'Installments',
    recurring: 'Recurring',
    calendar: 'Calendar',
    reports: 'Reports'
  },
  form: {
    description: 'Description',
    descriptionPlaceholder: 'E.g. electricity bill',
    category: 'Category',
    moreDetailsSection: 'More details',
    addMoreDetails: 'More details',
    moreDetailsHint: 'Subcategory, payment method, account and notes',
    moreDetailsHintWithCard:
      'Subcategory, payment method and card, account and notes',
    subcategory: 'Subcategory',
    paymentMethod: 'Payment method',
    noPaymentMethod: 'Not specified',
    account: 'Bank account or card',
    notes: 'Notes',
    card: 'Card',
    noCard: 'No specific card',
    newCard: 'New card',
    cardHint: 'Choose one to make the bill fall due with its statement',
    cardHintInstallments:
      'Choose one to make the installments fall due with its statement',
    cardSetByPlan: 'Set on the plan: to change it, edit the plan.',
    billDueDate: 'Bill due date'
  },
  cardPreview: {
    due: 'Card payment due {day}',
    statement:
      'On the statement closing {closing}. The bill keeps its own due date, {bill}.',
    firstDue: 'First card payment due {day}',
    each: 'Each bill falls due with the statement it lands on, which closes on day {closingDay, number} and is due on day {dueDay, number}.',
    eachInstallment:
      'Each installment falls due with the statement it lands on, which closes on day {closingDay, number} and is due on day {dueDay, number}.'
  },
  cards: {
    digits: '<mask>•••• </mask><hidden>ending in </hidden>{lastFour}',
    removed: 'Removed',
    cycle:
      'Closes on day {closingDay, number}\u00a0· due on day {dueDay, number}',
    openBills:
      '{count, plural, =0 {No open bills} one {# open bill} other {# open bills}}',
    manage: {
      title: 'Credit cards',
      description:
        'Bills charged to a card fall due on the payment date of the statement they land on.',
      empty: 'No cards yet. Add one to choose it on your bills.',
      add: 'Add card',
      editNamed: 'Edit {name}',
      deleteNamed: 'Delete {name}',
      loading: 'Loading the cards',
      loadFailed: "Couldn't load the cards"
    },
    form: {
      addTitle: 'Add card',
      editTitle: 'Edit card',
      description:
        "Bills charged to it fall due on its statement's payment date.",
      privacy:
        'Never enter the full card number, the security code or the expiry date: the last four digits are enough to tell your cards apart.',
      name: 'Name',
      namePlaceholder: 'E.g. Nubank',
      lastFourDigits: 'Last four digits',
      brand: 'Brand',
      closingDay: 'Closing day',
      closingDayHint: 'Purchases from this day on go on the next statement',
      dueDay: 'Due day',
      dueDayHint: 'The day each statement is paid',
      creditLimit: 'Credit limit',
      currency: 'Limit currency',
      followsNewDays:
        '{count, plural, one {The open bill on this card will follow the new days.} other {The # open bills on this card will follow the new days.}} Bills with payments keep their dates.',
      submitAdd: 'Add card',
      failed: "Couldn't save the card"
    },
    delete: {
      title: 'Delete {name}?',
      description:
        'Bills and recurring expenses charged to it keep their dates and show the card as removed. It can no longer be chosen for a bill.',
      confirm: 'Delete card',
      failed: "Couldn't delete the card"
    }
  },
  statements: {
    title: 'Cards & statements',
    description:
      'Track committed limits, inspect monthly statements and settle every open charge on a statement in one click.',
    committedLimit: 'Committed limit',
    creditLimit: 'Credit limit',
    availableLimit: 'Available limit',
    availableLimitOf: 'Available: <amount></amount>',
    totalLimitOf: 'Limit: <amount></amount>',
    statementsFor: 'Statements\u00a0· {card}',
    payStatement: 'Pay statement',
    loading: 'Loading card statements',
    loadFailed: "Couldn't load the statements",
    emptyStatements: 'No charges found on this card yet.',
    dates: 'Closes {closing}\u00a0· Due {due}',
    total: 'Statement total',
    paid: 'Already paid',
    outstanding: 'Outstanding balance',
    limitUtilization: 'Limit used',
    itemsTable: 'Statement charges',
    statuses: {
      OPEN: 'Open',
      CLOSED: 'Closed',
      PAID: 'Paid',
      OVERDUE: 'Overdue'
    },
    columns: {
      description: 'Description',
      category: 'Category',
      dueDate: 'Due date',
      status: 'Status',
      amount: 'Amount'
    },
    payDialog: {
      title: 'Pay statement\u00a0· {card}',
      description:
        'Marks all {count, plural, one {# open charge} other {# open charges}} on the {month} statement as paid in full.',
      amountToPay: 'Total to pay',
      paidOn: 'Payment date',
      futureDate: 'Payment date cannot be in the future',
      confirm: 'Confirm statement payment',
      failed: "Couldn't pay the statement"
    }
  },
  income: {
    title: 'Income & cash flow',
    description:
      'Record planned and recurring inflows to track your monthly balance, savings rate and projected cash flow.',
    currencyLabel: 'Currency',
    addIncome: 'New income',
    addRecurring: 'Recurring income',
    categories: {
      SALARY: 'Salary',
      FREELANCE: 'Freelance',
      BUSINESS: 'Business / Owner draw',
      RENTAL: 'Rental income',
      INVESTMENT_WITHDRAWAL: 'Investment withdrawal',
      GIFT: 'Gift / Transfer',
      REFUND: 'Refund',
      OTHER: 'Other income'
    },
    statuses: {
      EXPECTED: 'Expected',
      OVERDUE: 'Overdue',
      RECEIVED: 'Received',
      CANCELLED: 'Cancelled'
    },
    statusFilters: {
      OPEN: 'Open',
      EXPECTED: 'Expected',
      OVERDUE: 'Overdue',
      RECEIVED: 'Received',
      CANCELLED: 'Cancelled'
    },
    cashFlow: {
      title: 'Projected cash flow',
      description:
        'Monthly comparison between planned and realized inflows and scheduled and paid expenses over the next {months, plural, one {# month} other {# months}}.',
      horizonLabel: 'Projection horizon',
      horizonOption: '{months, number}M',
      loading: 'Loading cash flow projection',
      loadFailed: "Couldn't load the cash flow projection",
      plannedIncome: 'Planned income',
      receivedIncome: 'Received income',
      plannedExpenses: 'Planned expenses',
      paidExpenses: 'Paid expenses',
      netPlanned: 'Projected net balance',
      savingsRate: 'Savings rate',
      savingsRateInfo:
        "Projected net balance as a share of earned income. Investment withdrawals are your own money changing place, so they count neither as income nor as savings; refunds lower spending but aren't earned income.",
      startsFromZeroNote:
        'Cumulative from zero: the projection starts from a zero baseline and carries in any overdue balance prior to this period.',
      overdueRow: 'Overdue carry-in',
      tableLabel: 'Month-by-month cash flow',
      columns: {
        month: 'Month',
        plannedIncome: 'Planned income',
        receivedIncome: 'Received',
        plannedExpenses: 'Planned expenses',
        paidExpenses: 'Paid',
        netPlanned: 'Planned net',
        netRealized: 'Realized net',
        savingsRate: 'Savings',
        cumulative: 'Cumulative from zero'
      }
    },
    entries: {
      title: 'Income entries',
      filter: 'Filter income entries',
      status: 'Status',
      allStatuses: 'All',
      expectedFrom: 'From',
      expectedTo: 'To',
      clearPeriod: 'Clear period',
      loading: 'Loading income entries',
      loadFailed: "Couldn't load the income entries",
      noResults: 'No income entries match the selected filters',
      empty:
        'No income entries found for this filter. Add a one-time or recurring income to project your cash flow.',
      emptyPage: 'Page {page, number} has no income entries left.',
      goToPage: 'Go to page {page, number}',
      pages: 'Income pages',
      count:
        '{total, plural, =0 {No income entries} one {# income entry} other {# income entries}}',
      partialProgress: 'Received {received} of {total}\u00a0· {remaining} left',
      partialProgressLabel: 'Receipt progress',
      receive: 'Record receipt',
      receipts: 'Receipts / Void',
      cancelOccurrence: 'Cancel occurrence',
      columns: {
        description: 'Description',
        category: 'Category',
        expectedDate: 'Expected date',
        status: 'Status',
        amount: 'Amount',
        actions: 'Actions'
      },
      cancelDialog: {
        title: 'Cancel occurrence “{name}”?',
        description:
          'This recurring occurrence will be marked as cancelled and excluded from projections.',
        confirm: 'Cancel occurrence',
        failed: "Couldn't cancel the occurrence"
      },
      delete: {
        title: 'Delete income “{name}”?',
        description: "This removes the entry and can't be undone.",
        confirm: 'Delete income',
        failed: "Couldn't delete the income"
      }
    },
    recurring: {
      title: 'Recurring income',
      description:
        'Active series automatically generate occurrences 12 months ahead.',
      loading: 'Loading recurring income',
      loadFailed: "Couldn't load recurring income",
      empty:
        'No active recurring income. Add your salary or regular inflows to populate your forecast.',
      emptyPage: 'Page {page, number} has no recurring income series left.',
      goToPage: 'Go to page {page, number}',
      pages: 'Recurring income pages',
      count:
        '{total, plural, =0 {No recurring series} one {# recurring series} other {# recurring series}}',
      stop: 'Stop recurrence',
      columns: {
        frequency: 'Frequency',
        nextDate: 'Next inflow',
        monthlyEquivalent: 'Monthly equivalent'
      },
      stopDialog: {
        title: 'Stop “{name}”?',
        description:
          'Future unreceived entries from today onward will be removed.',
        confirm: 'Stop',
        failed: "Couldn't stop the recurring income"
      },
      deleteDialog: {
        title: 'Delete recurring income “{name}”?',
        description:
          "Removes the series and any unreceived entries. This can't be undone.",
        confirm: 'Delete recurring income',
        failed: "Couldn't delete the recurring income"
      }
    },
    form: {
      newTitle: 'New income',
      editTitle: 'Edit income',
      description: 'Enter the amount, category and expected receipt date.',
      name: 'Description',
      namePlaceholder: 'E.g. Salary, Freelance project',
      category: 'Category',
      expectedDate: 'Expected date',
      amount: 'Amount',
      currency: 'Currency',
      account: 'Destination account',
      notes: 'Notes',
      descriptionRequired: 'Enter a description for the income',
      amountRequired: 'Enter a positive amount',
      failed: "Couldn't save the income"
    },
    receiveDialog: {
      title: 'Record receipt\u00a0· {name}',
      viewTitle: 'Receipts\u00a0· {name}',
      description: 'Confirm the amount received and the actual receipt date.',
      viewDescription: 'Review recorded receipts and void entries if needed.',
      expected: 'Expected amount',
      received: 'Already received',
      outstanding: 'Remaining balance',
      amount: 'Amount received',
      receivedOn: 'Receipt date',
      notes: 'Notes',
      notesPlaceholder: 'E.g. bank transfer, initial installment',
      confirm: 'Confirm receipt',
      receiptsTitle: 'Recorded receipts',
      noReceipts: 'No receipts recorded yet.',
      voidReceipt: 'Void',
      voidReceiptNamed: 'Void receipt of {amount} on {date}',
      voidConfirmTitle: 'Void this receipt?',
      voidConfirmDescription:
        'The receipt of {amount} on {date} will be voided and returned to the remaining balance.',
      voidConfirmAction: 'Void receipt',
      voidFailed: "Couldn't void the receipt",
      exceedsOutstanding: 'Amount cannot exceed the remaining balance',
      futureDate: 'Receipt date cannot be in the future',
      amountRequired: 'Enter a positive amount',
      failed: "Couldn't record the receipt"
    },
    recurringForm: {
      newTitle: 'New recurring income',
      editTitle: 'Edit recurring income',
      description:
        'Future entries are generated automatically over a 12-month horizon.',
      name: 'Description',
      namePlaceholder: 'E.g. Monthly salary',
      category: 'Category',
      frequency: 'Frequency',
      amount: 'Amount',
      currency: 'Currency',
      startDate: 'Start date',
      endDate: 'End date',
      clearEndDate: 'Clear',
      isVariable: 'Variable amount',
      isVariableHint: 'Marks that the amount may vary from period to period.',
      account: 'Destination account',
      notes: 'Notes',
      descriptionRequired: 'Enter a description',
      amountRequired: 'Enter a positive amount',
      endBeforeStart: 'End date must be on or after the start date',
      failed: "Couldn't save the recurring income"
    }
  },
  budgets: {
    title: 'Monthly budgets',
    description:
      'Set monthly spending caps by category, get warned from 80% utilization and optionally roll over unused allowance.',
    currencyLabel: 'Budget currency',
    copyPrevious: 'Copy previous month',
    copyFailed: "Couldn't copy budgets from the previous month",
    add: 'Set budget',
    thisMonth: 'This month',
    previousMonth: 'Previous month',
    nextMonth: 'Next month',
    editNamed: 'Edit budget for {category}',
    deleteNamed: 'Remove budget for {category}',
    progressText: '{spent} of {limit} ({percent})',
    loading: 'Loading budgets',
    loadFailed: "Couldn't load the budgets",
    empty: 'No budgets configured for {month} in {currency}.',
    rolloverIncluded: 'Includes <amount></amount> carried over from last month',
    rolloverReduced: 'Reduced by <amount></amount> from prior overspending',
    remaining: '<amount></amount> left in budget',
    limitReached: 'Monthly limit reached',
    overBy: 'Over budget by <amount></amount>',
    totals: {
      title: 'All budgets',
      remaining: 'Still available to spend',
      gaugeLabel: 'How much of the total limit is spent',
      gauge: '{spent} spent of {limit} effective limit'
    },
    statuses: {
      OK: 'On track',
      WARNING: 'Warning (≥ 80%)',
      REACHED: 'Limit reached (100%)',
      EXCEEDED: 'Exceeded'
    },
    form: {
      newTitle: 'Set monthly budget',
      editTitle: 'Edit budget',
      description: 'Configure the monthly cap for this expense category.',
      category: 'Category',
      overwriteHint:
        'If this category already has a budget for this month, its cap will be updated.',
      amount: 'Monthly limit',
      currency: 'Currency',
      rollover: 'Carry over unused balance (rollover)',
      rolloverHint:
        "Automatically adds last month's unused budget to this month's cap.",
      rolloverNegative: 'Carry over negative balance',
      rolloverNegativeHint:
        "Deducts last month's overspending from next month's cap.",
      amountRequired: 'Enter a positive limit',
      failed: "Couldn't save the budget"
    },
    delete: {
      title: 'Remove budget for {category}?',
      description:
        'Recorded expenses remain untouched; only the monthly cap is removed.',
      confirm: 'Remove budget',
      failed: "Couldn't remove the budget"
    }
  },
  notifications: {
    billAdded: 'Bill added',
    billUpdated: 'Bill updated',
    billCancelled: 'Bill cancelled',
    billRestored: 'Bill restored',
    billDeleted: 'Bill deleted',
    paymentRecorded: 'Payment recorded',
    paymentUpdated: 'Payment updated',
    paymentVoided: 'Payment voided',
    planAdded: 'Installment plan added',
    planAddedDetail:
      '{description} in {count, plural, one {# installment} other {# installments}}',
    planUpdated: 'Installment plan updated',
    planRescheduled: 'Installment plan rescheduled',
    planCancelled: 'Installment plan cancelled',
    planDeleted: 'Installment plan deleted',
    seriesAdded: 'Recurring expense added',
    seriesUpdated: 'Recurring expense updated',
    seriesStopped: 'Recurrence stopped',
    seriesDeleted: 'Recurring expense deleted',
    remindersUpdated: 'Reminders updated',
    remindersOff: 'No bills are flagged',
    remindersOverdueOnly: 'Only overdue bills are flagged',
    remindersOnDueDay: 'Bills are flagged on their due date',
    remindersLeadDays:
      'Bills are flagged {days, plural, one {# day} other {# days}} before they are due',
    cardAdded: 'Card added',
    cardUpdated: 'Card updated',
    cardBillsMoved:
      '{count, plural, one {# open bill moved to its new payment date} other {# open bills moved to their new payment dates}}',
    cardDeleted: 'Card deleted',
    statementPaid: 'Statement paid',
    statementPaidDetail:
      '{count, plural, one {# charge marked as paid} other {# charges marked as paid}}',
    incomeAdded: 'Income added',
    incomeUpdated: 'Income updated',
    incomeCancelled: 'Income occurrence cancelled',
    incomeRestored: 'Income restored',
    incomeReceived: 'Receipt recorded',
    incomeReceiptVoided: 'Receipt voided',
    incomeDeleted: 'Income deleted',
    recurringIncomeAdded: 'Recurring income added',
    recurringIncomeUpdated: 'Recurring income updated',
    recurringIncomeStopped: 'Recurring income stopped',
    recurringIncomeDeleted: 'Recurring income deleted',
    budgetSaved: 'Budget saved',
    budgetDeleted: 'Budget removed',
    budgetsCopied: 'Budgets copied',
    budgetsCopiedDetail:
      '{count, plural, =0 {No new categories to copy} one {# budget copied from the previous month} other {# budgets copied from the previous month}}'
  }
} as const satisfies LocaleMessages<Messages['finances']>;
