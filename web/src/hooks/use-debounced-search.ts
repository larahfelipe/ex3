import { useEffect, useRef, useState } from 'react';

const SEARCH_DEBOUNCE_MS = 300;

export const useDebouncedSearch = (
  search: string | undefined,
  onSearch: (search: string | undefined) => void
) => {
  const [input, setInput] = useState(() => search ?? '');
  const committedSearch = useRef(search);
  const term = input.trim() || undefined;

  useEffect(() => {
    if (term === search) return;

    const timeout = setTimeout(() => {
      committedSearch.current = term;
      onSearch(term);
    }, SEARCH_DEBOUNCE_MS);

    return () => clearTimeout(timeout);
  }, [term, search, onSearch]);

  useEffect(() => {
    if (search === committedSearch.current) return;

    committedSearch.current = search;
    setInput(search ?? '');
  }, [search]);

  return [input, setInput] as const;
};
