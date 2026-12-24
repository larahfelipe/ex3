import type { Portfolio } from '@/app/api/v1/portfolios';
import type { Maybe } from '@/types';

export type MoveDirection = 'up' | 'down';

export const arrangedPortfolios = (
  portfolios: ReadonlyArray<Portfolio>,
  draft: Maybe<ReadonlyArray<Portfolio['id']>>
): ReadonlyArray<Portfolio> => {
  if (!draft) return portfolios;

  const byId = new Map(
    portfolios.map((portfolio) => [portfolio.id, portfolio])
  );
  const drafted = new Set(draft);

  return [
    ...draft.flatMap((id) => byId.get(id) ?? []),
    ...portfolios.filter(({ id }) => !drafted.has(id))
  ];
};

export const movedOrder = (
  ids: ReadonlyArray<Portfolio['id']>,
  id: Portfolio['id'],
  direction: MoveDirection
): ReadonlyArray<Portfolio['id']> => {
  const from = ids.indexOf(id);
  const to = direction === 'up' ? from - 1 : from + 1;

  if (from === -1 || to < 0 || to >= ids.length) return ids;

  return ids.with(from, ids[to]).with(to, id);
};

export const isSameOrder = (
  first: ReadonlyArray<Portfolio['id']>,
  second: ReadonlyArray<Portfolio['id']>
) =>
  first.length === second.length &&
  first.every((id, index) => id === second[index]);
