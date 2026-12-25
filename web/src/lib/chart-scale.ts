const ROUND_LEADS = [1, 1.2, 1.5, 2, 3, 4, 5, 6, 8, 10] as const;

export const roundCeilingOf = (amount: number) => {
  if (!Number.isFinite(amount) || amount <= 0) return 0;

  const magnitude = 10 ** Math.floor(Math.log10(amount));
  const lead = ROUND_LEADS.find((candidate) => amount <= candidate * magnitude);

  return Number(((lead ?? 10) * magnitude).toPrecision(2));
};
