import type { FixedIncomeCurveStatus } from '@/app/api/v1/assets';
import type { Format } from '@/i18n/format';
import type { Translator } from '@/i18n/translator';

export const curveStatusNoticesOf = (
  status: FixedIncomeCurveStatus | undefined,
  t: Translator<'investments.asset.fixedIncome.curveStatus'>,
  {
    formatCalendarDay,
    formatCalendarMonth
  }: Pick<Format, 'formatCalendarDay' | 'formatCalendarMonth'>
): Array<string> => {
  if (status === undefined) return [];

  const notices: Array<string> = [];

  if (status.isPartial) {
    const formattedDate = status.lastIndexDate
      ? formatCalendarDay(status.lastIndexDate)
      : null;

    notices.push(
      formattedDate !== null
        ? t('partialWithDate', { date: formattedDate })
        : t('partialUnavailable')
    );
  }

  if (status.isEstimated) {
    const formattedMonth = status.lastIndexDate
      ? formatCalendarMonth(status.lastIndexDate.slice(0, 7))
      : null;

    notices.push(
      formattedMonth !== null
        ? t('estimatedWithMonth', { month: formattedMonth })
        : t('estimated')
    );
  }

  return notices;
};
