import { cn } from "@/lib/utils";
import type { FreshnessResult } from "@/lib/shelf-life/engine";

const styles: Record<string, string> = {
  green: "pill pill-green",
  yellow: "pill pill-yellow",
  orange: "pill pill-orange",
  red: "pill pill-red",
  gray: "pill pill-gray",
};

export function FreshnessPill({ f }: { f: FreshnessResult }) {
  return (
    <span className={cn(styles[f.status] || "pill pill-gray")} title={f.kind ? `${f.kind}${f.qualityOrSafety ? ` (${f.qualityOrSafety})` : ""}` : undefined}>
      <span className="w-1.5 h-1.5 rounded-full bg-current" />
      {f.label}{typeof f.daysLeft === "number" ? ` (${f.daysLeft < 0 ? `${Math.abs(f.daysLeft)}d past` : `${f.daysLeft}d`})` : ""}
    </span>
  );
}
