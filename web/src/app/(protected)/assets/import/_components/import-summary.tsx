import { useId, type FC } from 'react';

import { Loader2 } from 'lucide-react';
import { useTranslations } from 'use-intl';

import type { ImportPreview } from '@/app/api/v1/transaction-imports';
import { Metric } from '@/components/financial';
import { InfoNote } from '@/components/info-note';
import { SectionHeader } from '@/components/section-header';
import { Button, Card, CardContent } from '@/components/ui';
import { useFormat } from '@/i18n/format';
import { countGroupsOf, type ImportCountGroup } from '@/lib/transaction-import';
import { cn } from '@/lib/utils';

type ImportSummaryProps = Record<'preview', ImportPreview> &
  Record<'selectedCount', number>;

type ImportConfirmBarProps = Record<'selectedCount', number> &
  Record<'isReplanning' | 'isImporting', boolean> &
  Partial<Record<'hasPlanError', boolean>> &
  Record<'error', string | null> &
  Record<'onConfirm', VoidFunction>;

const COUNT_GROUPS: ReadonlyArray<ImportCountGroup> = [
  'ready',
  'toReview',
  'alreadyImported',
  'notImportable',
  'ignored'
];

const COUNT_TONES: Partial<Record<ImportCountGroup, string>> = {
  ready: 'text-positive',
  toReview: 'text-warning',
  notImportable: 'text-negative'
};

export const ImportSummary: FC<ImportSummaryProps> = ({
  preview,
  selectedCount
}) => {
  const t = useTranslations('imports');
  const { formatList } = useFormat();
  const headingId = useId();
  const groups = countGroupsOf(preview.counts);

  return (
    <section aria-labelledby={headingId} className="min-w-0">
      <Card frame="open">
        <SectionHeader
          id={headingId}
          title={t('summary.title')}
          description={t('summary.recognized', {
            formats: formatList(
              preview.file.formats.map((format) => t(`formats.${format}`))
            )
          })}
        />

        <CardContent>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-4 sm:grid-cols-3 lg:grid-cols-6 xl:gap-x-6">
            <Metric
              label={t('summary.selected')}
              valueClassName="text-2xl font-semibold tabular-nums"
            >
              {selectedCount}
            </Metric>

            {COUNT_GROUPS.map((group) => (
              <Metric
                key={group}
                label={t(`summary.${group}`)}
                valueClassName={cn(
                  'text-2xl font-semibold tabular-nums',
                  groups[group] > 0
                    ? COUNT_TONES[group]
                    : 'text-muted-foreground'
                )}
              >
                {groups[group]}
              </Metric>
            ))}
          </dl>

          {preview.file.formats.includes('b3-movements') && (
            <InfoNote className="mt-5">{t('summary.settlementDates')}</InfoNote>
          )}

          <InfoNote className="mt-4 sm:hidden">{t('confirm.note')}</InfoNote>
        </CardContent>
      </Card>
    </section>
  );
};

export const ImportConfirmBar: FC<ImportConfirmBarProps> = ({
  selectedCount,
  isReplanning,
  isImporting,
  hasPlanError = false,
  error,
  onConfirm
}) => {
  const t = useTranslations('imports');
  const isBlocked =
    isReplanning || isImporting || (!hasPlanError && selectedCount === 0);
  const hasStatus = isReplanning || error !== null;

  return (
    <div className="sticky bottom-[calc(var(--navigation-bar)+env(safe-area-inset-bottom,0px)+0.75rem)] z-20 sm:bottom-4">
      <Card className="border-primary/30 shadow-lg">
        <CardContent
          className={cn(
            'flex flex-col pt-4 sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:pt-5',
            hasStatus && 'gap-3'
          )}
        >
          <div className="min-w-0 space-y-1">
            <InfoNote className="max-sm:hidden">{t('confirm.note')}</InfoNote>

            <p
              aria-live="polite"
              className={cn('text-sm', !hasStatus && 'sr-only')}
            >
              {isReplanning && (
                <span className="text-muted-foreground">
                  {t('summary.replanning')}
                </span>
              )}

              {!isReplanning && error !== null && (
                <span role="alert" className="text-negative">
                  {error}
                </span>
              )}
            </p>
          </div>

          <Button
            className="shrink-0 gap-2 max-sm:w-full"
            aria-disabled={isBlocked}
            onClick={() => {
              if (!isBlocked) onConfirm();
            }}
          >
            {(isReplanning || isImporting) && (
              <Loader2 aria-hidden="true" className="size-4 animate-spin" />
            )}

            {isImporting
              ? t('confirm.importing')
              : isReplanning
                ? t('confirm.pending')
                : hasPlanError
                  ? t('confirm.retryPreview')
                  : t('confirm.submit', { count: selectedCount })}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
};
