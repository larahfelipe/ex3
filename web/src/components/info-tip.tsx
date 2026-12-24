import type { FC, ReactNode } from 'react';

import { Info } from 'lucide-react';

import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui';

type InfoTipProps = Record<'label', string> & Record<'children', ReactNode>;

type TextWithInfoTipProps = InfoTipProps & Record<'text', string>;

const lastSpaceOf = (text: string) => text.search(/\s\S*$/);

export const InfoTip: FC<InfoTipProps> = ({ label, children }) => (
  <Popover>
    <PopoverTrigger
      aria-label={label}
      className="relative -my-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-full text-muted-foreground ring-offset-background transition-colors before:absolute before:-inset-2.5 hover:text-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 data-[state=open]:text-foreground sm:before:-inset-1 pointer-coarse:before:-inset-2.5"
    >
      <Info aria-hidden="true" className="size-3.5" />
    </PopoverTrigger>

    <PopoverContent
      aria-label={label}
      className="w-72 max-w-[min(18rem,calc(100vw-1rem))] text-sm font-normal text-pretty"
    >
      {children}
    </PopoverContent>
  </Popover>
);

export const TextWithInfoTip: FC<TextWithInfoTipProps> = ({
  text,
  label,
  children
}) => (
  <>
    {text.slice(0, lastSpaceOf(text) + 1)}

    <span className="whitespace-nowrap">
      {text.slice(lastSpaceOf(text) + 1)}

      <span className="ml-0.5 inline-flex align-middle">
        <InfoTip label={label}>{children}</InfoTip>
      </span>
    </span>
  </>
);
