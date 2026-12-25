import type { FC } from 'react';

type PublicPageHeaderProps = Record<'title', string>;

export const PublicPageHeader: FC<PublicPageHeaderProps> = ({ title }) => (
  <header>
    <h1 className="font-display text-3xl leading-[1.05] font-semibold tracking-[-0.025em] text-balance sm:text-4xl">
      {title}
    </h1>
  </header>
);
