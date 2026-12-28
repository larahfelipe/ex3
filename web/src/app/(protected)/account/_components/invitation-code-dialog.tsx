import { useState, type FC } from 'react';

import { Check, Copy } from 'lucide-react';
import { useTranslations } from 'use-intl';

import type { CreateInvitationResponseData } from '@/app/api/v1/invitations';
import { FormField } from '@/components/form-field';
import {
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input
} from '@/components/ui';
import { useFormat } from '@/i18n/format';

type InvitationCodeDialogProps = Pick<
  CreateInvitationResponseData,
  'code' | 'invitation'
> &
  Record<'onClose', VoidFunction>;

type CopyOutcome = 'copied' | 'failed';

export const InvitationCodeDialog: FC<InvitationCodeDialogProps> = ({
  code,
  invitation,
  onClose
}) => {
  const t = useTranslations('account.invitations.codeDialog');
  const { formatQuoteTime } = useFormat();
  const [copyOutcome, setCopyOutcome] = useState<CopyOutcome | null>(null);

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopyOutcome('copied');
    } catch {
      setCopyOutcome('failed');
    }
  };

  const CopyIcon = copyOutcome === 'copied' ? Check : Copy;

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent hasUnsavedChanges={copyOutcome !== 'copied'}>
        <DialogHeader>
          <DialogTitle>{t('title')}</DialogTitle>

          <DialogDescription>{t('description')}</DialogDescription>
        </DialogHeader>

        <DialogBody>
          <FormField
            label={t('code')}
            hint={t('expires', { date: formatQuoteTime(invitation.expiresAt) })}
          >
            {(control) => (
              <Input
                {...control}
                readOnly
                value={code}
                className="tabular-nums"
                onFocus={({ currentTarget }) => currentTarget.select()}
              />
            )}
          </FormField>

          <output className="block min-h-5 text-sm">
            {copyOutcome === 'copied' && (
              <span className="text-positive">{t('copied')}</span>
            )}

            {copyOutcome === 'failed' && (
              <span className="text-negative">{t('copyFailed')}</span>
            )}
          </output>
        </DialogBody>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            {t('close')}
          </Button>

          <Button className="gap-2" onClick={copyCode}>
            <CopyIcon aria-hidden="true" className="size-4" />

            {t('copy')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
