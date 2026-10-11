// Values are stored with decimals and rounded only for display (CLAUDE.md).
const kcalFormat = new Intl.NumberFormat('es-PE', { maximumFractionDigits: 0 });

export function formatKcal(value: number): string {
  return kcalFormat.format(value);
}
