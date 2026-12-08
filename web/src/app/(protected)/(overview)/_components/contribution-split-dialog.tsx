import { useId, useMemo, useState, type FC } from 'react';
import { useController, useForm } from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'use-intl';
import { z } from 'zod';

import type {
  AssetContributionShare,
  ContributionScope,
  ContributionShare,
  GetAllocationContributionResponseData
} from '@/app/api/v1/portfolio';
import type { Portfolio } from '@/app/api/v1/portfolios';
import { currencyFractionDigits } from '@/common/utils';
import { ErrorState, LoadingState } from '@/components/data-state';
import { Money, Percentage } from '@/components/financial';
import { FormField } from '@/components/form-field';
import { InfoNote } from '@/components/info-note';
import { CurrencyAmountInput } from '@/components/money-input';
import { SubmitButton } from '@/components/submit-button';
import {
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  SegmentedControl,
  SegmentedControlItem,
  Skeleton,
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableRowHeader
} from '@/components/ui';
import { useAllocationContribution } from '@/hooks/use-portfolio';
import { useRevalidateOnLocaleChange } from '@/hooks/use-revalidate-on-locale-change';
import { useFormat } from '@/i18n/format';
import { srOnly } from '@/i18n/rich-text';
import type { Translator } from '@/i18n/translator';
import { decimalLimitsIssueOf, pastedAmountIssueOf } from '@/lib/amount-issues';
import { apiErrorMessageOf } from '@/lib/api-error-message';
import {
  compareDecimals,
  isNonzeroDecimal,
  isStorableDecimal
} from '@/lib/decimal';
import type { DecimalString } from '@/types';

type ContributionSplitDialogProps = Record<'portfolio', Portfolio> &
  Record<'baseCurrency', string> &
  Record<'onClose', VoidFunction> &
  Partial<{
    initialScope: ContributionScope;
    hasClassTargets: boolean;
    hasAssetTargets: boolean;
  }>;

type ContributionInput = Record<'amount', string>;

type ContributionOutput = Record<'amount', DecimalString>;

type ContributionResultProps = Record<
  'split',
  GetAllocationContributionResponseData
>;

const contributionSchemaFor = (t: Translator<'validation'>) =>
  z.object({
    amount: z
      .string()
      .min(1, t('amount.required'))
      .refine(isStorableDecimal, decimalLimitsIssueOf(t))
      .refine(isNonzeroDecimal, t('amount.notPositive'))
  });

const byContributionDescending = <
  Row extends Partial<Record<'contribution', DecimalString>>
>(
  { contribution: left = '0' }: Row,
  { contribution: right = '0' }: Row
) => compareDecimals(right, left);

export const ContributionResult: FC<ContributionResultProps> = ({ split }) => {
  const t = useTranslations('investments');
  const { formatMoney, formatPercent } = useFormat();
  const { baseCurrency, amount, totalValueAfter, byType, byAsset } = split;
  const isAssetScope = byAsset !== undefined && byAsset.length > 0;

  if (totalValueAfter === undefined)
    return <InfoNote>{t('allocation.contribution.unpriced')}</InfoNote>;

  const caption = t(
    isAssetScope
      ? 'allocation.contribution.captionByAsset'
      : 'allocation.contribution.caption',
    {
      amount: formatMoney(amount, baseCurrency)
    }
  );

  return (
    <div className="space-y-3">
      <Table label={caption}>
        <TableCaption className="mb-3 mt-0 caption-top text-left font-medium text-foreground">
          {caption}
        </TableCaption>

        <TableHeader>
          <TableRow>
            <TableHead>
              {t(
                isAssetScope
                  ? 'allocation.contribution.asset'
                  : 'allocation.contribution.class'
              )}
            </TableHead>

            <TableHead className="text-right">
              {t('allocation.contribution.share')}
            </TableHead>

            <TableHead className="text-right">
              {t('allocation.contribution.after')}
            </TableHead>
          </TableRow>
        </TableHeader>

        <TableBody>
          {isAssetScope
            ? byAsset
                .toSorted(byContributionDescending<AssetContributionShare>)
                .map(
                  ({ symbol, name, target, contribution, allocationAfter }) => (
                    <TableRow key={symbol}>
                      <TableRowHeader>
                        <div className="flex min-w-0 flex-col">
                          <span className="font-medium">{symbol}</span>

                          <span className="line-clamp-1 text-xs text-muted-foreground">
                            {name}
                          </span>

                          <span className="text-xs text-muted-foreground">
                            {t('allocation.contribution.targetOf', {
                              share: formatPercent(target)
                            })}
                          </span>
                        </div>
                      </TableRowHeader>

                      <TableCell className="text-right font-medium whitespace-nowrap tabular-nums">
                        <Money value={contribution} currency={baseCurrency} />
                      </TableCell>

                      <TableCell className="text-right whitespace-nowrap tabular-nums">
                        <Percentage value={allocationAfter} />
                      </TableCell>
                    </TableRow>
                  )
                )
            : byType
                .toSorted(byContributionDescending<ContributionShare>)
                .map(({ type, target, contribution, allocationAfter }) => (
                  <TableRow key={type}>
                    <TableRowHeader>
                      <div className="flex min-w-0 flex-col">
                        <span className="font-medium">
                          {t(`instrumentTypes.${type}`)}
                        </span>

                        <span className="text-xs text-muted-foreground">
                          {t('allocation.contribution.targetOf', {
                            share: formatPercent(target)
                          })}
                        </span>
                      </div>
                    </TableRowHeader>

                    <TableCell className="text-right font-medium whitespace-nowrap tabular-nums">
                      <Money value={contribution} currency={baseCurrency} />
                    </TableCell>

                    <TableCell className="text-right whitespace-nowrap tabular-nums">
                      <Percentage value={allocationAfter} />
                    </TableCell>
                  </TableRow>
                ))}
        </TableBody>
      </Table>

      <p className="text-sm text-muted-foreground">
        {t('allocation.contribution.totalAfter', {
          value: formatMoney(totalValueAfter, baseCurrency)
        })}
      </p>

      <InfoNote>{t('allocation.contribution.basis')}</InfoNote>
    </div>
  );
};

export const ContributionSplitDialog: FC<ContributionSplitDialogProps> = ({
  portfolio,
  baseCurrency,
  initialScope = 'type',
  hasClassTargets = true,
  hasAssetTargets = false,
  onClose
}) => {
  const t = useTranslations('investments.allocation.contribution');
  const tForm = useTranslations('common.form');
  const tValidation = useTranslations('validation');
  const tErrors = useTranslations('errors');
  const tActions = useTranslations('common.actions');
  const format = useFormat();
  const formId = useId();
  const scopeName = useId();
  const [scope, setScope] = useState<ContributionScope>(initialScope);
  const [amount, setAmount] = useState<DecimalString | null>(null);
  const contributionQuery = useAllocationContribution(portfolio, amount, scope);
  const schema = useMemo(
    () => contributionSchemaFor(tValidation),
    [tValidation]
  );

  const {
    control,
    handleSubmit,
    setError,
    trigger,
    formState: { errors }
  } = useForm<ContributionInput, unknown, ContributionOutput>({
    mode: 'onChange',
    resolver: zodResolver(schema),
    defaultValues: { amount: '' }
  });
  const {
    field: { ref, value, onChange, onBlur, name },
    fieldState: { error }
  } = useController({ name: 'amount', control });

  useRevalidateOnLocaleChange(errors, trigger);

  const result = (() => {
    if (amount === null) return null;
    if (contributionQuery.isPending)
      return (
        <LoadingState label={t('loading')}>
          <Skeleton aria-hidden="true" className="h-40 w-full" />
        </LoadingState>
      );
    if (contributionQuery.isError)
      return (
        <ErrorState
          message={apiErrorMessageOf(
            contributionQuery.error,
            tErrors,
            t('failed')
          )}
          onRetry={() => void contributionQuery.refetch()}
        />
      );

    return <ContributionResult split={contributionQuery.data} />;
  })();

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('title')}</DialogTitle>

          <DialogDescription>{t('description')}</DialogDescription>
        </DialogHeader>

        <DialogBody>
          {hasClassTargets && hasAssetTargets && (
            <fieldset>
              <legend className="sr-only">{t('scopeLabel')}</legend>

              <SegmentedControl className="grid w-full grid-cols-2">
                <SegmentedControlItem
                  name={scopeName}
                  value="type"
                  checked={scope === 'type'}
                  onChange={() => setScope('type')}
                >
                  {t('scopes.type')}
                </SegmentedControlItem>

                <SegmentedControlItem
                  name={scopeName}
                  value="asset"
                  checked={scope === 'asset'}
                  onChange={() => setScope('asset')}
                >
                  {t('scopes.asset')}
                </SegmentedControlItem>
              </SegmentedControl>
            </fieldset>
          )}

          <form
            id={formId}
            noValidate
            onSubmit={handleSubmit(({ amount: typed }) => setAmount(typed))}
          >
            <FormField
              label={tForm.rich('labelInCurrency', {
                label: t('amount'),
                currency: baseCurrency,
                hidden: srOnly
              })}
              error={error?.message}
            >
              {(fieldControl) => (
                <CurrencyAmountInput
                  {...fieldControl}
                  ref={ref}
                  name={name}
                  value={value}
                  currency={baseCurrency}
                  decimals={currencyFractionDigits(baseCurrency)}
                  onValueChange={onChange}
                  onBlur={onBlur}
                  onRejectedPaste={(reading) =>
                    setError('amount', {
                      message: pastedAmountIssueOf(reading, tValidation, format)
                    })
                  }
                />
              )}
            </FormField>
          </form>

          {result}
        </DialogBody>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            {tActions('close')}
          </Button>

          <SubmitButton
            form={formId}
            isPending={amount !== null && contributionQuery.isFetching}
          >
            {t('submit')}
          </SubmitButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
