/** Move to the next or previous photo, wrapping around at the ends. */
export function stepIndex(
  index: number,
  count: number,
  direction: 1 | -1,
): number {
  if (count <= 0) return 0;
  return (index + direction + count) % count;
}
