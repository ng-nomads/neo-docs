/** A number with thousands marks and an optional unit: 12345 -> "12,345 kB". */
export function formatNumber(value: number, unit = ''): string {
  const text = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 }).format(value);
  return unit ? `${text} ${unit}` : text;
}

/** The share of a part in a total, as a percent text: 25 of 200 -> "12.5 %". */
export function formatShare(part: number, total: number): string {
  return total ? `${formatNumber((part / total) * 100)} %` : '0 %';
}
