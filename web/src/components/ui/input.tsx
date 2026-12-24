'use client';

import * as React from 'react';

import { Eye, EyeClosed, KeyRound, Mail, type LucideIcon } from 'lucide-react';
import { useTranslations } from 'use-intl';

import { cn } from '@/lib/utils';

import { Button } from './button';
import { FIELD_CLASS } from './field';
import { Tooltip, TooltipContent, TooltipTrigger } from './tooltip';

export type InputProps = React.ComponentProps<'input'> &
  Partial<Record<'leftElement' | 'rightElement', React.JSX.Element>>;

const TYPE_ICONS: Partial<Record<React.HTMLInputTypeAttribute, LucideIcon>> = {
  email: Mail,
  password: KeyRound
};

const Input = ({
  className,
  type,
  disabled,
  leftElement,
  rightElement,
  ...props
}: InputProps) => {
  const [showPassword, setShowPassword] = React.useState(false);
  const t = useTranslations('common.form');

  const isPasswordType = type === 'password';
  const passwordState = showPassword ? 'text' : 'password';
  const passwordToggleLabel = showPassword
    ? t('hidePassword')
    : t('showPassword');

  const togglePasswordVisibility = () => setShowPassword((prev) => !prev);

  const TypeIcon = type === undefined ? undefined : TYPE_ICONS[type];
  const leadingElement =
    leftElement ??
    (TypeIcon === undefined ? undefined : (
      <TypeIcon
        aria-hidden="true"
        size={16}
        className="text-muted-foreground"
      />
    ));

  return (
    <div className="relative flex w-full min-w-0 items-center">
      {leadingElement && (
        <div className="pointer-events-none absolute left-2.5 flex">
          {leadingElement}
        </div>
      )}

      <input
        type={isPasswordType ? passwordState : type}
        className={cn(
          FIELD_CLASS,
          'flex h-(--field-height) w-full min-w-0 px-3 py-1 text-base sm:text-sm',
          leadingElement && 'pl-8',
          isPasswordType && 'pr-11 sm:pr-10 pointer-coarse:pr-11',
          !isPasswordType &&
            rightElement !== undefined &&
            'pr-9 [&::-webkit-search-cancel-button]:hidden',
          className
        )}
        disabled={disabled}
        {...props}
      />

      {!isPasswordType && rightElement !== undefined && (
        <div className="absolute right-1 flex items-center">{rightElement}</div>
      )}

      {isPasswordType && (
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={passwordToggleLabel}
              className="absolute right-0.5 size-10 text-muted-foreground sm:right-1 sm:size-8 pointer-coarse:right-0.5 pointer-coarse:size-11"
              disabled={disabled}
              onClick={togglePasswordVisibility}
            >
              {showPassword ? (
                <EyeClosed size={16} aria-hidden="true" />
              ) : (
                <Eye size={16} aria-hidden="true" />
              )}
            </Button>
          </TooltipTrigger>

          <TooltipContent>{passwordToggleLabel}</TooltipContent>
        </Tooltip>
      )}
    </div>
  );
};

export { Input };
