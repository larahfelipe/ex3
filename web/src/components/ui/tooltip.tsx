'use client';

import * as React from 'react';

import * as TooltipPrimitive from '@radix-ui/react-tooltip';

import { createLongPress } from '@/lib/long-press';
import { cn } from '@/lib/utils';

type PressedTooltip = Record<'show' | 'hide', VoidFunction>;

const PressedTooltipContext = React.createContext<PressedTooltip | null>(null);

const TooltipProvider = ({
  delayDuration = 400,
  ...props
}: React.ComponentProps<typeof TooltipPrimitive.Provider>) => (
  <TooltipPrimitive.Provider delayDuration={delayDuration} {...props} />
);

const Tooltip = ({
  open,
  defaultOpen = false,
  onOpenChange,
  ...props
}: React.ComponentProps<typeof TooltipPrimitive.Root>) => {
  const [isOpen, setIsOpen] = React.useState(defaultOpen);
  const isControlled = open !== undefined;
  const pressed = React.useMemo(
    () =>
      isControlled
        ? null
        : { show: () => setIsOpen(true), hide: () => setIsOpen(false) },
    [isControlled]
  );

  return (
    <PressedTooltipContext value={pressed}>
      <TooltipPrimitive.Root
        open={open ?? isOpen}
        onOpenChange={(next) => {
          if (!isControlled) setIsOpen(next);

          onOpenChange?.(next);
        }}
        {...props}
      />
    </PressedTooltipContext>
  );
};

const TooltipTrigger = ({
  onFocus,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerCancel,
  onClickCapture,
  onContextMenu,
  ...props
}: React.ComponentProps<typeof TooltipPrimitive.Trigger>) => {
  const pressed = React.use(PressedTooltipContext);
  const longPress = React.useMemo(
    () =>
      pressed &&
      createLongPress({ onLongPress: pressed.show, onEnd: pressed.hide }),
    [pressed]
  );

  React.useEffect(() => () => longPress?.dispose(), [longPress]);

  return (
    <TooltipPrimitive.Trigger
      onFocus={(event) => {
        onFocus?.(event);

        if (!event.currentTarget.matches(':focus-visible'))
          event.preventDefault();
      }}
      onPointerDown={(event) => {
        onPointerDown?.(event);

        if (event.pointerType !== 'touch' || longPress === null) return;

        const trigger = event.currentTarget;

        longPress.start(
          event.pointerId,
          { x: event.clientX, y: event.clientY },
          () =>
            trigger.isConnected &&
            trigger.getAttribute('aria-expanded') !== 'true'
        );
      }}
      onPointerMove={(event) => {
        onPointerMove?.(event);
        longPress?.move(event.pointerId, {
          x: event.clientX,
          y: event.clientY
        });
      }}
      onPointerUp={(event) => {
        onPointerUp?.(event);
        longPress?.release(event.pointerId);
      }}
      onPointerCancel={(event) => {
        onPointerCancel?.(event);
        longPress?.cancel();
      }}
      onClickCapture={(event) => {
        onClickCapture?.(event);

        if (!longPress?.takeClick()) return;

        event.preventDefault();
        event.stopPropagation();
      }}
      onContextMenu={(event) => {
        onContextMenu?.(event);

        if (longPress?.isPressing()) event.preventDefault();
      }}
      {...props}
    />
  );
};

const TooltipContent = ({
  className,
  sideOffset = 6,
  collisionPadding = 8,
  ...props
}: React.ComponentProps<typeof TooltipPrimitive.Content>) => (
  <TooltipPrimitive.Portal>
    <TooltipPrimitive.Content
      sideOffset={sideOffset}
      collisionPadding={collisionPadding}
      className={cn(
        'z-50 max-w-[min(20rem,var(--radix-tooltip-content-available-width))] rounded-md border bg-popover px-2.5 py-1.5 text-xs text-popover-foreground shadow-elevated wrap-anywhere',
        'data-[state=delayed-open]:animate-in data-[state=instant-open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=delayed-open]:fade-in-0 data-[state=instant-open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=delayed-open]:zoom-in-95',
        className
      )}
      {...props}
    />
  </TooltipPrimitive.Portal>
);

export { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger };
