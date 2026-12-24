import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { CalendarDayFigures } from '@/app/api/v1/finances';
import { renderWithIntl, textOf } from '@/test/intl';

import { DayCell } from './calendar-view';

const DAY = '2026-12-24';

const figuresWith = (
  counts: Pick<CalendarDayFigures, 'count' | 'paidCount' | 'overdueCount'>
): CalendarDayFigures => ({
  date: DAY,
  ...counts,
  totals: [{ amount: '300', currency: 'BRL', outstanding: '300' }]
});

const renderDay = (figures: CalendarDayFigures | undefined) => {
  const markup = renderWithIntl(
    <table>
      <tbody>
        <tr>
          <DayCell
            day={DAY}
            figures={figures}
            isSelected={false}
            isToday={false}
            onSelect={() => undefined}
          />
        </tr>
      </tbody>
    </table>
  );
  const button = /<button[^>]*>[\s\S]*?<\/button>/.exec(markup)?.[0] ?? '';

  return {
    markup,
    button,
    name: /aria-label="([^"]*)"/.exec(button)?.[1],
    outside: markup.replace(button, '')
  };
};

describe('a day of the bills calendar', () => {
  it('shows only its number inside the button, which its name begins the date with', () => {
    const { button, name, outside } = renderDay(
      figuresWith({ count: 3, paidCount: 0, overdueCount: 1 })
    );

    assert.equal(textOf(button), '24');
    assert.equal(
      name,
      'quinta-feira, 24 de dezembro de 2026: 1 conta vencida e 2 a vencer'
    );
    assert.match(outside, /<div aria-hidden="true"/);
    assert.ok(textOf(outside).includes('1vencida'));
    assert.ok(textOf(outside).includes('2a vencer'));
  });

  it('draws no counts over a day with no bills', () => {
    const { button, name, outside } = renderDay(undefined);

    assert.equal(textOf(button), '24');
    assert.equal(name, 'quinta-feira, 24 de dezembro de 2026: nada vence');
    assert.doesNotMatch(outside, /aria-hidden/);
  });
});
