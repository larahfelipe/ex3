import type { LocaleMessages, Messages } from '../catalog';

export default {
  types: {
    BUY: 'Buy',
    SELL: 'Sell',
    DIVIDEND: 'Dividend',
    JCP: 'JCP',
    INTEREST: 'Interest',
    BONUS: 'Bonus',
    SPLIT: 'Split / Reverse split',
    TRANSFER_IN: 'Transfer in',
    TRANSFER_OUT: 'Transfer out'
  },
  splitKinds: {
    split: 'Split',
    reverseSplit: 'Reverse split',
    splitWithRatio: 'Split {from, number}:{to, number}',
    reverseSplitWithRatio: 'Reverse split {from, number}:{to, number}',
    splitWithFactor: 'Split × {factor}',
    reverseSplitWithFactor: 'Reverse split × {factor}',
    notApplicableQuantity: 'Not applicable to split events'
  },
  unitPrice: {
    BUY: 'Unit price',
    SELL: 'Unit price',
    DIVIDEND: 'Amount per unit',
    JCP: 'Amount per unit',
    INTEREST: 'Amount per unit',
    BONUS: 'Attributed cost per unit',
    SPLIT: 'Fraction auction proceeds',
    TRANSFER_IN: 'Origin cost per unit',
    TRANSFER_OUT: 'Unit price (0)'
  },
  fields: {
    type: 'Type',
    date: 'Date',
    asset: 'Asset',
    quantity: 'Quantity',
    splitFactor: 'Factor',
    fractionProceeds: 'Fraction auction proceeds',
    unitPrice: 'Unit price',
    fees: 'Fees',
    taxes: 'Taxes',
    currency: 'Currency',
    broker: 'Broker',
    notes: 'Notes'
  },
  table: {
    label: 'Transactions table',
    caption: 'Transactions, newest first',
    details: 'Details',
    detailsOf: 'Details<hidden>: {type} of {symbol} on {date}</hidden>'
  },
  details: {
    title: '<tone>{type}</tone> {symbol}',
    executedOn: 'Executed on <executed>{date}</executed>',
    facts: 'Costs and details',
    edit: 'Edit transaction',
    delete: 'Delete transaction'
  },
  deletion: {
    title: 'Delete this transaction?',
    description:
      "{type} of {quantity} {symbol} on {date}. The position is recalculated without it, and this can't be undone.",
    splitDescription:
      "{type} for {symbol} on {date}. The position is recalculated without it, and this can't be undone.",
    confirm: 'Delete transaction',
    failed: "Couldn't delete the transaction"
  },
  form: {
    newTitle: 'Add {symbol} transaction',
    editTitle: 'Edit {symbol} transaction',
    description:
      'Amounts in {currency}. Fees and taxes left out are recorded as zero.',
    loading: 'Loading {symbol}',
    typeHints: {
      BUY: 'Adds units to the position. The price, fees and taxes go into the average cost.',
      SELL: 'Removes units from the position and realizes the profit against the average cost.',
      DIVIDEND:
        'Income on the units held: enter them and the gross amount per unit. The position does not change.',
      JCP: 'Interest on equity for the units held: enter them, the gross amount per unit and the tax withheld. The position does not change.',
      INTEREST:
        'Interest on the units held: enter them and the gross amount per unit. The position does not change.',
      BONUS:
        'Bonus units received, at the cost per unit the company attributed, which can be zero.',
      SPLIT:
        'Multiplies held units by the factor and scales average cost proportionally. Factor greater than 1 = forward split; less than 1 = reverse split.',
      TRANSFER_IN:
        'Adds units transferred from another broker or portfolio while preserving their origin unit cost.',
      TRANSFER_OUT:
        'Removes units transferred out to another broker or portfolio without realizing profit or loss.'
    },
    splitFactorHint:
      'Greater than 1 = forward split (e.g. 2 for 1:2). Less than 1 = reverse split (e.g. 0.1 for 10:1).',
    fractionProceedsHint:
      'On a reverse split, held shares are rounded down to whole units. Enter the proceeds from the fraction auction, if any.',
    reverseSplitEffect: 'Net fraction auction proceeds',
    splitEffectDetail: 'Factor {factor}\u00a0· no cash flow',
    reverseSplitProceedsDetail: 'Fraction auction proceeds',
    reverseSplitSubmit: 'Record reverse split',
    transferOutHint:
      'Transfers out remove units at the current average cost, with no unit price.',
    marketPrice: 'Market price',
    marketPriceAsOf: 'Market price as of {time}',
    useHeld: 'Use {quantity} held',
    effect: {
      BUY: 'Total cost',
      SELL: 'Net proceeds',
      DIVIDEND: 'Net income',
      JCP: 'Net income',
      INTEREST: 'Net income',
      BONUS: 'Cost added',
      SPLIT: 'No cash flow',
      TRANSFER_IN: 'Transferred cost',
      TRANSFER_OUT: 'No realization'
    },
    effectPending: 'Fill in the quantity and the price to see the total',
    effectOf: {
      units: '{quantity} × {unitPrice}',
      unitsPlusCharges:
        '{quantity} × {unitPrice} + {charges} in fees and taxes',
      unitsLessCharges: '{quantity} × {unitPrice} − {charges} in fees and taxes'
    },
    decrease: 'Decrease the quantity by {step, number}',
    increase: 'Increase the quantity by {step, number}',
    optionalDetails: 'Optional details',
    addDetail: {
      fees: '<hidden>Add </hidden>Fees',
      taxes: '<hidden>Add </hidden>Taxes',
      broker: '<hidden>Add </hidden>Broker',
      notes: '<hidden>Add </hidden>Notes'
    },
    removeDetail: {
      fees: 'Remove<hidden> fees</hidden>',
      taxes: 'Remove<hidden> taxes</hidden>',
      broker: 'Remove<hidden> broker</hidden>',
      notes: 'Remove<hidden> notes</hidden>'
    },
    submit: {
      BUY: 'Add buy',
      SELL: 'Add sell',
      DIVIDEND: 'Add dividend',
      JCP: 'Add JCP',
      INTEREST: 'Add interest',
      BONUS: 'Add bonus',
      SPLIT: 'Add split',
      TRANSFER_IN: 'Record transfer in',
      TRANSFER_OUT: 'Record transfer out'
    },
    failed: "Couldn't save the transaction"
  },
  notifications: {
    recorded:
      '{type, select, BUY {Buy recorded} SELL {Sell recorded} DIVIDEND {Dividend recorded} JCP {JCP recorded} INTEREST {Interest recorded} SPLIT {Split recorded} TRANSFER_IN {Transfer in recorded} TRANSFER_OUT {Transfer out recorded} other {Bonus recorded}}',
    recordedDetail: '{quantity} {symbol} at {price} on {date}',
    updated: 'Transaction updated',
    deleted: 'Transaction deleted'
  }
} as const satisfies LocaleMessages<Messages['transactions']>;
