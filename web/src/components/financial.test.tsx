import type { FC } from 'react';

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { useFormat } from '@/i18n/format';
import { PrivacyProvider, PRIVATE_MASK } from '@/providers/privacy-provider';
import { nbsp, renderWithIntl, textOf } from '@/test/intl';

import { Metric, Money, Price, ProfitLoss, Trend } from './financial';

const FormatProbe: FC = () => {
  const { formatMoney, formatCompactMoney, formatPercent, formatPublicMoney } =
    useFormat();

  return (
    <output>
      {[
        formatMoney('1250.50', 'BRL'),
        formatCompactMoney('1250000', 'BRL'),
        formatPercent('0.125'),
        formatPublicMoney('42.10', 'BRL')
      ].join('|')}
    </output>
  );
};

const SAMPLE_METRIC_VALUE = '100';

describe('a change', () => {
  it('leads a gain with a rising arrow, hidden from assistive technology, in the gain’s tone', () => {
    const markup = renderWithIntl(
      <ProfitLoss value="245.5" percent="0.0139" currency="BRL" />
    );

    assert.match(
      markup,
      /^<span class="[^"]*text-positive"><span class="whitespace-nowrap"><svg [^>]*class="lucide lucide-trending-up [^"]*size-\[0\.8em\][^"]*" aria-hidden="true">/
    );
    assert.equal(textOf(markup), `${nbsp('+R$ 245,50')}+1,39%`);
  });

  it('leads a loss with a falling arrow and a flat result with none', () => {
    assert.match(
      renderWithIntl(<Trend value="-0.0085" />),
      /^<span class="whitespace-nowrap text-negative"><svg [^>]*class="lucide lucide-trending-down /
    );
    assert.equal(
      renderWithIntl(<Trend value="0" />),
      '<span class="whitespace-nowrap text-muted-foreground">0%</span>'
    );
    assert.equal(
      renderWithIntl(
        <ProfitLoss value="0" percent="0" currency="BRL" />
      ).includes('<svg'),
      false
    );
  });

  it('leaves the arrow out where the cell has no room for it', () => {
    assert.equal(
      renderWithIntl(<Trend value="0.0534" hasArrow={false} />),
      '<span class="whitespace-nowrap text-positive">+5,34%</span>'
    );
  });

  it('preserves significant digits for small unit day changes instead of rounding to zero', () => {
    const markup = renderWithIntl(
      <ProfitLoss unit value="0.0004053" percent="0.0004" currency="BRL" />
    );

    assert.equal(textOf(markup), `${nbsp('+R$ 0,00041')}+0,04%`);
    assert.doesNotMatch(textOf(markup), /R\$\s*0,00$/);
  });
});

describe('financial display with privacy mode', () => {
  it('shows monetary amounts normally when privacy mode is off', () => {
    const markup = renderWithIntl(
      <PrivacyProvider>
        <Money value="1250.50" currency="BRL" />
      </PrivacyProvider>
    );

    assert.equal(textOf(markup), nbsp('R$ 1.250,50'));
  });

  it('masks Money values when privacy mode is active and preserves a screen-reader label', () => {
    const markup = renderWithIntl(
      <PrivacyProvider initialPrivate>
        <Money value="1250.50" currency="BRL" />
      </PrivacyProvider>
    );
    const text = textOf(markup);

    assert.match(text, new RegExp(`^${PRIVATE_MASK}`));
    assert.match(
      markup,
      /class="sr-only">Valor oculto pelo modo de privacidade/
    );
    assert.doesNotMatch(text, /1\.250/);
  });

  it('masks the monetary part of ProfitLoss while keeping the percentage visible', () => {
    const markup = renderWithIntl(
      <PrivacyProvider initialPrivate>
        <ProfitLoss value="500.00" percent="0.125" currency="BRL" />
      </PrivacyProvider>
    );
    const text = textOf(markup);

    assert.match(text, new RegExp(PRIVATE_MASK));
    assert.match(text, /\+12,5%/);
    assert.doesNotMatch(text, /500/);
  });

  it('keeps unit ProfitLoss quote changes visible under privacy mode', () => {
    const markup = renderWithIntl(
      <PrivacyProvider initialPrivate>
        <ProfitLoss unit value="0.0004053" percent="0.0004" currency="BRL" />
      </PrivacyProvider>
    );
    const text = textOf(markup);

    assert.equal(text, `${nbsp('+R$ 0,00041')}+0,04%`);
    assert.doesNotMatch(text, new RegExp(PRIVATE_MASK));
  });

  it('masks useFormat money helpers in privacy mode while keeping percentages and public money visible', () => {
    const privateOutput = textOf(
      renderWithIntl(
        <PrivacyProvider initialPrivate>
          <FormatProbe />
        </PrivacyProvider>
      )
    );
    const [money, compactMoney, percent, publicMoney] =
      privateOutput.split('|');

    assert.equal(money, PRIVATE_MASK);
    assert.equal(compactMoney, PRIVATE_MASK);
    assert.equal(percent, '12,5%');
    assert.equal(publicMoney, nbsp('R$ 42,10'));

    const publicOutput = textOf(
      renderWithIntl(
        <PrivacyProvider>
          <FormatProbe />
        </PrivacyProvider>
      )
    );
    const [shownMoney, shownCompact, shownPercent, shownPublic] =
      publicOutput.split('|');

    assert.equal(shownMoney, nbsp('R$ 1.250,50'));
    assert.notEqual(shownCompact, PRIVATE_MASK);
    assert.equal(shownPercent, '12,5%');
    assert.equal(shownPublic, nbsp('R$ 42,10'));
  });

  it('masks sensitive Price values when privacy mode is active while keeping market quotes visible', () => {
    const sensitiveMarkup = renderWithIntl(
      <PrivacyProvider initialPrivate>
        <Price sensitive value="38.50" currency="BRL" />
      </PrivacyProvider>
    );
    const sensitiveText = textOf(sensitiveMarkup);

    assert.match(sensitiveText, new RegExp(`^${PRIVATE_MASK}`));
    assert.match(
      sensitiveMarkup,
      /class="sr-only">Valor oculto pelo modo de privacidade/
    );
    assert.doesNotMatch(sensitiveText, /38,50/);

    const quoteMarkup = renderWithIntl(
      <PrivacyProvider initialPrivate>
        <Price value="42.10" currency="BRL" />
      </PrivacyProvider>
    );
    const quoteText = textOf(quoteMarkup);

    assert.equal(quoteText, nbsp('R$ 42,10'));
    assert.doesNotMatch(quoteText, new RegExp(PRIVATE_MASK));

    const exactQuoteMarkup = renderWithIntl(
      <PrivacyProvider initialPrivate>
        <Price exact value="42.10" currency="BRL" />
      </PrivacyProvider>
    );

    assert.equal(textOf(exactQuoteMarkup), nbsp('R$ 42,10'));
  });
});

describe('Metric', () => {
  it('renders dt and dd elements by default inside description lists', () => {
    const markup = renderWithIntl(
      <dl>
        <Metric label="Total">
          <span>{SAMPLE_METRIC_VALUE}</span>
        </Metric>
      </dl>
    );

    assert.match(markup, /<dt[^>]*>Total<\/dt>/);
    assert.match(markup, /<dd[^>]*><span>100<\/span><\/dd>/);
  });

  it('renders p and div elements without dt or dd when as="div" is passed', () => {
    const markup = renderWithIntl(
      <Metric as="div" label="Total">
        <span>{SAMPLE_METRIC_VALUE}</span>
      </Metric>
    );

    assert.doesNotMatch(markup, /<dt\b/);
    assert.doesNotMatch(markup, /<dd\b/);
    assert.match(markup, /<p[^>]*>Total<\/p>/);
    assert.match(markup, /<div[^>]*><span>100<\/span><\/div>/);
  });

  it('keeps the info button on the line of the last word, with the label read unchanged', () => {
    const markup = renderWithIntl(
      <dl>
        <Metric label="Volatilidade anualizada" info="Desvio-padrão">
          <span>{SAMPLE_METRIC_VALUE}</span>
        </Metric>
      </dl>
    );
    const [label] = /<dt[^>]*>.*<\/dt>/.exec(markup) ?? [''];

    assert.match(
      label,
      /^<dt[^>]*>Volatilidade <span class="whitespace-nowrap">anualizada<span[^>]*><button[^>]*aria-label="Sobre: Volatilidade anualizada"/
    );
    assert.equal(textOf(label), 'Volatilidade anualizada');
  });

  it('keeps a one-word label whole beside its info button', () => {
    const markup = renderWithIntl(
      <dl>
        <Metric label="Total" info="Soma">
          <span>{SAMPLE_METRIC_VALUE}</span>
        </Metric>
      </dl>
    );

    assert.match(markup, /<dt[^>]*><span class="whitespace-nowrap">Total<span/);
  });
});
