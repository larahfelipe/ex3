'use client';

import type * as React from 'react';

import * as DialogPrimitive from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { useTranslations } from 'use-intl';

import {
  DialogContentSignal,
  useIsDialogClosing,
  withDialogPresence
} from '@/components/ui/dialog-presence';
import {
  focusContentWithoutFields,
  useFocusReturn
} from '@/hooks/use-focus-return';
import { cn } from '@/lib/utils';

import { Tooltip, TooltipContent, TooltipTrigger } from './tooltip';

export const DIALOG_OVERLAY_CLASS =
  'fixed inset-0 z-50 bg-scrim/60 backdrop-blur-sm duration-200 ease-out data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:ease-in reduced-transparency:bg-scrim/80 reduced-transparency:backdrop-blur-none';

export const DIALOG_CONTENT_CLASS =
  'fixed inset-x-0 bottom-0 z-50 flex max-h-[calc(100dvh-max(1rem,env(safe-area-inset-top,0px))-0.5rem)] w-full flex-col rounded-t-2xl border border-b-0 bg-surface-elevated text-surface-elevated-foreground shadow-elevated outline-hidden duration-200 ease-out data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:slide-in-from-bottom data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:slide-out-to-bottom data-[state=closed]:ease-in sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:max-h-[calc(100dvh-2rem)] sm:w-[calc(100vw-2rem)] sm:max-w-lg sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl sm:border-b sm:data-[state=open]:slide-in-from-bottom-0 sm:data-[state=open]:zoom-in-95 sm:data-[state=closed]:slide-out-to-bottom-0 sm:data-[state=closed]:zoom-out-95';

const Dialog = withDialogPresence(DialogPrimitive.Root);

const DialogTrigger = DialogPrimitive.Trigger;

const DialogPortal = DialogPrimitive.Portal;

const DialogClose = DialogPrimitive.Close;

const DialogOverlay = ({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Overlay>) => (
  <DialogPrimitive.Overlay
    className={cn(DIALOG_OVERLAY_CLASS, className)}
    {...props}
  />
);

type DialogContentProps = React.ComponentProps<typeof DialogPrimitive.Content> &
  Partial<Record<'hasUnsavedChanges', boolean>>;

const DialogContent = ({
  className,
  children,
  hasUnsavedChanges = false,
  onPointerDownOutside,
  onOpenAutoFocus = focusContentWithoutFields,
  onCloseAutoFocus,
  ...props
}: DialogContentProps) => {
  const focusReturn = useFocusReturn({ onCloseAutoFocus });
  const isClosing = useIsDialogClosing();
  const t = useTranslations('common.actions');

  return (
    <DialogPortal>
      <DialogOverlay />

      <DialogPrimitive.Content
        onOpenAutoFocus={onOpenAutoFocus}
        onCloseAutoFocus={focusReturn.onCloseAutoFocus}
        inert={isClosing}
        className={cn(
          DIALOG_CONTENT_CLASS,
          'group/dialog overflow-hidden',
          className
        )}
        onPointerDownOutside={(event) => {
          if (hasUnsavedChanges) event.preventDefault();

          onPointerDownOutside?.(event);
        }}
        {...props}
      >
        <DialogContentSignal onBeforeFocus={focusReturn.rememberOpener} />

        {children}

        <Tooltip>
          <TooltipTrigger asChild>
            <DialogPrimitive.Close
              aria-label={t('close')}
              className="absolute right-1 top-2.5 inline-flex size-11 items-center justify-center rounded-md text-muted-foreground ring-offset-background transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 disabled:pointer-events-none sm:right-2 sm:top-2 sm:size-8 pointer-coarse:size-11"
            >
              <X aria-hidden="true" className="size-4" />
            </DialogPrimitive.Close>
          </TooltipTrigger>

          <TooltipContent>{t('close')}</TooltipContent>
        </Tooltip>
      </DialogPrimitive.Content>
    </DialogPortal>
  );
};

const DialogHeader = ({ className, ...props }: React.ComponentProps<'div'>) => (
  <div
    className={cn(
      'flex shrink-0 flex-col space-y-1.5 border-b border-transparent px-5 pt-5 pb-3 text-left transition-colors group-has-data-scrolled/dialog:border-border',
      className
    )}
    {...props}
  />
);

const DialogBody = ({
  className,
  onScroll,
  ...props
}: React.ComponentProps<'div'>) => (
  <div
    className={cn(
      'grid min-h-0 flex-1 grid-cols-1 content-start gap-4 overflow-y-auto overscroll-contain px-5 pt-3 pb-4',
      className
    )}
    onScroll={(event) => {
      const body = event.currentTarget;

      body.toggleAttribute('data-scrolled', body.scrollTop > 0);
      onScroll?.(event);
    }}
    {...props}
  />
);

const DialogFooter = ({ className, ...props }: React.ComponentProps<'div'>) => (
  <div
    className={cn(
      'flex shrink-0 flex-col-reverse gap-2 border-t px-5 pt-4 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] sm:flex-row sm:justify-end sm:pb-5',
      className
    )}
    {...props}
  />
);

const DialogActionFooter = ({
  tools,
  children,
  className,
  ...props
}: React.ComponentProps<'div'> & Partial<Record<'tools', React.ReactNode>>) => (
  <DialogFooter
    className={cn(
      'flex-col-reverse items-stretch sm:flex-row sm:flex-wrap sm:items-center',
      className
    )}
    {...props}
  >
    {tools && <div className="flex gap-1 sm:mr-auto">{tools}</div>}

    {children && (
      <div className="flex flex-col-reverse gap-2 max-sm:w-full sm:ml-auto sm:flex-row">
        {children}
      </div>
    )}
  </DialogFooter>
);

const DialogTitle = ({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Title>) => (
  <DialogPrimitive.Title
    className={cn(
      'pr-10 text-lg font-semibold leading-tight tracking-tight sm:pr-8',
      className
    )}
    {...props}
  />
);

const DialogDescription = ({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Description>) => (
  <DialogPrimitive.Description
    className={cn('text-sm text-muted-foreground', className)}
    {...props}
  />
);

export {
  Dialog,
  DialogActionFooter,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger
};
