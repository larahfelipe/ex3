import type { Portfolio } from '@/app/api/v1/portfolios';
import type { Maybe } from '@/types';

export type DeletionConsequence =
  | (Record<'kind', 'mainSuccessor'> &
      Record<'name', string> &
      Record<'isShownNext', boolean>)
  | (Record<'kind', 'activeFallback'> & Record<'name', string | null>);

export const deletionConsequenceOf = (
  portfolio: Portfolio,
  listedPortfolios: ReadonlyArray<Portfolio>,
  activePortfolioId: Maybe<Portfolio['id']>
): DeletionConsequence | null => {
  const isActive = portfolio.id === activePortfolioId;
  const remaining = listedPortfolios.filter(({ id }) => id !== portfolio.id);

  if (portfolio.isMain) {
    const successor = remaining.at(0);

    return successor === undefined
      ? null
      : { kind: 'mainSuccessor', name: successor.name, isShownNext: isActive };
  }

  if (!isActive) return null;

  return {
    kind: 'activeFallback',
    name: remaining.find(({ isMain }) => isMain)?.name ?? null
  };
};
