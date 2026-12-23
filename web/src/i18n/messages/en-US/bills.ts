import type { LocaleMessages, Messages } from '../catalog';

export default {
  title: 'Bills',
  description:
    'Everything you owe, paid or cancelled: one-time bills, installments and recurring expenses',
  add: 'Add bill',
  allBills: 'All bills',
  filter: 'Filter bills',
  search: 'Search by description, subcategory, bank account or card',
  searchPlaceholder: 'Search bills',
  loading: 'Loading bills',
  loadFailed: "Couldn't load the bills",
  emptyTitle: 'No bills yet',
  empty:
    'Add a one-time bill here. Installment plans and recurring expenses generate their own bills.',
  noResults: 'No bill matches the search and filters',
  emptyPage: 'No bills on page {page, number}',
  goToPage: 'Go to page {page, number}',
  table: 'Bills table',
  caption:
    'Bills sorted by {field}, in {order, select, asc {ascending} other {descending}} order',
  columns: {
    bill: 'Bill',
    due: 'Due date',
    amount: 'Amount',
    status: 'Status',
    actions: 'Actions'
  },
  pages: 'Bill pages',
  count: '{total, plural, =0 {No bills} one {# bill} other {# bills}}',
  range:
    '{first, number}–{last, number} of {total, plural, one {# bill} other {# bills}}',
  dueOn: 'Due on <day></day>',
  meta: '{origin}\u00a0· {category}',
  outstanding: '{amount} outstanding',
  pay: 'Pay',
  payBill: 'Pay {description}',
  sort: {
    label: 'Sort bills',
    by: 'Sort by',
    descending: 'Descending order',
    fields: {
      dueDate: 'Due date',
      amount: 'Amount',
      description: 'Description',
      createdAt: 'Date added'
    }
  },
  filters: {
    status: 'Status',
    allStatuses: 'All statuses',
    more: 'More filters',
    activeCount:
      '{count, number}<hidden> {count, plural, one {active} other {active}}</hidden>',
    kind: 'Type',
    allKinds: 'All types',
    category: 'Category',
    allCategories: 'All categories',
    dueFrom: 'Due from',
    dueTo: 'Due until',
    minAmount: 'Minimum amount',
    maxAmount: 'Maximum amount',
    anyAmount: 'Any',
    minAboveMax: 'The minimum is above the maximum of {amount}',
    maxBelowMin: 'The maximum is below the minimum of {amount}',
    clearDay: 'Clear: {label}',
    inForce: 'Filters applied',
    remove: ', remove this filter',
    chips: {
      status: 'Status: {value}',
      kind: 'Type: {value}',
      category: 'Category: {value}',
      currency: '{currency} only',
      dueFrom: 'Due from {day}',
      dueTo: 'Due until {day}',
      minAmount: 'From {amount}',
      maxAmount: 'Up to {amount}'
    }
  },
  form: {
    addTitle: 'Add bill',
    editTitle: 'Edit bill',
    addDescription: 'A bill stays outstanding until you record its payment.',
    editDescription: 'Amounts in {currency}.',
    amount: 'Amount',
    dueDate: 'Due date',
    repeats: 'Repeat this bill',
    repeatsHint:
      'Creates a recurring expense, with one bill every week, month or year from this due date',
    submitAdd: 'Add bill',
    failed: "Couldn't save the bill",
    originHints: {
      INSTALLMENT:
        'Changes apply to this installment only. To change what is left of the plan, reschedule it on the installment plans page.',
      RECURRING:
        "Changes apply to this occurrence only, and later edits to the recurring expense don't affect it."
    }
  },
  paymentForm: {
    payTitle: 'Pay {description}',
    correctTitle: 'Correct payment of {description}',
    description:
      '{outstanding} outstanding of {amount}. A partial payment leaves the rest outstanding.',
    amount: 'Amount paid',
    paidOn: 'Payment date',
    paidOnHint: 'The day the money went out, today at the latest',
    paidToday: 'Today',
    paidOnDueDate: 'Due date ({day})',
    paidOnShortcuts: 'Quick dates',
    discount: 'Discount',
    discountHint: 'Settles part of the bill without being paid',
    fees: 'Interest and late fees',
    feesHint: 'Paid on top: they never settle the bill',
    optionalDetails: 'Optional details',
    addDetail: {
      discount: '<hidden>Add </hidden>Discount',
      fees: '<hidden>Add </hidden>Interest and late fees',
      method: '<hidden>Add </hidden>Payment method',
      notes: '<hidden>Add </hidden>Notes'
    },
    removeDetail: {
      discount: 'Remove<hidden> discount</hidden>',
      fees: 'Remove<hidden> interest and late fees</hidden>',
      method: 'Remove<hidden> payment method</hidden>',
      notes: 'Remove<hidden> notes</hidden>'
    },
    method: 'Payment method',
    notes: 'Notes',
    settlesInFull: 'Settles the whole bill',
    leaves: 'Leaves {amount} outstanding',
    settlesMore: 'Settles more than the bill still owes',
    submitRecord: 'Record payment',
    submitCorrect: 'Save correction',
    failed: "Couldn't save the payment",
    issues: {
      empty: 'Enter the amount paid, a discount or both',
      exceeds:
        'The amount paid and the discount settle more than the bill still owes',
      future: "The payment date can't be in the future"
    }
  },
  details: {
    title: 'Bill',
    loadFailed: "Couldn't load this bill",
    loading: 'Loading the bill',
    viewPlan: 'View installment plan',
    viewSeries: 'View recurring expense',
    amount: 'Amount',
    partlySettled: '{outstanding} outstanding\u00a0· {settled} paid',
    settledOn: 'Paid in full on <day></day>',
    dueDate: 'Due date',
    facts: 'Details',
    category: 'Category',
    cardDueDate: 'Card payment due',
    ownDueDate: 'Bill due on <day></day>',
    paymentMethod: 'Payment method',
    account: 'Bank account or card',
    notes: 'Notes',
    payments: 'Payments',
    noPayments: 'No payments recorded yet',
    history: 'History',
    edit: 'Edit bill',
    delete: 'Delete bill',
    cancel: 'Cancel bill',
    restore: 'Restore bill',
    restoreFailed: "Couldn't restore the bill",
    recordPayment: 'Record payment'
  },
  payment: {
    paidOn: '<money></money><muted> on <day></day></muted>',
    voided: 'Voided',
    discount: 'Discount of {amount}',
    fees: 'Interest and late fees of {amount}',
    noDetails: 'No details',
    correct: 'Correct payment',
    correctNamed: 'Correct payment of {day}',
    void: 'Void payment',
    voidNamed: 'Void payment of {day}'
  },
  voiding: {
    title: 'Void this payment?',
    description:
      '{amount} paid on {day}. The payment stays in the history as voided, and the bill owes again the amount it settled.',
    confirm: 'Void payment',
    failed: "Couldn't void the payment"
  },
  cancellation: {
    title: 'Cancel this bill?',
    description:
      '{description}, due on {day}. It no longer counts as owed and stays in the history; you can restore it later.',
    confirm: 'Cancel bill',
    failed: "Couldn't cancel the bill"
  },
  deletion: {
    title: 'Delete this bill?',
    description:
      "{description}, due on {day}. It is removed along with its history, and this can't be undone. To keep the record, cancel it instead.",
    confirm: 'Delete bill',
    failed: "Couldn't delete the bill"
  },
  alerts: {
    overdue: '{count, plural, one {# overdue bill} other {# overdue bills}}',
    dueSoon:
      '{count, plural, one {# bill is due} other {# bills are due}} {days, plural, =0 {today} one {within # day} other {within # days}}'
  }
} as const satisfies LocaleMessages<Messages['bills']>;
