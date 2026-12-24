import { useId, useState, type DragEvent, type FC } from 'react';

import { FileSpreadsheet, Loader2, Upload } from 'lucide-react';
import { useTranslations } from 'use-intl';

import type { ImportFilePayload } from '@/app/api/v1/transaction-imports';
import { LIST_SEPARATOR, TRANSACTION_IMPORT } from '@/common/constants';
import { InfoNote } from '@/components/info-note';
import { SectionHeader } from '@/components/section-header';
import { Button, Card, CardContent } from '@/components/ui';
import { useFormat } from '@/i18n/format';
import {
  base64Of,
  importFileRefusalOf,
  type ImportFileRefusal
} from '@/lib/transaction-import';
import { cn } from '@/lib/utils';

export type ChosenImportFile = ImportFilePayload & Record<'size', number>;

type ImportFileCardProps = Record<'isReading', boolean> &
  Record<'file', ChosenImportFile | null> &
  Record<'error', string | null> &
  Record<'onFileChosen', (file: ChosenImportFile) => void> &
  Partial<Record<'isLocked', boolean>> &
  Partial<Record<'onReset', VoidFunction>>;

const ACCEPTED_TYPES = [
  ...TRANSACTION_IMPORT.Extensions,
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'text/csv'
].join(',');

type LocalRefusal = ImportFileRefusal | 'read-failed';

export const ImportFileCard: FC<ImportFileCardProps> = ({
  isReading,
  isLocked = false,
  file,
  error,
  onFileChosen,
  onReset
}) => {
  const t = useTranslations('imports.file');
  const { formatFileSize } = useFormat();
  const headingId = useId();
  const inputId = useId();
  const statusId = useId();
  const [isDragging, setIsDragging] = useState(false);
  const [refusal, setRefusal] = useState<
    (Record<'reason', LocalRefusal> & Record<'size', number>) | null
  >(null);
  const isBusy = isReading || isLocked;

  const chooseFile = async (chosen: File | undefined) => {
    if (chosen === undefined || isBusy) return;

    const reason = importFileRefusalOf(chosen);

    if (reason !== null) {
      setRefusal({ reason, size: chosen.size });
      return;
    }

    try {
      const content = base64Of(new Uint8Array(await chosen.arrayBuffer()));

      setRefusal(null);
      onFileChosen({ name: chosen.name, content, size: chosen.size });
    } catch {
      setRefusal({ reason: 'read-failed', size: chosen.size });
    }
  };

  const dropFile = (event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    setIsDragging(false);
    void chooseFile(event.dataTransfer.files[0]);
  };

  const refusalMessage =
    refusal === null
      ? null
      : {
          unsupported: t('unsupported'),
          empty: t('empty'),
          'too-large': t('tooLarge', {
            size: formatFileSize(refusal.size),
            limit: formatFileSize(TRANSACTION_IMPORT.FileMaxBytes)
          }),
          'read-failed': t('readFailed')
        }[refusal.reason];
  const shownError = refusalMessage ?? error;

  return (
    <section aria-labelledby={headingId} className="min-w-0">
      <Card frame="open" className="flex h-full flex-col">
        <SectionHeader
          id={headingId}
          title={t('title')}
          description={t('description', {
            size: formatFileSize(TRANSACTION_IMPORT.FileMaxBytes)
          })}
          action={
            file !== null && onReset !== undefined && !isBusy ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="text-muted-foreground"
                onClick={() => {
                  setRefusal(null);
                  onReset();
                }}
              >
                {t('startOver')}
              </Button>
            ) : undefined
          }
        />

        <CardContent className="flex flex-1 flex-col gap-4">
          <label
            htmlFor={inputId}
            className={cn(
              'flex min-h-40 flex-1 cursor-pointer flex-col items-center justify-center gap-3 rounded-xl border border-dashed bg-muted/20 px-4 py-6 text-center transition-colors hover:border-primary/50 hover:bg-primary/5 has-focus-visible:ring-2 has-focus-visible:ring-focus has-focus-visible:ring-offset-2 has-focus-visible:ring-offset-background sm:px-6 sm:py-8',
              isDragging && 'border-primary bg-primary/10',
              isBusy && 'cursor-progress opacity-75'
            )}
            onDragOver={(event) => {
              event.preventDefault();
              if (!isBusy) setIsDragging(true);
            }}
            onDragLeave={(event) => {
              if (
                !event.currentTarget.contains(
                  event.relatedTarget as Node | null
                )
              )
                setIsDragging(false);
            }}
            onDrop={dropFile}
          >
            <span className="flex size-11 items-center justify-center rounded-full bg-primary/10 text-primary ring-1 ring-primary/20 ring-inset">
              {isReading ? (
                <Loader2 aria-hidden="true" className="size-5 animate-spin" />
              ) : file ? (
                <FileSpreadsheet aria-hidden="true" className="size-5" />
              ) : (
                <Upload aria-hidden="true" className="size-5" />
              )}
            </span>

            <span className="space-y-1">
              <span className="block text-sm font-semibold">
                {isDragging ? t('drop') : file ? t('change') : t('choose')}
              </span>

              <span
                id={statusId}
                aria-live="polite"
                className="block text-sm text-muted-foreground wrap-anywhere"
              >
                {isReading && file
                  ? t('reading', { name: file.name })
                  : file
                    ? t('chosen', {
                        name: file.name,
                        size: formatFileSize(file.size)
                      })
                    : TRANSACTION_IMPORT.Extensions.join(
                        LIST_SEPARATOR
                      ).toUpperCase()}
              </span>
            </span>

            <input
              id={inputId}
              type="file"
              accept={ACCEPTED_TYPES}
              aria-describedby={statusId}
              aria-disabled={isBusy}
              className="sr-only"
              onClick={(event) => {
                if (isBusy) event.preventDefault();
              }}
              onChange={(event) => {
                void chooseFile(event.target.files?.[0]);
                event.target.value = '';
              }}
            />
          </label>

          {shownError !== null && (
            <p role="alert" className="text-sm text-negative">
              {shownError}
            </p>
          )}

          <InfoNote>{t('privacy')}</InfoNote>
        </CardContent>
      </Card>
    </section>
  );
};
