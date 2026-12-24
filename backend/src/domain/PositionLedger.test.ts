import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  locateLedgerRefusal,
  realizeProfitLoss,
  rebuildPosition,
  type LedgerEntry
} from './PositionLedger';

const EXECUTED_AT = new Date('2026-01-05T13:00:00.000Z');
const EXECUTED_LATER = new Date('2026-01-06T13:00:00.000Z');

const COLUMN_MAX = '99999999999999999999.999999999999999999';
const COLUMN_UNIT = '0.000000000000000001';

const ledgerEntry = (
  entry: Pick<LedgerEntry, 'type' | 'quantity' | 'unitPrice'> &
    Partial<LedgerEntry>
): LedgerEntry => ({
  fees: '0',
  taxes: '0',
  currency: 'BRL',
  executedAt: EXECUTED_AT,
  ...entry
});

const permutationsOf = <T>(items: ReadonlyArray<T>): T[][] =>
  items.length <= 1
    ? [[...items]]
    : items.flatMap((item, index) =>
        permutationsOf(items.toSpliced(index, 1)).map((rest) => [item, ...rest])
      );

describe('rebuildPosition', () => {
  it('weights the average cost of BUYs, fees and taxes included', () => {
    const ledger = [
      ledgerEntry({
        type: 'BUY',
        quantity: '10',
        unitPrice: '10',
        fees: '1',
        taxes: '1',
        sequence: 1n
      }),
      ledgerEntry({
        type: 'BUY',
        quantity: '10',
        unitPrice: '20',
        sequence: 2n
      })
    ];

    assert.deepEqual(rebuildPosition(ledger), {
      outcome: 'rebuilt',
      position: {
        quantity: '20',
        averageCost: '15.1',
        investedValue: '302'
      }
    });
  });

  it('keeps the average cost on a SELL and zeroes it once nothing is held', () => {
    const bought = ledgerEntry({
      type: 'BUY',
      quantity: '10',
      unitPrice: '10',
      sequence: 1n
    });
    const partlySold = ledgerEntry({
      type: 'SELL',
      quantity: '4',
      unitPrice: '15',
      sequence: 2n
    });
    const soldOut = ledgerEntry({
      type: 'SELL',
      quantity: '6',
      unitPrice: '5',
      sequence: 3n
    });

    assert.deepEqual(rebuildPosition([bought, partlySold]), {
      outcome: 'rebuilt',
      position: {
        quantity: '6',
        averageCost: '10',
        investedValue: '60'
      }
    });
    assert.deepEqual(rebuildPosition([bought, partlySold, soldOut]), {
      outcome: 'rebuilt',
      position: {
        quantity: '0',
        averageCost: '0',
        investedValue: '0'
      }
    });
  });

  it('truncates the average cost and the invested value to the column scale', () => {
    const ledger = [
      ledgerEntry({ type: 'BUY', quantity: '3', unitPrice: '1', fees: '1' })
    ];

    assert.deepEqual(rebuildPosition(ledger), {
      outcome: 'rebuilt',
      position: {
        quantity: '3',
        averageCost: '1.333333333333333333',
        investedValue: '3.999999999999999999'
      }
    });
  });

  it('cuts the average cost to the column scale once, however many BUYs came before', () => {
    const repeating = [
      ledgerEntry({
        type: 'BUY',
        quantity: '1',
        unitPrice: '10',
        sequence: 1n
      }),
      ledgerEntry({ type: 'BUY', quantity: '2', unitPrice: '11', sequence: 2n })
    ];
    const settling = ledgerEntry({
      type: 'BUY',
      quantity: '1',
      unitPrice: '12.6',
      sequence: 3n
    });

    assert.deepEqual(rebuildPosition(repeating), {
      outcome: 'rebuilt',
      position: {
        quantity: '3',
        averageCost: '10.666666666666666666',
        investedValue: '31.999999999999999998'
      }
    });
    assert.deepEqual(rebuildPosition([...repeating, settling]), {
      outcome: 'rebuilt',
      position: {
        quantity: '4',
        averageCost: '11.15',
        investedValue: '44.6'
      }
    });
    assert.deepEqual(
      rebuildPosition([
        ledgerEntry({
          type: 'BUY',
          quantity: '1',
          unitPrice: '11',
          sequence: 1n
        }),
        ledgerEntry({
          type: 'BUY',
          quantity: '2',
          unitPrice: '10',
          sequence: 2n
        }),
        ledgerEntry({
          type: 'BUY',
          quantity: '4',
          unitPrice: '1',
          sequence: 3n
        })
      ]),
      {
        outcome: 'rebuilt',
        position: { quantity: '7', averageCost: '5', investedValue: '35' }
      }
    );
  });

  it('rebuilds the same position from the same transactions in any order', () => {
    const ledger = [
      ledgerEntry({
        type: 'BUY',
        quantity: '10',
        unitPrice: '10',
        sequence: 1n
      }),
      ledgerEntry({
        type: 'SELL',
        quantity: '5',
        unitPrice: '12',
        executedAt: EXECUTED_LATER,
        sequence: 2n
      }),
      ledgerEntry({
        type: 'BUY',
        quantity: '0.1',
        unitPrice: '30.5',
        fees: '0.25',
        sequence: 3n
      }),
      ledgerEntry({
        type: 'SELL',
        quantity: '0.1',
        unitPrice: '11',
        sequence: 4n
      })
    ];
    const expected = rebuildPosition(ledger);

    assert.equal(expected.outcome, 'rebuilt');
    for (const permutation of permutationsOf(ledger))
      assert.deepEqual(rebuildPosition(permutation), expected);
  });

  it('replays entries executed at the same time in recording order, an unrecorded entry last', () => {
    const buy = ledgerEntry({ type: 'BUY', quantity: '1', unitPrice: '10' });
    const sell = ledgerEntry({ type: 'SELL', quantity: '1', unitPrice: '10' });

    assert.equal(
      rebuildPosition([
        { ...sell, sequence: 1n },
        { ...buy, sequence: 2n }
      ]).outcome,
      'negative-amount'
    );
    assert.equal(
      rebuildPosition([
        { ...sell, sequence: 2n },
        { ...buy, sequence: 1n }
      ]).outcome,
      'rebuilt'
    );
    assert.equal(
      rebuildPosition([sell, { ...buy, sequence: 1n }]).outcome,
      'rebuilt'
    );
    assert.equal(
      rebuildPosition([buy, { ...sell, sequence: 1n }]).outcome,
      'negative-amount'
    );
  });

  it('refuses a SELL executed before the BUY that would cover it', () => {
    const ledger = [
      ledgerEntry({
        type: 'BUY',
        quantity: '1',
        unitPrice: '10',
        executedAt: EXECUTED_LATER,
        sequence: 1n
      }),
      ledgerEntry({
        type: 'SELL',
        quantity: '1',
        unitPrice: '10',
        sequence: 2n
      })
    ];

    assert.deepEqual(rebuildPosition(ledger), { outcome: 'negative-amount' });
  });

  it('refuses a ledger in more than one currency', () => {
    const ledger = [
      ledgerEntry({
        type: 'BUY',
        quantity: '1',
        unitPrice: '10',
        sequence: 1n
      }),
      ledgerEntry({
        type: 'BUY',
        quantity: '1',
        unitPrice: '10',
        currency: 'USD',
        sequence: 2n
      })
    ];

    assert.deepEqual(rebuildPosition(ledger), { outcome: 'currency-mismatch' });
  });

  it('refuses a ledger passing through a position beyond the columns, even if it ends within them', () => {
    const ledger = [
      ledgerEntry({
        type: 'BUY',
        quantity: COLUMN_MAX,
        unitPrice: '1',
        sequence: 1n
      }),
      ledgerEntry({
        type: 'BUY',
        quantity: COLUMN_UNIT,
        unitPrice: '1',
        sequence: 2n
      }),
      ledgerEntry({ type: 'SELL', quantity: '1', unitPrice: '1', sequence: 3n })
    ];

    assert.deepEqual(rebuildPosition(ledger), { outcome: 'out-of-range' });
  });

  it('refuses a position whose invested value exceeds the columns while its other values fit', () => {
    const ledger = [
      ledgerEntry({
        type: 'BUY',
        quantity: '10000000000',
        unitPrice: '1',
        fees: '99999999990000000000'
      })
    ];

    assert.deepEqual(rebuildPosition(ledger), { outcome: 'out-of-range' });
  });

  it('adds a BONUS to the quantity and the cost at its attributed cost, which may be zero', () => {
    const bought = ledgerEntry({
      type: 'BUY',
      quantity: '10',
      unitPrice: '12',
      sequence: 1n
    });

    assert.deepEqual(
      rebuildPosition([
        bought,
        ledgerEntry({
          type: 'BONUS',
          quantity: '2',
          unitPrice: '0',
          sequence: 2n
        })
      ]),
      {
        outcome: 'rebuilt',
        position: { quantity: '12', averageCost: '10', investedValue: '120' }
      }
    );
    assert.deepEqual(
      rebuildPosition([
        bought,
        ledgerEntry({
          type: 'BONUS',
          quantity: '10',
          unitPrice: '6',
          sequence: 2n
        })
      ]),
      {
        outcome: 'rebuilt',
        position: { quantity: '20', averageCost: '9', investedValue: '180' }
      }
    );
  });

  it('leaves the quantity and the cost unchanged on income, whether or not anything is held', () => {
    const bought = ledgerEntry({
      type: 'BUY',
      quantity: '10',
      unitPrice: '10',
      executedAt: EXECUTED_LATER,
      sequence: 1n
    });

    for (const type of ['DIVIDEND', 'JCP', 'INTEREST'] as const) {
      const paidBeforeHolding = ledgerEntry({
        type,
        quantity: '5',
        unitPrice: '1',
        taxes: '0.75',
        sequence: 2n
      });
      const paidWhileHolding = ledgerEntry({
        type,
        quantity: '10',
        unitPrice: '1',
        fees: '1',
        executedAt: EXECUTED_LATER,
        sequence: 3n
      });

      assert.deepEqual(
        rebuildPosition([paidBeforeHolding]),
        {
          outcome: 'rebuilt',
          position: { quantity: '0', averageCost: '0', investedValue: '0' }
        },
        type
      );
      assert.deepEqual(
        rebuildPosition([bought, paidBeforeHolding, paidWhileHolding]),
        {
          outcome: 'rebuilt',
          position: { quantity: '10', averageCost: '10', investedValue: '100' }
        },
        type
      );
      assert.deepEqual(
        rebuildPosition([bought, { ...paidWhileHolding, currency: 'USD' }]),
        { outcome: 'currency-mismatch' },
        type
      );
    }
  });

  it('applies splits and reverse splits by multiplying quantity while preserving total cost', () => {
    const ledger = [
      ledgerEntry({
        type: 'BUY',
        quantity: '10',
        unitPrice: '100',
        sequence: 1n
      }),
      ledgerEntry({
        type: 'SPLIT',
        quantity: '2',
        unitPrice: '0',
        executedAt: EXECUTED_LATER,
        sequence: 2n
      })
    ];

    assert.deepEqual(rebuildPosition(ledger), {
      outcome: 'rebuilt',
      position: { quantity: '20', averageCost: '50', investedValue: '1000' }
    });

    const reverseSplit = [
      ...ledger,
      ledgerEntry({
        type: 'SPLIT',
        quantity: '0.1',
        unitPrice: '0',
        executedAt: EXECUTED_LATER,
        sequence: 3n
      })
    ];

    assert.deepEqual(rebuildPosition(reverseSplit), {
      outcome: 'rebuilt',
      position: { quantity: '2', averageCost: '500', investedValue: '1000' }
    });
  });

  it('floors reverse split quantities to whole shares and keeps cost basis when auction proceeds are zero', () => {
    const ledger = [
      ledgerEntry({
        type: 'BUY',
        quantity: '10',
        unitPrice: '10',
        sequence: 1n
      }),
      ledgerEntry({
        type: 'SPLIT',
        quantity: '0.333333333333333333',
        unitPrice: '0',
        executedAt: EXECUTED_LATER,
        sequence: 2n
      })
    ];

    assert.deepEqual(rebuildPosition(ledger), {
      outcome: 'rebuilt',
      position: {
        quantity: '3',
        averageCost: '33.333333333333333333',
        investedValue: '99.999999999999999999'
      }
    });
    assert.deepEqual(realizeProfitLoss(ledger), {
      outcome: 'realized',
      realizedProfitLoss: '0'
    });
  });

  it('allocates proportional cost to reverse split fractions and realizes P&L when auction proceeds are recorded', () => {
    const ledger = [
      ledgerEntry({
        type: 'BUY',
        quantity: '15',
        unitPrice: '10',
        sequence: 1n
      }),
      ledgerEntry({
        type: 'SPLIT',
        quantity: '0.1',
        unitPrice: '55',
        executedAt: EXECUTED_LATER,
        sequence: 2n
      })
    ];

    assert.deepEqual(rebuildPosition(ledger), {
      outcome: 'rebuilt',
      position: {
        quantity: '1',
        averageCost: '100',
        investedValue: '100'
      }
    });
    assert.deepEqual(realizeProfitLoss(ledger), {
      outcome: 'realized',
      realizedProfitLoss: '5'
    });
  });

  it('clears the position and realizes fraction P&L when a reverse split leaves zero whole shares', () => {
    const withProceeds = [
      ledgerEntry({
        type: 'BUY',
        quantity: '2',
        unitPrice: '10',
        sequence: 1n
      }),
      ledgerEntry({
        type: 'SPLIT',
        quantity: '0.1',
        unitPrice: '24',
        executedAt: EXECUTED_LATER,
        sequence: 2n
      })
    ];
    const withoutProceeds = [
      withProceeds[0],
      ledgerEntry({
        type: 'SPLIT',
        quantity: '0.1',
        unitPrice: '0',
        executedAt: EXECUTED_LATER,
        sequence: 2n
      })
    ];

    assert.deepEqual(rebuildPosition(withProceeds), {
      outcome: 'rebuilt',
      position: { quantity: '0', averageCost: '0', investedValue: '0' }
    });
    assert.deepEqual(realizeProfitLoss(withProceeds), {
      outcome: 'realized',
      realizedProfitLoss: '4'
    });

    assert.deepEqual(rebuildPosition(withoutProceeds), {
      outcome: 'rebuilt',
      position: { quantity: '0', averageCost: '0', investedValue: '0' }
    });
    assert.deepEqual(realizeProfitLoss(withoutProceeds), {
      outcome: 'realized',
      realizedProfitLoss: '-20'
    });
  });

  it('tracks custody transfers in with origin cost and transfers out without realizing profit or loss', () => {
    const ledger = [
      ledgerEntry({
        type: 'TRANSFER_IN',
        quantity: '10',
        unitPrice: '25',
        sequence: 1n
      }),
      ledgerEntry({
        type: 'TRANSFER_OUT',
        quantity: '4',
        unitPrice: '0',
        executedAt: EXECUTED_LATER,
        sequence: 2n
      })
    ];

    assert.deepEqual(rebuildPosition(ledger), {
      outcome: 'rebuilt',
      position: { quantity: '6', averageCost: '25', investedValue: '150' }
    });
    assert.deepEqual(realizeProfitLoss(ledger), {
      outcome: 'realized',
      realizedProfitLoss: '0'
    });
    assert.deepEqual(
      rebuildPosition([
        ledger[0],
        ledgerEntry({
          type: 'TRANSFER_OUT',
          quantity: '11',
          unitPrice: '0',
          executedAt: EXECUTED_LATER,
          sequence: 2n
        })
      ]),
      { outcome: 'negative-amount' }
    );
  });

  it('throws on a type the replay does not implement', () => {
    const ledger = [
      ledgerEntry({ type: 'ADJUSTMENT', quantity: '1', unitPrice: '10' })
    ];

    assert.throws(
      () => rebuildPosition(ledger),
      /does not implement ADJUSTMENT/
    );
  });
});

describe('realizeProfitLoss', () => {
  it('realizes each SELL at the average cost of the units it sells, in ledger order', () => {
    const ledger = [
      ledgerEntry({
        type: 'BUY',
        quantity: '10',
        unitPrice: '10',
        sequence: 1n
      }),
      ledgerEntry({
        type: 'SELL',
        quantity: '5',
        unitPrice: '12',
        fees: '1',
        sequence: 2n
      }),
      ledgerEntry({
        type: 'BUY',
        quantity: '5',
        unitPrice: '16',
        executedAt: EXECUTED_LATER,
        sequence: 3n
      }),
      ledgerEntry({
        type: 'SELL',
        quantity: '10',
        unitPrice: '11',
        executedAt: EXECUTED_LATER,
        sequence: 4n
      })
    ];

    for (const permutation of permutationsOf(ledger))
      assert.deepEqual(realizeProfitLoss(permutation), {
        outcome: 'realized',
        realizedProfitLoss: '-11'
      });
  });

  it('truncates each SELL towards zero at the column scale', () => {
    const ledger = [
      ledgerEntry({ type: 'BUY', quantity: '3', unitPrice: '1', fees: '1' }),
      ledgerEntry({
        type: 'SELL',
        quantity: '1',
        unitPrice: '2',
        executedAt: EXECUTED_LATER
      })
    ];

    assert.deepEqual(realizeProfitLoss(ledger), {
      outcome: 'realized',
      realizedProfitLoss: '0.666666666666666667'
    });
  });

  it('refuses a ledger the position cannot be rebuilt from', () => {
    assert.deepEqual(
      realizeProfitLoss([
        ledgerEntry({ type: 'SELL', quantity: '1', unitPrice: '10' })
      ]),
      { outcome: 'negative-amount' }
    );
  });
});

describe('locateLedgerRefusal', () => {
  it('is null for a ledger that replays', () => {
    assert.equal(
      locateLedgerRefusal([
        ledgerEntry({ type: 'BUY', quantity: '10', unitPrice: '10' }),
        ledgerEntry({
          type: 'SELL',
          quantity: '10',
          unitPrice: '12',
          executedAt: EXECUTED_LATER
        })
      ]),
      null
    );
  });

  it('returns the entry, of those given, a SELL exceeding the holding stops at', () => {
    const excess = {
      ...ledgerEntry({
        type: 'SELL',
        quantity: '11',
        unitPrice: '12',
        executedAt: EXECUTED_LATER
      }),
      label: 'excess'
    };
    const refusal = locateLedgerRefusal([
      excess,
      {
        ...ledgerEntry({ type: 'BUY', quantity: '10', unitPrice: '10' }),
        label: 'buy'
      }
    ]);

    assert.equal(refusal?.outcome, 'negative-amount');
    assert.equal(refusal.entry, excess);
  });

  it('returns the entry a position past the columns stops at', () => {
    const overflow = ledgerEntry({
      type: 'BUY',
      quantity: COLUMN_MAX,
      unitPrice: '2'
    });

    assert.deepEqual(locateLedgerRefusal([overflow]), {
      outcome: 'out-of-range',
      entry: overflow
    });
  });

  it('locates no entry for a ledger in more than one currency', () => {
    assert.deepEqual(
      locateLedgerRefusal([
        ledgerEntry({ type: 'BUY', quantity: '1', unitPrice: '1' }),
        ledgerEntry({
          type: 'BUY',
          quantity: '1',
          unitPrice: '1',
          currency: 'USD'
        })
      ]),
      { outcome: 'currency-mismatch', entry: null }
    );
  });
});
