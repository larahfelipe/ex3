import { useId, useMemo, useState, type FC } from 'react';
import { useController, useForm } from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'use-intl';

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
import { cn } from '@/lib/utils';
import * as z from '@/lib/zod';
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

type ShareRowProps = Record<'label', string> &
  Partial<Record<'subtitle', string>> &
  Record<'targetText', string> &
  Partial<Record<'contribution' | 'allocationAfter', DecimalString>> &
  Record<'baseCurrency', string>;

const ShareRow: FC<ShareRowProps> = ({
  label,
  subtitle,
  targetText,
  contribution,
  allocationAfter,
  baseCurrency
}) => (
  <TableRow>
    <TableRowHeader>
      <div className="flex min-w-0 flex-col">
        <span className="font-medium">{label}</span>

        {subtitle !== undefined && (
          <span className="line-clamp-1 text-xs text-muted-foreground">
            {subtitle}
          </span>
        )}

        <span className="text-xs text-muted-foreground">{targetText}</span>
      </div>
    </TableRowHeader>

    <TableCell className="text-right font-medium whitespace-nowrap tabular-nums">
      <Money value={contribution} currency={baseCurrency} />
    </TableCell>

    <TableCell className="text-right whitespace-nowrap tabular-nums">
      <Percentage value={allocationAfter} />
    </TableCell>
  </TableRow>
);

export const ContributionResult: FC<ContributionResultProps> = ({ split }) => {
  const t = useTranslations('investments');
  const { formatMoney, formatPercent } = useFormat();
  const { baseCurrency, amount, totalValueAfter, byType, byAsset } = split;
  const isAssetScope = byAsset !== undefined;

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
  const classes = byType.toSorted(byContributionDescending<ContributionShare>);
  const assetsOf = Map.groupBy(byAsset ?? [], ({ type }) => type);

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

        {isAssetScope ? (
          classes.map(({ type, target, contribution, allocationAfter }) => {
            const classLabel = t(`instrumentTypes.${type}`);
            const assets = (assetsOf.get(type) ?? []).toSorted(
              byContributionDescending<AssetContributionShare>
            );

            return (
              <TableBody key={type}>
                <TableRow className="bg-muted/40 hover:bg-muted/40">
                  <TableHead scope="rowgroup" className="h-auto py-2">
                    <div className="flex min-w-0 flex-col">
                      <span className="font-medium text-foreground">
                        {classLabel}
                      </span>

                      <span className="text-xs font-normal text-muted-foreground">
                        {t('allocation.contribution.targetOf', {
                          share: formatPercent(target)
                        })}
                      </span>
                    </div>
                  </TableHead>

                  <TableCell className="text-right font-medium whitespace-nowrap tabular-nums">
                    <Money value={contribution} currency={baseCurrency} />
                  </TableCell>

                  <TableCell className="text-right whitespace-nowrap tabular-nums">
                    <Percentage value={allocationAfter} />
                  </TableCell>
                </TableRow>

                {assets.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={3}
                      className="text-xs text-muted-foreground"
                    >
                      {t('allocation.contribution.classWithoutAssetTargets')}
                    </TableCell>
                  </TableRow>
                ) : (
                  assets.map((asset) => (
                    <ShareRow
                      key={asset.symbol}
                      label={asset.symbol}
                      subtitle={asset.name}
                      targetText={t('allocation.contribution.targetOfClass', {
                        share: formatPercent(asset.target),
                        type: classLabel
                      })}
                      contribution={asset.contribution}
                      allocationAfter={asset.classAllocationAfter}
                      baseCurrency={baseCurrency}
                    />
                  ))
                )}
              </TableBody>
            );
          })
        ) : (
          <TableBody>
            {classes.map(({ type, target, contribution, allocationAfter }) => (
              <ShareRow
                key={type}
                label={t(`instrumentTypes.${type}`)}
                targetText={t('allocation.contribution.targetOf', {
                  share: formatPercent(target)
                })}
                contribution={contribution}
                allocationAfter={allocationAfter}
                baseCurrency={baseCurrency}
              />
            ))}
          </TableBody>
        )}
      </Table>

      <p className="text-sm text-muted-foreground">
        {t('allocation.contribution.totalAfter', {
          value: formatMoney(totalValueAfter, baseCurrency)
        })}
      </p>

      <InfoNote>
        {t(
          isAssetScope
            ? 'allocation.contribution.basisByAsset'
            : 'allocation.contribution.basis'
        )}
      </InfoNote>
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

  const isResultStale = amount !== null && value !== amount;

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

    return (
      <div className={cn('transition-opacity', isResultStale && 'opacity-60')}>
        <ContributionResult split={contributionQuery.data} />
      </div>
    );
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

          <div aria-live="polite">{result}</div>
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
