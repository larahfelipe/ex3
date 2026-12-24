import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { ConsolidatedPortfolioSlice } from '@/app/api/v1/portfolio';
import { renderWithIntl, textOf } from '@/test/intl';
import { withRouter } from '@/test/router';

import { PortfolioSlicesTable } from './portfolio-slices-table';

const SLICE: ConsolidatedPortfolioSlice = {
  id: 'portfolio-1',
  name: 'Longo prazo',
  baseCurrency: 'BRL',
  color: null,
  heldPositionCount: 3,
  totalValue: '1000',
  investedValue: '800',
  profitLoss: '200',
  profitLossPercent: '0.25',
  allocation: '0.4'
};

const COLUMNS = {
  portfolio: 'Carteira',
  share: 'Participação',
  value: 'Valor',
  profitLoss: 'Resultado'
};

const render = (slice: ConsolidatedPortfolioSlice) =>
  renderWithIntl(
    withRouter(
      <PortfolioSlicesTable
        label="Por carteira"
        slices={[slice]}
        currency="BRL"
        columns={COLUMNS}
      />
    )
  );

const cellsOf = (markup: string) => {
  const [, rowHeader = ''] =
    /<th[^>]*scope="row"[^>]*>(.*?)<\/th>/.exec(markup) ?? [];
  const cells = [...markup.matchAll(/<td([^>]*)>(.*?)<\/td>/g)].map(
    ([, attributes = '', content = '']) => ({ attributes, content })
  );

  return { rowHeader, cells };
};

describe('PortfolioSlicesTable', () => {
  it('keeps every amount in the value column below sm, the share under the name', () => {
    const { rowHeader, cells } = cellsOf(render(SLICE));
    const valueCell = cells.find(
      ({ attributes }) => !attributes.includes('max-sm:hidden')
    );

    assert.doesNotMatch(rowHeader, /R\$/);
    assert.ok(textOf(rowHeader).endsWith('BRL\u00a0· 3 posições\u00a0· 40%'));
    assert.match(
      valueCell?.content ?? '',
      /R\$\s1\.000,00<\/span><span class="text-xs sm:hidden">.*\+R\$\s200,00.*\+25%/
    );
    assert.deepEqual(
      cells
        .filter(({ attributes }) => attributes.includes('max-sm:hidden'))
        .map(({ content }) => textOf(content)),
      ['40%', '+R$\u00a0200,00+25%']
    );
  });

  it('leaves the share out of the name when the portfolio has none', () => {
    const { rowHeader } = cellsOf(render({ ...SLICE, allocation: undefined }));

    assert.ok(textOf(rowHeader).endsWith('BRL\u00a0· 3 posições'));
  });
});
