import { useZCodeIntl } from "@/i18n/IntlProvider.js";
import { formatCacheHitPercent } from "@/v4/telemetry/zkali-dsh/index.js";
export function useUsageLabels() {
  const { intl, locale } = useZCodeIntl();
  const label = (id: string, values?: Record<string, string | number>) =>
    intl.formatMessage({ id: "settings.usage.cards." + id }, values);
  const integer = (n: number) => n.toLocaleString(locale);
  const compact = (n: number) =>
    new Intl.NumberFormat(locale, { notation: "compact", maximumFractionDigits: 1 }).format(n);
  return { label, locale, integer, compact };
}
export const card =
  "zk-usage-card min-w-0 overflow-hidden rounded-xl border border-border bg-card p-4 @2xl:p-5";
export const control =
  "inline-flex min-h-8 min-w-0 items-center justify-center gap-1.5 rounded-lg px-2.5 text-ui-sm font-medium text-foreground-subtle transition-colors hover:bg-hover hover:text-foreground aria-pressed:bg-card aria-pressed:text-foreground aria-pressed:shadow-xs disabled:opacity-50";
export const title = "flex min-w-0 items-center gap-2 text-ui-base font-semibold text-foreground";
export const accents = ["var(--u-sea)", "var(--u-blue)", "var(--u-lilac)", "var(--u-gold)"];
export function pct(read: number | undefined, input: number) {
  if (!input || read === undefined || read < 0 || read > input) return "—";
  const value = formatCacheHitPercent(read, input);
  return value === null ? "—" : value + "%";
}
