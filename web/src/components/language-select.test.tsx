import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { useTranslations } from 'use-intl';

import type { Locale } from '@/i18n/config';
import { useFormat } from '@/i18n/format';
import { MESSAGES } from '@/i18n/messages';
import { LocaleProvider, type LocaleSwitch } from '@/providers/locale-provider';
import { nbsp, renderWithIntl, textOf } from '@/test/intl';
import { localeSwitchOf, withLocaleSwitch } from '@/test/locale-switch';
import { withRouter } from '@/test/router';

import { LanguageSelect } from './language-select';
import { CurrencyAmountInput } from './money-input';

const selectIn = (localeSwitch: LocaleSwitch, node: ReactNode) =>
  renderWithIntl(
    <QueryClientProvider client={new QueryClient()}>
      {withLocaleSwitch(node, localeSwitch)}
    </QueryClientProvider>,
    localeSwitch.locale
  );

const shownLocalesOf = (markup: string) =>
  [
    ...markup.matchAll(
      /role="combobox"[^>]*>(?:<[^>]+>)*?<span lang="([\w-]+)"/g
    )
  ].map(([, locale]) => locale);

describe('language select', () => {
  it('names the current language in its own words, marked with its lang', () => {
    const markup = selectIn(
      localeSwitchOf('pt-BR'),
      <LanguageSelect id="language" aria-describedby="language-hint" />
    );

    assert.match(markup, /role="combobox"/);
    assert.match(markup, /id="language"/);
    assert.match(markup, /aria-describedby="language-hint"/);
    assert.match(markup, /aria-busy="false"/);
    assert.match(markup, /<span lang="pt-BR">Português \(Brasil\)<\/span>/);
  });

  it('names English in English, whatever language is around it', () => {
    const markup = selectIn(localeSwitchOf('en-US'), <LanguageSelect />);

    assert.match(
      markup,
      /<span lang="en-US">English \(United States\)<\/span>/
    );
  });

  it('shows the language picked while its catalog loads, marked busy', () => {
    const markup = selectIn(
      localeSwitchOf('pt-BR', 'en-US'),
      <LanguageSelect />
    );

    assert.deepEqual(shownLocalesOf(markup), ['en-US']);
    assert.match(markup, /aria-busy="true"/);
    assert.match(markup, /animate-spin/);
  });
});

const Formatted = () => {
  const t = useTranslations('common.actions');
  const { formatMoney, formatCalendarDay } = useFormat();

  return (
    <p>
      {[
        t('cancel'),
        formatMoney('1234.5', 'BRL'),
        formatCalendarDay('2026-10-28')
      ].join('\u00a0· ')}
    </p>
  );
};

const appIn = (locale: Locale) =>
  renderToStaticMarkup(
    withRouter(
      <LocaleProvider locale={locale} messages={MESSAGES[locale]}>
        <QueryClientProvider client={new QueryClient()}>
          <LanguageSelect />

          <Formatted />

          <CurrencyAmountInput
            value="1234.5"
            currency="BRL"
            decimals={2}
            onValueChange={() => undefined}
            onRejectedPaste={() => undefined}
          />
        </QueryClientProvider>
      </LocaleProvider>
    )
  );

describe('locale provider', () => {
  it('renders the selector, the text and the formats in one language', () => {
    const portuguese = appIn('pt-BR');
    const english = appIn('en-US');

    assert.deepEqual(shownLocalesOf(portuguese), ['pt-BR']);
    assert.ok(
      textOf(portuguese).includes(
        `Cancelar\u00a0· ${nbsp('R$ 1.234,50')}\u00a0· 28/10/2026`
      )
    );
    assert.match(portuguese, /value="1\.234,50"/);

    assert.deepEqual(shownLocalesOf(english), ['en-US']);
    assert.ok(
      textOf(english).includes('Cancel\u00a0· R$1,234.50\u00a0· 10/28/2026')
    );
    assert.match(english, /value="1,234\.50"/);
  });
});
