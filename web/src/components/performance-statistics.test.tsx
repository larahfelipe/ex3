import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { PerformanceStatistics as Statistics } from '@/app/api/v1/portfolio';
import { renderWithIntl, textOf } from '@/test/intl';

import { PerformanceStatistics } from './performance-statistics';

const FULL: Statistics = {
  drawdown: {
    max: '-0.2',
    current: '-0.05',
    peakOn: '2025-03-10T00:00:00.000Z',
    troughOn: '2025-04-07T00:00:00.000Z',
    recoveredOn: '2025-09-01T00:00:00.000Z'
  },
  annualizedTwr: {
    since: '2024-12-02T00:00:00.000Z',
    days: 730,
    annualized: '0.1'
  },
  moneyWeighted: {
    since: '2024-12-02T00:00:00.000Z',
    days: 730,
    periodReturn: '0.21',
    annualized: '0.1'
  },
  volatility: { annualized: '0.18', observations: 480 }
};

const renderStatistics = (
  statistics: Statistics,
  isMoneyWeightedOmitted = false
) =>
  textOf(
    renderWithIntl(
      <PerformanceStatistics
        statistics={statistics}
        isMoneyWeightedOmitted={isMoneyWeightedOmitted}
      />
    )
  );

describe('performance statistics', () => {
  it('shows every figure the period supports, with its dates', () => {
    const text = renderStatistics(FULL);

    assert.match(text, /Retorno ponderado pelo dinheiro\+21%10% ao ano/);
    assert.match(text, /Rentabilidade anualizada\+10%/);
    assert.match(
      text,
      /Maior queda-20%de 10\/03\/2025 a 07\/04\/2025, recuperada em 01\/09\/2025/
    );
    assert.match(text, /Abaixo do pico-5%/);
    assert.match(text, /Volatilidade anualizada18%/);
    assert.doesNotMatch(text, /IPCA/);
  });

  it('leaves out what the period cannot support and says when a drop has not recovered', () => {
    const text = renderStatistics({
      drawdown: {
        max: '-0.1',
        current: '-0.1',
        peakOn: '2026-11-02T00:00:00.000Z',
        troughOn: '2026-11-20T00:00:00.000Z'
      },
      moneyWeighted: {
        since: '2026-11-02T00:00:00.000Z',
        days: 28,
        periodReturn: '-0.08'
      }
    });

    assert.match(text, /Retorno ponderado pelo dinheiro-8%Maior queda-10%/);
    assert.match(text, /ainda não recuperada/);
    assert.doesNotMatch(text, /ao ano|Rentabilidade anualizada|Volatilidade/);
  });

  it('shows no drop dates when the period never fell', () => {
    const text = renderStatistics({ drawdown: { max: '0', current: '0' } });

    assert.match(text, /Maior queda0%Abaixo do pico0%/);
    assert.doesNotMatch(text, /recuperada|Retorno ponderado/);
  });

  it('explains why the money-weighted return is missing from the real return', () => {
    const text = renderStatistics(
      {
        drawdown: FULL.drawdown,
        annualizedTwr: FULL.annualizedTwr,
        volatility: FULL.volatility
      },
      true
    );

    assert.doesNotMatch(text, /Retorno ponderado pelo dinheiro\+/);
    assert.match(
      text,
      /O retorno ponderado pelo dinheiro só aparece sem o desconto do IPCA\./
    );
  });

  it('reads in English', () => {
    const text = textOf(
      renderWithIntl(
        <PerformanceStatistics
          statistics={FULL}
          isMoneyWeightedOmitted={false}
        />,
        'en-US'
      )
    );

    assert.match(text, /Money-weighted return\+21%10% a year/);
    assert.match(
      text,
      /Largest drop-20%03\/10\/2025 to 04\/07\/2025, recovered on 09\/01\/2025/
    );
  });
});
