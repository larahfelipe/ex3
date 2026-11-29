import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { nbsp, renderWithIntl, textOf } from '@/test/intl';

import { ContributionResult } from './contribution-split-dialog';

describe('contribution split', () => {
  it('lists each class from the largest amount down, with its target, the amount and the share after it', () => {
    const text = textOf(
      renderWithIntl(
        <ContributionResult
          split={{
            baseCurrency: 'BRL',
            amount: '2000',
            totalValue: '6500',
            totalValueAfter: '8500',
            byType: [
              {
                type: 'BOND',
                target: '0.2',
                marketValue: '0',
                contribution: '971.43',
                marketValueAfter: '971.43',
                allocationAfter: '0.114285882352941176'
              },
              {
                type: 'ETF',
                target: '0',
                marketValue: '1500',
                contribution: '0',
                marketValueAfter: '1500',
                allocationAfter: '0.176470588235294117'
              },
              {
                type: 'REIT',
                target: '0.3',
                marketValue: '1000',
                contribution: '885.71',
                marketValueAfter: '1885.71',
                allocationAfter: '0.221848235294117647'
              },
              {
                type: 'STOCK',
                target: '0.5',
                marketValue: '4000',
                contribution: '142.86',
                marketValueAfter: '4142.86',
                allocationAfter: '0.487395294117647058'
              }
            ]
          }}
        />
      )
    );

    assert.ok(text.includes(`Divisão de ${nbsp('R$ 2.000,00')} por classe`));
    assert.ok(
      text.includes(
        [
          `Renda fixaMeta 20%${nbsp('R$ 971,43')}11,43%`,
          `Fundos imobiliáriosMeta 30%${nbsp('R$ 885,71')}22,18%`,
          `AçõesMeta 50%${nbsp('R$ 142,86')}48,74%`,
          `ETFsMeta 0%${nbsp('R$ 0,00')}17,65%`
        ].join('')
      )
    );
    assert.ok(
      text.includes(
        `Valor da carteira depois do aporte: ${nbsp('R$ 8.500,00')}`
      )
    );
  });

  it('shows no amounts while a position has no price', () => {
    const text = textOf(
      renderWithIntl(
        <ContributionResult
          split={{
            baseCurrency: 'BRL',
            amount: '2000',
            byType: [
              { type: 'BOND', target: '0.4', marketValue: '0' },
              { type: 'STOCK', target: '0.6' }
            ]
          }}
        />
      )
    );

    assert.ok(
      text.includes('A divisão aparece quando todas as posições têm preço')
    );
    assert.ok(!text.includes('R$'));
    assert.ok(!text.includes('Renda fixa'));
  });
});
