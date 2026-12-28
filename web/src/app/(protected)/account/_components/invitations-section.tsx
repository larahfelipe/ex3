import { useState, type FC } from 'react';

import { Loader2, Plus } from 'lucide-react';
import { useTranslations } from 'use-intl';

import type {
  CreateInvitationResponseData,
  Invitation
} from '@/app/api/v1/invitations';
import { ConfirmDeletionDialog } from '@/components/confirm-deletion-dialog';
import { EmptyState, LoadingState } from '@/components/data-state';
import { PageNavigation } from '@/components/page-navigation';
import { QuerySection } from '@/components/query-section';
import {
  Button,
  DialogPresence,
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableRowHeader
} from '@/components/ui';
import {
  useCreateInvitation,
  useInvitations,
  useRevokeInvitation
} from '@/hooks/use-invitations';
import { usePageParam } from '@/hooks/use-page-param';
import { useFormat } from '@/i18n/format';
import { FIRST_PAGE } from '@/lib/pagination';

import { InvitationCodeDialog } from './invitation-code-dialog';

export const INVITATIONS_PAGE_SIZE = 10;
const INVITATIONS_PAGE_PARAM = 'invitationsPage';

const InvitationStatusText: FC<Record<'invitation', Invitation>> = ({
  invitation: { status, usedByEmail, expiresAt }
}) => {
  const t = useTranslations('account.invitations.statuses');
  const { formatQuoteTime } = useFormat();

  if (status === 'PENDING')
    return (
      <>
        <span className="block text-positive">{t('pending')}</span>

        <span className="block text-xs text-muted-foreground">
          {t('expires', { date: formatQuoteTime(expiresAt) })}
        </span>
      </>
    );

  if (status === 'EXPIRED')
    return <span className="text-muted-foreground">{t('expired')}</span>;

  return (
    <span className="text-muted-foreground">
      {usedByEmail === null
        ? t('usedByDeleted')
        : t('usedBy', { email: usedByEmail })}
    </span>
  );
};

export const InvitationsSection: FC = () => {
  const t = useTranslations('account.invitations');
  const { formatQuoteTime } = useFormat();
  const [requestedPage, goToPage] = usePageParam(INVITATIONS_PAGE_PARAM);
  const [created, setCreated] = useState<CreateInvitationResponseData | null>(
    null
  );
  const [revoking, setRevoking] = useState<Invitation | null>(null);
  const { mutate: createInvitation, isPending: isCreating } =
    useCreateInvitation();
  const { mutateAsync: revokeInvitation } = useRevokeInvitation();

  const invitationsQuery = useInvitations({
    page: requestedPage,
    pageSize: INVITATIONS_PAGE_SIZE
  });

  const requestInvitation = () => {
    if (isCreating) return;

    createInvitation(undefined, {
      onSuccess: ({ data }) => {
        goToPage(FIRST_PAGE);
        setCreated(data);
      }
    });
  };

  const CreateIcon = isCreating ? Loader2 : Plus;

  return (
    <>
      <QuerySection
        title={t('title')}
        query={invitationsQuery}
        errorMessage={t('loadFailed')}
        loading={<LoadingState label={t('loading')} />}
        action={
          <Button
            variant="secondary"
            size="sm"
            className="gap-2"
            aria-disabled={isCreating}
            onClick={requestInvitation}
          >
            <CreateIcon
              aria-hidden="true"
              className={isCreating ? 'size-4 animate-spin' : 'size-4'}
            />

            {t('create')}
          </Button>
        }
        isEmpty={({ total }) => total === 0}
        empty={<EmptyState message={t('empty')} />}
      >
        {({ items, page, totalPages }) =>
          items.length === 0 ? (
            <EmptyState
              message={t('emptyPage', { page })}
              action={{
                label: t('goToPage', { page: totalPages }),
                onSelect: () => goToPage(totalPages)
              }}
            />
          ) : (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">
                {t('description')}
              </p>

              <Table label={t('label')}>
                <TableCaption className="sr-only">{t('caption')}</TableCaption>

                <TableHeader>
                  <TableRow>
                    <TableHead>{t('columns.code')}</TableHead>

                    <TableHead className="max-sm:hidden">
                      {t('columns.createdAt')}
                    </TableHead>

                    <TableHead>{t('columns.status')}</TableHead>

                    <TableHead>
                      <span className="sr-only">{t('columns.actions')}</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>

                <TableBody>
                  {items.map((invitation) => (
                    <TableRow key={invitation.id}>
                      <TableRowHeader className="font-medium whitespace-nowrap tabular-nums">
                        {t.rich('codeEnding', {
                          hint: invitation.codeHint,
                          visible: (chunks) => (
                            <span aria-hidden="true">{chunks}</span>
                          ),
                          hidden: (chunks) => (
                            <span className="sr-only">{chunks}</span>
                          )
                        })}
                      </TableRowHeader>

                      <TableCell className="whitespace-nowrap max-sm:hidden">
                        <time dateTime={invitation.createdAt}>
                          {formatQuoteTime(invitation.createdAt)}
                        </time>
                      </TableCell>

                      <TableCell className="wrap-anywhere">
                        <InvitationStatusText invitation={invitation} />
                      </TableCell>

                      <TableCell className="text-right">
                        {invitation.status !== 'USED' && (
                          <Button
                            variant="ghost"
                            size="xs"
                            onClick={() => setRevoking(invitation)}
                          >
                            {t.rich('revoke', {
                              status: invitation.status,
                              hint: invitation.codeHint,
                              hidden: (chunks) => (
                                <span className="sr-only">{chunks}</span>
                              )
                            })}
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>

              {totalPages > FIRST_PAGE && (
                <PageNavigation
                  label={t('pages')}
                  page={page}
                  totalPages={totalPages}
                  onPageChange={goToPage}
                />
              )}
            </div>
          )
        }
      </QuerySection>

      <DialogPresence>
        {created !== null && (
          <InvitationCodeDialog
            key={created.invitation.id}
            code={created.code}
            invitation={created.invitation}
            onClose={() => setCreated(null)}
          />
        )}
      </DialogPresence>

      <DialogPresence>
        {revoking !== null && (
          <ConfirmDeletionDialog
            key={revoking.id}
            title={t('revokeDialog.title', {
              status: revoking.status,
              hint: revoking.codeHint
            })}
            description={t('revokeDialog.description', {
              status: revoking.status
            })}
            confirmLabel={t('revokeDialog.confirm', {
              status: revoking.status
            })}
            failureMessage={t('revokeDialog.failed')}
            onCancel={() => setRevoking(null)}
            onConfirm={async () => {
              await revokeInvitation({ id: revoking.id });
              setRevoking(null);
            }}
          />
        )}
      </DialogPresence>
    </>
  );
};
