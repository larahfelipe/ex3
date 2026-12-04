import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { DecimalString } from '@/types';

import {
  isTargetPercent,
  percentOfShare,
  percentUnitsOf,
  shareOfPercent,
  shareOfPercentUnits,
  WHOLE_PERCENT_UNITS
} from './allocation-targets';

const decimal = (value: string) => value as DecimalString;

describe('percentOfShare', () => {
  it('writes a fraction as a percentage without trailing zeros', () => {
    assert.equal(percentOfShare(decimal('0.3333')), '33.33');
    assert.equal(percentOfShare(decimal('0.5')), '50');
    assert.equal(percentOfShare(decimal('0.05')), '5');
    assert.equal(percentOfShare(decimal('1')), '100');
  });
});

describe('shareOfPercent', () => {
  it('writes a percentage as the fraction the API stores, exactly', () => {
    assert.equal(shareOfPercent(decimal('33.33')), '0.3333');
    assert.equal(shareOfPercent(decimal('50')), '0.5');
    assert.equal(shareOfPercent(decimal('0.01')), '0.0001');
    assert.equal(shareOfPercent(decimal('100')), '1');
  });
});

describe('percentUnitsOf', () => {
  it('adds percentages in hundredths of a point, so a plan of 100% is whole', () => {
    const total = ['33.33', '33.33', '33.34'].reduce(
      (sum, percent) => sum + percentUnitsOf(decimal(percent)),
      0n
    );

    assert.equal(total, WHOLE_PERCENT_UNITS);
    assert.equal(shareOfPercentUnits(total), '1');
    assert.equal(shareOfPercentUnits(1050n), '0.105');
    assert.equal(shareOfPercentUnits(0n), '0');
  });
});

describe('isTargetPercent', () => {
  it('accepts a percentage above 0 and at most 100 with up to 2 decimals', () => {
    assert.equal(isTargetPercent('0.01'), true);
    assert.equal(isTargetPercent('33.33'), true);
    assert.equal(isTargetPercent('100'), true);
    assert.equal(isTargetPercent('100.00'), true);
  });

  it('refuses 0, more than 100, more than 2 decimals and signed numbers', () => {
    assert.equal(isTargetPercent('0'), false);
    assert.equal(isTargetPercent('0.00'), false);
    assert.equal(isTargetPercent('100.01'), false);
    assert.equal(isTargetPercent('33.333'), false);
    assert.equal(isTargetPercent('-5'), false);
    assert.equal(isTargetPercent(''), false);
  });
});
