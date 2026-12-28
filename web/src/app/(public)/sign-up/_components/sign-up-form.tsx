'use client';

import {
  useId,
  useMemo,
  useRef,
  useState,
  type FC,
  type SubmitEvent
} from 'react';
import { flushSync } from 'react-dom';
import {
  useForm,
  useWatch,
  type FieldErrors,
  type SubmitHandler
} from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';
import { Check } from 'lucide-react';
import { useTranslations } from 'use-intl';

import {
  BOT_CHALLENGE,
  DEFAULT_CURRENCY,
  LIST_SEPARATOR,
  OFFERED_CURRENCIES
} from '@/common/constants';
import {
  BotChallenge,
  type BotChallengeHandle
} from '@/components/bot-challenge';
import { ChoiceField, FormField } from '@/components/form-field';
import { PasswordStrength } from '@/components/password-strength';
import { PersonNameFields } from '@/components/person-name-fields';
import { SlideTransition } from '@/components/slide-transition';
import { SubmitButton } from '@/components/submit-button';
import {
  Button,
  Input,
  SegmentedControl,
  SegmentedControlItem
} from '@/components/ui';
import { useSignUp } from '@/hooks/use-user';
import { useFormat } from '@/i18n/format';
import type { Translator } from '@/i18n/translator';
import {
  emailSchemaFor,
  firstNameSchemaFor,
  isDerivedFromEmail,
  lastNameSchemaFor,
  newPasswordSchemaFor
} from '@/lib/account-schema';
import { ApiProxyError, isConflictError } from '@/lib/axios';
import { invitationCodeSchemaFor } from '@/lib/invitation-code';
import type { SlideDirection } from '@/lib/motion';
import {
  PORTFOLIO_NAME_MAX_LENGTH,
  portfolioNameSchemaFor
} from '@/lib/portfolio-schema';
import { presentSubmitError } from '@/lib/submit-error';
import * as z from '@/lib/zod';

import { AuthNotice } from '../../_components/auth-notice';

type SignUpFormValues = z.infer<ReturnType<typeof signUpSchemaFor>>;

type SignUpField = keyof SignUpFormValues;

const signUpSchemaFor = (t: Translator<'validation'>) =>
  z
    .object({
      invitationCode: invitationCodeSchemaFor(t),
      firstName: firstNameSchemaFor(t),
      lastName: lastNameSchemaFor(t),
      email: emailSchemaFor(t),
      password: newPasswordSchemaFor(t),
      confirmPassword: z.string().min(1, t('password.confirmRequired')),
      portfolioName: portfolioNameSchemaFor(t),
      baseCurrency: z.enum(OFFERED_CURRENCIES, t('currency.invalid'))
    })
    .refine(({ email, password }) => !isDerivedFromEmail(password, email), {
      error: t('password.derivedFromEmail'),
      path: ['password']
    })
    .refine(({ password, confirmPassword }) => password === confirmPassword, {
      error: t('password.mismatch'),
      path: ['confirmPassword']
    });

const SIGN_UP_STEPS = [
  {
    title: 'details',
    fields: ['invitationCode', 'firstName', 'lastName', 'email']
  },
  { title: 'security', fields: ['password', 'confirmPassword'] },
  { title: 'portfolio', fields: ['portfolioName', 'baseCurrency'] }
] as const satisfies ReadonlyArray<
  Record<'title', string> & Record<'fields', ReadonlyArray<SignUpField>>
>;

const SIGN_UP_FIELDS = SIGN_UP_STEPS.flatMap(({ fields }) => fields);

const LAST_STEP = SIGN_UP_STEPS.length - 1;

const isSignUpField = (path: string): path is SignUpField =>
  SIGN_UP_FIELDS.some((field) => field === path);

const stepOf = (field: SignUpField) =>
  SIGN_UP_STEPS.findIndex(({ fields }) =>
    fields.some((stepField) => stepField === field)
  );

type SignUpFormProps = Record<'challengeSiteKey', string | undefined>;

export const SignUpForm: FC<SignUpFormProps> = ({ challengeSiteKey }) => {
  const { mutateAsync: signUp } = useSignUp();
  const challengeRef = useRef<BotChallengeHandle>(null);
  const t = useTranslations('auth');
  const tValidation = useTranslations('validation');
  const tErrors = useTranslations('errors');
  const tActions = useTranslations('common.actions');
  const { currencySymbolOf } = useFormat();
  const signUpSchema = useMemo(
    () => signUpSchemaFor(tValidation),
    [tValidation]
  );

  const [step, setStep] = useState(0);
  const [stepDirection, setStepDirection] = useState<SlideDirection>(1);

  const stepTitleId = useId();

  const {
    control: formControl,
    register,
    handleSubmit,
    clearErrors,
    setError,
    setFocus,
    getFieldState,
    trigger,
    formState: { errors, isSubmitting }
  } = useForm<SignUpFormValues>({
    mode: 'onSubmit',
    reValidateMode: 'onSubmit',
    resolver: zodResolver(signUpSchema),
    defaultValues: {
      invitationCode: '',
      firstName: '',
      lastName: '',
      email: '',
      password: '',
      confirmPassword: '',
      portfolioName: t('signUp.firstPortfolioName'),
      baseCurrency: DEFAULT_CURRENCY
    }
  });

  const email = useWatch({ control: formControl, name: 'email' });
  const password = useWatch({ control: formControl, name: 'password' });

  const { title, fields } = SIGN_UP_STEPS[step];
  const stepNumber = step + 1;
  const stepCount = SIGN_UP_STEPS.length;
  const isLastStep = step === LAST_STEP;

  const goToStep = (nextStep: number, field?: SignUpField) => {
    clearErrors('root');
    flushSync(() => {
      setStepDirection(nextStep > step ? 1 : -1);
      setStep(nextStep);
    });
    setFocus(field ?? SIGN_UP_STEPS[nextStep].fields[0]);
  };

  const revealFirstInvalidField = (invalid: FieldErrors<SignUpFormValues>) => {
    const field = SIGN_UP_FIELDS.find((name) => invalid[name] !== undefined);

    if (field !== undefined && stepOf(field) !== step)
      goToStep(stepOf(field), field);
  };

  const validateOnChange = (
    field: 'firstName' | 'lastName' | 'email' | 'portfolioName'
  ) => ({
    onChange: () => void trigger(field)
  });

  const handleSignUp: SubmitHandler<SignUpFormValues> = async ({
    invitationCode,
    firstName,
    lastName,
    email,
    password,
    portfolioName,
    baseCurrency
  }) => {
    try {
      const challengeToken = (await challengeRef.current?.solve()) ?? null;

      await signUp({
        payload: {
          invitationCode,
          firstName,
          lastName,
          email,
          password,
          portfolioName,
          baseCurrency
        },
        challengeToken
      });
    } catch (error) {
      if (error instanceof ApiProxyError && isConflictError(error)) {
        setError('email', {
          type: 'server',
          message: t('signUp.emailTaken')
        });
        goToStep(stepOf('email'), 'email');
        return;
      }

      presentSubmitError(error, {
        setError,
        fieldOf: (path) => (isSignUpField(path) ? path : undefined),
        t: tErrors
      });

      const invalidField = SIGN_UP_FIELDS.find(
        (field) => getFieldState(field).error !== undefined
      );

      if (invalidField !== undefined && stepOf(invalidField) !== step)
        goToStep(stepOf(invalidField), invalidField);
    } finally {
      challengeRef.current?.reset();
    }
  };

  const submitStep = async (event: SubmitEvent<HTMLFormElement>) => {
    if (isLastStep) {
      await handleSubmit(handleSignUp, revealFirstInvalidField)(event);

      return;
    }

    event.preventDefault();

    if (await trigger(fields, { shouldFocus: true })) goToStep(step + 1);
  };

  return (
    <form
      method="post"
      noValidate
      aria-labelledby={stepTitleId}
      onSubmit={submitStep}
    >
      <div className="space-y-3">
        <div
          aria-live="polite"
          className="flex items-baseline justify-between gap-4"
        >
          <h2 id={stepTitleId} className="font-semibold">
            {t(`signUp.steps.${title}`)}
          </h2>

          <p className="text-sm text-muted-foreground tabular-nums">
            {t('signUp.progress', { step: stepNumber, count: stepCount })}
          </p>
        </div>

        <div
          role="progressbar"
          aria-labelledby={stepTitleId}
          aria-valuemin={1}
          aria-valuemax={stepCount}
          aria-valuenow={stepNumber}
          aria-valuetext={t('signUp.progress', {
            step: stepNumber,
            count: stepCount
          })}
          className="h-1.5 overflow-hidden rounded-full bg-muted"
        >
          <div
            className="size-full rounded-full bg-primary transition-transform duration-500 ease-out motion-reduce:transition-none"
            style={{
              transform: `translateX(-${100 - (stepNumber / stepCount) * 100}%)`
            }}
          />
        </div>

        <ol className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
          {SIGN_UP_STEPS.map(({ title: stepKey }, index) => {
            const label = t(`signUp.steps.${stepKey}`);
            const isDone = index < step;
            const isCurrent = index === step;

            return (
              <li key={stepKey} className="inline-flex items-center gap-2">
                {isDone ? (
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => goToStep(index)}
                    className="inline-flex items-center gap-1 rounded-xs font-medium text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus"
                  >
                    <Check
                      size={12}
                      strokeWidth={3}
                      aria-hidden="true"
                      className="text-primary"
                    />

                    {label}
                  </button>
                ) : (
                  <span
                    aria-current={isCurrent ? 'step' : undefined}
                    className={
                      isCurrent
                        ? 'font-medium text-foreground'
                        : 'text-muted-foreground'
                    }
                  >
                    {label}
                  </span>
                )}

                {index < LAST_STEP && (
                  <span aria-hidden="true" className="text-muted-foreground/50">
                    /
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      </div>

      <div className="mt-6">
        <SlideTransition panelKey={step} direction={stepDirection}>
          <div className="space-y-4">
            {step === stepOf('firstName') && (
              <>
                <FormField
                  label={t('fields.invitationCode')}
                  hint={t('signUp.invitationCodeHint')}
                  error={errors.invitationCode?.message}
                >
                  {(control) => (
                    <Input
                      {...control}
                      type="text"
                      autoComplete="off"
                      autoCapitalize="characters"
                      spellCheck={false}
                      {...register('invitationCode', {
                        onChange: () => clearErrors('invitationCode')
                      })}
                    />
                  )}
                </FormField>

                <PersonNameFields
                  firstName={{
                    registration: register(
                      'firstName',
                      validateOnChange('firstName')
                    ),
                    error: errors.firstName?.message
                  }}
                  lastName={{
                    registration: register(
                      'lastName',
                      validateOnChange('lastName')
                    ),
                    error: errors.lastName?.message
                  }}
                />

                <FormField
                  label={t('fields.email')}
                  error={errors.email?.message}
                >
                  {(control) => (
                    <Input
                      {...control}
                      type="email"
                      autoComplete="username"
                      {...register('email', validateOnChange('email'))}
                    />
                  )}
                </FormField>
              </>
            )}

            {step === stepOf('password') && (
              <>
                <input
                  hidden
                  readOnly
                  type="email"
                  autoComplete="username"
                  value={email}
                />

                <FormField
                  label={t('fields.password')}
                  hint={<PasswordStrength password={password} email={email} />}
                  error={errors.password?.message}
                >
                  {(control) => (
                    <Input
                      {...control}
                      type="password"
                      autoComplete="new-password"
                      {...register('password')}
                    />
                  )}
                </FormField>

                <FormField
                  label={t('fields.confirmPassword')}
                  error={errors.confirmPassword?.message}
                >
                  {(control) => (
                    <Input
                      {...control}
                      type="password"
                      autoComplete="new-password"
                      {...register('confirmPassword')}
                    />
                  )}
                </FormField>
              </>
            )}

            {step === stepOf('portfolioName') && (
              <>
                <FormField
                  label={t('fields.portfolioName')}
                  hint={t('signUp.portfolioNameHint')}
                  error={errors.portfolioName?.message}
                >
                  {(control) => (
                    <Input
                      {...control}
                      type="text"
                      autoComplete="off"
                      maxLength={PORTFOLIO_NAME_MAX_LENGTH}
                      {...register(
                        'portfolioName',
                        validateOnChange('portfolioName')
                      )}
                    />
                  )}
                </FormField>

                <ChoiceField
                  legend={t('fields.baseCurrency')}
                  hint={t('signUp.baseCurrencyHint')}
                  error={errors.baseCurrency?.message}
                >
                  <SegmentedControl className="grid min-h-(--field-height) grid-cols-3">
                    {OFFERED_CURRENCIES.map((currency) => (
                      <SegmentedControlItem
                        key={currency}
                        value={currency}
                        {...register('baseCurrency')}
                      >
                        {currency}

                        {LIST_SEPARATOR}

                        {currencySymbolOf(currency)}
                      </SegmentedControlItem>
                    ))}
                  </SegmentedControl>
                </ChoiceField>
              </>
            )}

            {errors.root?.server?.message !== undefined && (
              <AuthNotice tone="negative" role="alert">
                {errors.root.server.message}
              </AuthNotice>
            )}
          </div>
        </SlideTransition>
      </div>

      <BotChallenge
        ref={challengeRef}
        siteKey={challengeSiteKey}
        action={BOT_CHALLENGE.Actions.SignUp}
      />

      <div className="mt-6 flex flex-col-reverse gap-3 min-[360px]:flex-row">
        {step > 0 && (
          <Button
            type="button"
            variant="outline"
            size="lg"
            disabled={isSubmitting}
            className="px-4 min-[360px]:flex-1 sm:px-6"
            onClick={() => goToStep(step - 1)}
          >
            {tActions('back')}
          </Button>
        )}

        {isLastStep ? (
          <SubmitButton
            isPending={isSubmitting}
            size="lg"
            className="px-4 min-[360px]:flex-1 sm:px-6"
          >
            {t('signUp.submit')}
          </SubmitButton>
        ) : (
          <Button
            type="submit"
            size="lg"
            className="px-4 min-[360px]:flex-1 sm:px-6"
          >
            {t('signUp.continue')}
          </Button>
        )}
      </div>
    </form>
  );
};
