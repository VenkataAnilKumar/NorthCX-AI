/** The periods a page of figures can cover, in days. */
export const PERIODS = [7, 30, 90];

/** The top of an axis: the next round number that splits into even halves. */
export const axisTop = (largest: number) => {
  if (largest <= 2) return 2;
  const power = 10 ** Math.floor(Math.log10(largest));
  const top = [1, 1.2, 1.6, 2, 4, 6, 8, 10]
    .map((step) => Math.round(step * power))
    .find((value) => value >= largest)!;
  return top % 2 === 0 ? top : top * 2;
};

/** The top of an axis for amounts of money, which can be far below one. */
export const moneyTop = (largest: number) => {
  if (largest <= 0) return 1;
  const power = 10 ** Math.floor(Math.log10(largest));
  // Rounded, because 0.1 * 6 is not quite 0.6.
  return [1, 2, 4, 6, 8, 10]
    .map((step) => Number((step * power).toPrecision(2)))
    .find((value) => value >= largest)!;
};

/** The agent server counts days in UTC. */
export const dayName = (start: number, style: 'long' | 'short' = 'short') =>
  new Date(start * 1000).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
    ...(style === 'long' && { weekday: 'long' }),
  });
