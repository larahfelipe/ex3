import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  brazilianToday,
  businessDaysInMonth,
  countBrazilianBusinessDaysBetween,
  ipcaDailyBusinessDayFactor,
  isBrazilianBusinessDay,
  previousBrazilianBusinessDay
} from './BrazilianCalendar';
import { ValuationDecimal } from './PositionValuation';

const day = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

describe('BrazilianCalendar', () => {
  it('excludes weekends and ANBIMA fixed national holidays', () => {
    assert.equal(isBrazilianBusinessDay(day('2025-01-01')), false);
    assert.equal(isBrazilianBusinessDay(day('2025-01-02')), true);
    assert.equal(isBrazilianBusinessDay(day('2025-01-04')), false);
    assert.equal(isBrazilianBusinessDay(day('2025-01-05')), false);
    assert.equal(isBrazilianBusinessDay(day('2025-04-21')), false);
    assert.equal(isBrazilianBusinessDay(day('2025-05-01')), false);
    assert.equal(isBrazilianBusinessDay(day('2026-09-07')), false);
    assert.equal(isBrazilianBusinessDay(day('2026-10-12')), false);
    assert.equal(isBrazilianBusinessDay(day('2026-11-02')), false);
    assert.equal(isBrazilianBusinessDay(day('2024-11-15')), false);
    assert.equal(isBrazilianBusinessDay(day('2025-12-25')), false);
  });

  it('treats November 20 as a national holiday only from 2024 onward', () => {
    assert.equal(isBrazilianBusinessDay(day('2023-11-20')), true);
    assert.equal(isBrazilianBusinessDay(day('2024-11-20')), false);
    assert.equal(isBrazilianBusinessDay(day('2025-11-20')), false);
    assert.equal(isBrazilianBusinessDay(day('2026-11-20')), false);
  });

  it('excludes movable ANBIMA holidays derived from Easter', () => {
    // 2025 Easter is 2025-04-20.
    assert.equal(isBrazilianBusinessDay(day('2025-03-03')), false);
    assert.equal(isBrazilianBusinessDay(day('2025-03-04')), false);
    assert.equal(isBrazilianBusinessDay(day('2025-03-05')), true);
    assert.equal(isBrazilianBusinessDay(day('2025-04-18')), false);
    assert.equal(isBrazilianBusinessDay(day('2025-06-19')), false);

    // 2026 Easter is 2026-04-05.
    assert.equal(isBrazilianBusinessDay(day('2026-02-16')), false);
    assert.equal(isBrazilianBusinessDay(day('2026-02-17')), false);
    assert.equal(isBrazilianBusinessDay(day('2026-04-03')), false);
    assert.equal(isBrazilianBusinessDay(day('2026-06-04')), false);
  });

  it('counts exactly 252 business days between 2025-01-02 and 2026-01-02', () => {
    assert.equal(
      countBrazilianBusinessDaysBetween(day('2025-01-02'), day('2026-01-02')),
      252
    );
    assert.equal(
      countBrazilianBusinessDaysBetween(day('2025-01-02'), day('2025-01-02')),
      0
    );
    assert.equal(
      countBrazilianBusinessDaysBetween(day('2025-01-05'), day('2025-01-02')),
      0
    );
  });

  it('steps back across weekends and consecutive holidays for previousBrazilianBusinessDay', () => {
    assert.equal(
      previousBrazilianBusinessDay(day('2025-03-05')).toISOString(),
      '2025-02-28T00:00:00.000Z'
    );
    assert.equal(
      previousBrazilianBusinessDay(day('2025-04-22')).toISOString(),
      '2025-04-17T00:00:00.000Z'
    );
    assert.equal(
      previousBrazilianBusinessDay(day('2026-01-02')).toISOString(),
      '2025-12-31T00:00:00.000Z'
    );
  });

  it('counts business days per month excluding ANBIMA holidays and pro-rates monthly IPCA evenly', () => {
    // March 2025 has 21 weekdays minus 2 Carnaval days = 19 business days.
    assert.equal(businessDaysInMonth(2025, 2), 19);
    // January 2026 has 22 weekdays minus Jan 1 = 21 business days.
    assert.equal(businessDaysInMonth(2026, 0), 21);

    const factor = ipcaDailyBusinessDayFactor(
      new ValuationDecimal('0.6'),
      2025,
      2
    );
    const compounded = factor.pow(19).toNumber();

    assert.ok(Math.abs(compounded - 1.006) < 1e-12);
  });

  it('resolves brazilianToday in America/Sao_Paulo across UTC midnight', () => {
    assert.equal(
      brazilianToday(new Date('2026-12-04T02:46:00.000Z')).toISOString(),
      '2026-12-03T00:00:00.000Z'
    );
    assert.equal(
      brazilianToday(new Date('2026-12-04T03:05:00.000Z')).toISOString(),
      '2026-12-04T00:00:00.000Z'
    );
  });
});
