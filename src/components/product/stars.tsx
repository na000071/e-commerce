/** A rating as five stars. The words are what screen readers get. */
export function Stars({ rating }: { rating: number }) {
  const full = Math.round(rating);
  return (
    <span role="img" aria-label={`${Number(rating.toFixed(1))} out of 5 stars`} className="tracking-wider text-terracotta-dark">
      {"★".repeat(full)}
      {"☆".repeat(5 - full)}
    </span>
  );
}
