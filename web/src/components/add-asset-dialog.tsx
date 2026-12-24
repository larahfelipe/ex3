import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FC,
  type SubmitEvent
} from 'react';
import { useForm, useWatch } from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowDownUp, Search, X } from 'lucide-react';
import { useTranslations } from 'use-intl';

import type { CreateAssetRequestPayload } from '@/app/api/v1/assets';
import type {
  MarketSearchStatus,
  SearchInstrumentsResponseData
} from '@/app/api/v1/instruments';
import { LIST_SEPARATOR } from '@/common/constants';
import { ErrorState } from '@/components/data-state';
import { FixedIncomeFields } from '@/components/fixed-income-fields';
import {
  fixedIncomeFieldOfPath,
  fixedIncomeSchemaFor,
  type FixedIncomeFormOutput,
  type FixedIncomeFormValues
} from '@/components/fixed-income-form-schema';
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
  IconButton,
  Input,
  Label,
  SegmentedControl,
  SegmentedControlItem,
  TruncatedText
} from '@/components/ui';
import { useInstrumentSearch } from '@/hooks/use-instruments';
import { useRevalidateOnLocaleChange } from '@/hooks/use-revalidate-on-locale-change';
import { useFormat } from '@/i18n/format';
import type { Translator } from '@/i18n/translator';
import { apiErrorMessageOf } from '@/lib/api-error-message';
import { ApiProxyError, isConflictError } from '@/lib/axios';
import { calendarDayOf, currentInstant } from '@/lib/dates';
import { presentSubmitError } from '@/lib/submit-error';
import { cn } from '@/lib/utils';
import type { Maybe } from '@/types';

type AssetAddition = Omit<CreateAssetRequestPayload, 'portfolioId'>;

type AddAssetDialogProps = {
  onCancel: VoidFunction;
  onConfirm: (payload: AssetAddition) => Promise<unknown>;
};

type AddMode = 'market' | 'fixed-income';

type InstrumentChoice = Record<'key' | 'symbol' | 'name', string> &
  Record<'venue' | 'badge', Maybe<string>> &
  Record<'addition', AssetAddition>;

type AddAssetTranslator = Translator<'investments.assets.add'>;

const SEARCH_MAX_LENGTH = 120;
const SEARCH_DEBOUNCE_MS = 500;
const CATALOG_SEARCH_PATTERN = /^[\p{L}\p{N} .&'^/-]+$/u;

const venueOf = ({
  market,
  currency
}: Record<'market' | 'currency', Maybe<string>>) =>
  market !== null && currency !== null
    ? `${market}${LIST_SEPARATOR}${currency}`
    : null;

const choicesOf = (
  { instruments, listings }: SearchInstrumentsResponseData,
  t: AddAssetTranslator
): Array<InstrumentChoice> => [
  ...instruments.map((instrument) => ({
    key: `instrument:${instrument.id}`,
    symbol: instrument.symbol,
    name: instrument.name,
    venue: venueOf(instrument),
    badge: instrument.scope === 'PRIVATE' ? t('privateBadge') : null,
    addition: { symbol: instrument.symbol }
  })),
  ...listings.map(({ symbol, name, market, currency }) => ({
    key: `listing:${symbol}:${market}:${currency}`,
    symbol,
    name,
    venue: venueOf({ market, currency }),
    badge: t('newBadge'),
    addition: { symbol, listing: { market, currency } }
  }))
];

export const noMatchMessageOf = (
  search: string,
  marketSearch: MarketSearchStatus,
  t: AddAssetTranslator
) => {
  switch (marketSearch) {
    case 'SEARCHED':
      return t('noListing', { search });
    case 'SKIPPED':
      return t('noTracked', { search });
    case 'UNAVAILABLE':
      return t('found', { count: 0 });
  }
};

const submitFailureMessageOf = (
  error: unknown,
  { symbol, addition }: InstrumentChoice,
  t: AddAssetTranslator,
  tErrors: Translator<'errors'>
) =>
  error instanceof ApiProxyError &&
  isConflictError(error) &&
  addition.listing === undefined
    ? t('alreadyHeld', { symbol })
    : apiErrorMessageOf(error, tErrors, t('failed'));

type FixedIncomeAddSectionProps = {
  formId: string;
  onConfirm: (payload: AssetAddition) => Promise<unknown>;
  onSubmittingChange: (submitting: boolean) => void;
  onDirtyChange: (isDirty: boolean) => void;
  onSymbolChange: (symbol: string) => void;
};

const FixedIncomeAddSection: FC<FixedIncomeAddSectionProps> = ({
  formId,
  onConfirm,
  onSubmittingChange,
  onDirtyChange,
  onSymbolChange
}) => {
  const t = useTranslations('investments.assets.add');
  const tFields = useTranslations('investments.assets.add.fixedIncome');
  const tErrors = useTranslations('errors');
  const format = useFormat();

  const schema = useMemo(
    () => fixedIncomeSchemaFor(tFields, format, true),
    [tFields, format]
  );

  const {
    control,
    register,
    handleSubmit,
    setError,
    trigger,
    formState: { errors, isDirty, isSubmitting }
  } = useForm<FixedIncomeFormValues, unknown, FixedIncomeFormOutput>({
    mode: 'onChange',
    resolver: zodResolver(schema),
    defaultValues: {
      symbol: '',
      name: '',
      type: 'BOND',
      indexer: 'CDI_PERCENT',
      rate: '100',
      issueDate: calendarDayOf(currentInstant()),
      applicationDate: '',
      maturityDate: '',
      liquidity: '',
      isTaxExempt: false
    }
  });

  useRevalidateOnLocaleChange(errors, trigger);

  const watchedSymbol = useWatch({ control, name: 'symbol' });

  useEffect(() => {
    onSymbolChange(watchedSymbol.trim().toUpperCase());
  }, [watchedSymbol, onSymbolChange]);

  useEffect(() => {
    onSubmittingChange(isSubmitting);
  }, [isSubmitting, onSubmittingChange]);

  useEffect(() => {
    onDirtyChange(isDirty);
  }, [isDirty, onDirtyChange]);

  const submitFixedIncome = async (values: FixedIncomeFormOutput) => {
    try {
      await onConfirm({
        symbol: values.symbol,
        fixedIncome: {
          name: values.name,
          type: values.type,
          currency: 'BRL',
          indexer: values.indexer,
          rate: values.rate,
          issueDate: values.issueDate,
          applicationDate: values.applicationDate || null,
          maturityDate: values.maturityDate || null,
          liquidity: values.liquidity,
          isTaxExempt: values.isTaxExempt
        }
      });
    } catch (failure) {
      if (failure instanceof ApiProxyError && isConflictError(failure)) {
        setError(
          'symbol',
          {
            type: 'server',
            message: t('alreadyHeld', { symbol: values.symbol })
          },
          { shouldFocus: true }
        );

        return;
      }

      presentSubmitError(failure, {
        setError,
        fieldOf: fixedIncomeFieldOfPath,
        t: tErrors,
        fallbackMessage: t('failed')
      });
    }
  };

  return (
    <form
      id={formId}
      noValidate
      className="grid min-w-0 gap-4 sm:grid-cols-2"
      onSubmit={handleSubmit(submitFixedIncome)}
    >
      <FixedIncomeFields
        control={control}
        register={register}
        errors={errors}
        showSymbol
        showUnitHint
      />

      {errors.root?.server?.message !== undefined && (
        <p role="alert" className="text-sm text-negative sm:col-span-2">
          {errors.root.server.message}
        </p>
      )}
    </form>
  );
};

export const AddAssetDialog: FC<AddAssetDialogProps> = ({
  onCancel,
  onConfirm
}) => {
  const t = useTranslations('investments.assets.add');
  const tErrors = useTranslations('errors');
  const tActions = useTranslations('common.actions');

  const marketFormId = useId();
  const fixedIncomeFormId = useId();
  const modeName = useId();
  const searchId = useId();
  const searchIssueId = useId();
  const searchStatusId = useId();

  const searchInputRef = useRef<HTMLInputElement>(null);

  const [mode, setMode] = useState<AddMode>('market');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState<string | null>(null);
  const [chosenKey, setChosenKey] = useState<Maybe<string>>(null);
  const [submitIssue, setSubmitIssue] = useState<Maybe<string>>(null);
  const [isMarketSubmitting, setIsMarketSubmitting] = useState(false);
  const [isFiSubmitting, setIsFiSubmitting] = useState(false);
  const [isFiDirty, setIsFiDirty] = useState(false);
  const [fiSymbol, setFiSymbol] = useState('');

  const isSubmitting =
    mode === 'fixed-income' ? isFiSubmitting : isMarketSubmitting;

  const {
    data: results,
    error,
    isPending,
    isPlaceholderData,
    refetch
  } = useInstrumentSearch(mode === 'market' ? search : null);

  const searchTerm = searchInput.trim();
  const isSearchAccepted =
    searchTerm === '' || CATALOG_SEARCH_PATTERN.test(searchTerm);
  const requestedSearch = isSearchAccepted ? searchTerm || null : search;

  const isAwaitingResults =
    requestedSearch !== search ||
    isPlaceholderData ||
    (search !== null && isPending);

  const choices = search !== null && results ? choicesOf(results, t) : [];

  const selectedChoice =
    choices.find(({ key }) => key === chosenKey) ??
    (!isAwaitingResults && choices.length === 1 ? choices[0] : null);

  const hasListingChoice = choices.some(
    ({ addition }) => addition.listing !== undefined
  );

  const applySearch = (nextSearch: string | null) => {
    setSearch(nextSearch);
    setChosenKey(null);
    setSubmitIssue(null);
  };

  useEffect(() => {
    if (requestedSearch === search) return;

    const timeout = setTimeout(() => {
      setSearch(requestedSearch);
      setChosenKey(null);
      setSubmitIssue(null);
    }, SEARCH_DEBOUNCE_MS);

    return () => clearTimeout(timeout);
  }, [requestedSearch, search]);

  useEffect(() => {
    if (mode === 'market') searchInputRef.current?.focus();
  }, [mode]);

  const searchStatus = (() => {
    if (search === null) return '';
    if (isAwaitingResults) return t('searching');
    if (results === undefined) return '';
    if (choices.length === 0)
      return noMatchMessageOf(search, results.marketSearch, t);

    return t('found', { count: choices.length });
  })();

  const chooseInstrument = (key: string) => {
    setChosenKey(key);
    setSubmitIssue(null);
  };

  const submitMarketForm = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitIssue(null);

    if (requestedSearch !== search) {
      applySearch(requestedSearch);

      return;
    }

    if (selectedChoice === null) {
      if (!isAwaitingResults && choices.length > 0)
        setSubmitIssue(t('choiceRequired'));

      return;
    }

    setIsMarketSubmitting(true);

    try {
      await onConfirm(selectedChoice.addition);
    } catch (failure) {
      setSubmitIssue(
        submitFailureMessageOf(failure, selectedChoice, t, tErrors)
      );
    } finally {
      setIsMarketSubmitting(false);
    }
  };

  const activeFormId =
    mode === 'fixed-income' ? fixedIncomeFormId : marketFormId;
  const hasUnsavedChanges =
    mode === 'fixed-income'
      ? isFiDirty
      : searchInput.trim() !== '' || chosenKey !== null;
  const isMarketSubmitBlocked =
    mode === 'market' && requestedSearch === search && selectedChoice === null;

  return (
    <Dialog
      open
      onOpenChange={() => {
        if (!isSubmitting) onCancel();
      }}
    >
      <DialogContent hasUnsavedChanges={hasUnsavedChanges}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ArrowDownUp aria-hidden="true" className="size-5 shrink-0" />

            <span>{t('title')}</span>
          </DialogTitle>

          <DialogDescription>
            {mode === 'fixed-income'
              ? t('fixedIncomeDescription')
              : t('description')}
          </DialogDescription>
        </DialogHeader>

        <DialogBody>
          <div className="min-w-0 space-y-4">
            <fieldset>
              <legend className="sr-only">{t('modes.legend')}</legend>

              <SegmentedControl className="grid w-full grid-cols-2">
                <SegmentedControlItem
                  name={modeName}
                  value="market"
                  checked={mode === 'market'}
                  onChange={() => {
                    setMode('market');
                    setSubmitIssue(null);
                  }}
                >
                  {t('modes.market')}
                </SegmentedControlItem>

                <SegmentedControlItem
                  name={modeName}
                  value="fixed-income"
                  checked={mode === 'fixed-income'}
                  onChange={() => {
                    setMode('fixed-income');
                    setSubmitIssue(null);
                  }}
                >
                  {t('modes.fixedIncome')}
                </SegmentedControlItem>
              </SegmentedControl>
            </fieldset>

            {mode === 'market' ? (
              <>
                <form
                  id={marketFormId}
                  noValidate
                  className="min-w-0 space-y-4"
                  onSubmit={submitMarketForm}
                >
                  <div className="space-y-2">
                    <Label htmlFor={searchId}>{t('search')}</Label>

                    <Input
                      ref={searchInputRef}
                      id={searchId}
                      type="search"
                      autoComplete="off"
                      spellCheck={false}
                      placeholder={t('searchPlaceholder')}
                      maxLength={SEARCH_MAX_LENGTH}
                      value={searchInput}
                      aria-invalid={!isSearchAccepted}
                      aria-describedby={
                        isSearchAccepted
                          ? searchStatusId
                          : `${searchIssueId} ${searchStatusId}`
                      }
                      onChange={({ target }) => setSearchInput(target.value)}
                      leftElement={
                        <Search
                          aria-hidden="true"
                          size={16}
                          className="text-muted-foreground"
                        />
                      }
                      rightElement={
                        searchInput !== '' ? (
                          <IconButton
                            icon={X}
                            label={tActions('clearSearch')}
                            className="size-7 text-muted-foreground hover:text-foreground"
                            onClick={() => {
                              setSearchInput('');
                              applySearch(null);
                              searchInputRef.current?.focus();
                            }}
                          />
                        ) : undefined
                      }
                    />

                    {!isSearchAccepted && (
                      <p id={searchIssueId} className="text-sm text-negative">
                        {t('searchPattern')}
                      </p>
                    )}
                  </div>

                  <p
                    id={searchStatusId}
                    role="status"
                    className="text-sm text-muted-foreground empty:hidden"
                  >
                    {searchStatus}
                  </p>

                  {search !== null &&
                    !isAwaitingResults &&
                    results?.marketSearch === 'UNAVAILABLE' && (
                      <p className="text-sm text-muted-foreground">
                        {t.rich('marketUnavailable', {
                          retry: (chunks) => (
                            <Button
                              type="button"
                              variant="link"
                              className="h-auto p-0"
                              onClick={() => refetch()}
                            >
                              {chunks}
                            </Button>
                          )
                        })}
                      </p>
                    )}

                  {choices.length > 0 && (
                    <fieldset
                      aria-busy={isAwaitingResults}
                      className={cn(
                        'min-w-0 transition-opacity',
                        isAwaitingResults && 'opacity-60'
                      )}
                    >
                      <legend className="sr-only">{t('results')}</legend>

                      <ul className="divide-y overflow-hidden rounded-lg border">
                        {choices.map((choice) => (
                          <li key={choice.key}>
                            <label className="flex min-h-14 cursor-pointer items-center gap-3 px-3 py-2.5 text-sm transition-colors hover:bg-muted/50 has-checked:bg-primary/10 has-checked:shadow-[inset_3px_0_0_var(--color-primary)]">
                              <input
                                type="radio"
                                name={marketFormId}
                                value={choice.key}
                                checked={selectedChoice?.key === choice.key}
                                className="size-4 shrink-0 accent-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                                onChange={() => chooseInstrument(choice.key)}
                              />

                              <span className="min-w-0 flex-1">
                                <span className="flex min-w-0 items-center gap-2">
                                  <span className="min-w-0 truncate font-semibold">
                                    {choice.symbol}
                                  </span>

                                  {choice.badge !== null && (
                                    <span className="shrink-0 rounded-sm border px-1.5 text-xs text-muted-foreground">
                                      {choice.badge}
                                    </span>
                                  )}
                                </span>

                                <TruncatedText className="block truncate text-muted-foreground">
                                  {choice.name}
                                </TruncatedText>
                              </span>

                              {choice.venue !== null && (
                                <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                                  {choice.venue}
                                </span>
                              )}
                            </label>
                          </li>
                        ))}
                      </ul>
                    </fieldset>
                  )}

                  {hasListingChoice && (
                    <p className="text-xs text-muted-foreground">
                      {t('newListingNote')}
                    </p>
                  )}

                  {submitIssue !== null && (
                    <p role="alert" className="text-sm text-negative">
                      {submitIssue}
                    </p>
                  )}
                </form>

                {search !== null && error !== null && results === undefined && (
                  <ErrorState
                    message={apiErrorMessageOf(
                      error,
                      tErrors,
                      t('searchFailed')
                    )}
                    onRetry={refetch}
                  />
                )}
              </>
            ) : (
              <FixedIncomeAddSection
                formId={fixedIncomeFormId}
                onConfirm={onConfirm}
                onSubmittingChange={setIsFiSubmitting}
                onDirtyChange={setIsFiDirty}
                onSymbolChange={setFiSymbol}
              />
            )}
          </div>
        </DialogBody>

        <DialogFooter>
          <Button variant="outline" disabled={isSubmitting} onClick={onCancel}>
            {tActions('cancel')}
          </Button>

          <SubmitButton
            form={activeFormId}
            isPending={isSubmitting}
            disabled={isMarketSubmitBlocked}
          >
            {mode === 'fixed-income'
              ? fiSymbol !== ''
                ? t('submitNamed', { symbol: fiSymbol })
                : t('submit')
              : selectedChoice === null
                ? t('submit')
                : t('submitNamed', { symbol: selectedChoice.symbol })}
          </SubmitButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
