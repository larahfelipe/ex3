'use client';

import type * as React from 'react';

import { cn } from '@/lib/utils';

const CONTROLS = 'button, input, select, textarea';

/**
 * A double click on the label's text would select it; that click is kept
 * from selecting, unless it lands on a control inside the label.
 */
const keepDoubleClickFromSelecting = (
  event: React.MouseEvent<HTMLLabelElement>,
  onMouseDown?: React.MouseEventHandler<HTMLLabelElement>
) => {
  if ((event.target as Element).closest(CONTROLS)) return;

  onMouseDown?.(event);

  if (!event.defaultPrevented && event.detail > 1) event.preventDefault();
};

const Label = ({
  className,
  onMouseDown,
  ...props
}: React.ComponentProps<'label'>) => (
  // eslint-disable-next-line jsx-a11y/label-has-associated-control, jsx-a11y/no-noninteractive-element-interactions -- the call site passes `htmlFor`, and the handler only keeps a double click from selecting text: the click still reaches the control the label names
  <label
    className={cn(
      'text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70',
      className
    )}
    onMouseDown={(event) => keepDoubleClickFromSelecting(event, onMouseDown)}
    {...props}
  />
);

export { Label };
