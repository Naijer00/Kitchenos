import { cn } from "@/lib/utils";

const map: Record<string, string> = {
  full: "bg-[var(--sage-soft)] text-[var(--sage-dark)]",
  half: "bg-[var(--bg-muted)] text-[var(--fg-muted)]",
  low: "bg-[var(--warn-soft)] text-[var(--warn-text)]",
  empty: "bg-[var(--danger-soft)] text-[var(--danger-text)]",
};
const labels: Record<string, string> = { full: "Full", half: "Half full", low: "Running low", empty: "Empty" };

export function StockBadge({ level }: { level: string }) {
  return <span className={cn("inline-flex px-2.5 py-1 rounded-full text-[11px] font-semibold", map[level] || map.full)}>{labels[level] || level}</span>;
}
