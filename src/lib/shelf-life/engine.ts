import { addDays, differenceInCalendarDays, parseISO, isValid } from "date-fns";
import { toLocalDateString } from "../date";
import { SHELF_LIFE_RULES, type Rule } from "./rules";

export type Freshness = "green" | "yellow" | "orange" | "red" | "gray";

export type Estimate = {
  minDate?: string;
  maxDate?: string;
  source: string; // rule key or "manual" or "unknown"
  qualityOrSafety?: "quality" | "safety";
  rule?: Rule;
  label: string;
};

export type BatchLike = {
  ingredientName: string;
  locationName: string;
  state: string;
  purchaseDate?: string | null;
  openedDate?: string | null;
  preparedDate?: string | null;
  bestBeforeDate?: string | null;
  useByDate?: string | null;
};

const norm = (s: string) => s.trim().toLowerCase();

export function findRule(ingredientName: string, locationName: string, state: string): Rule | undefined {
  const n = norm(ingredientName);
  const loc = norm(locationName);
  const st = norm(state);
  const candidates = SHELF_LIFE_RULES.filter((r) => {
    const names = [norm(r.ingredientName), ...(r.aliases || []).map(norm)];
    return names.includes(n);
  });
  // Only accept an exact location + state match. If none exists, show Unknown
  // rather than borrowing guidance from a different storage condition.
  return candidates.find((r) => r.locationName === loc && r.state === st);
}

function startDateFor(batch: BatchLike): { date: Date; basis: string } | null {
  const pick = (v?: string | null) => {
    if (!v) return null;
    const d = parseISO(v);
    return isValid(d) ? d : null;
  };
  const opened = pick(batch.openedDate);
  const prepared = pick(batch.preparedDate);
  const purchased = pick(batch.purchaseDate);

  const state = norm(batch.state);
  if (state === "opened" && opened) return { date: opened, basis: "opening" };
  if ((state === "cooked" || state === "homemade") && prepared) return { date: prepared, basis: "preparation" };
  if (prepared && (state === "cooked" || state === "homemade")) return { date: prepared, basis: "preparation" };
  if (opened && state === "opened") return { date: opened, basis: "opening" };
  if (purchased) return { date: purchased, basis: "purchase" };
  if (prepared) return { date: prepared, basis: "preparation" };
  if (opened) return { date: opened, basis: "opening" };
  return null;
}

const fmt = (d: Date) => toLocalDateString(d);

export function estimateForBatch(batch: BatchLike): Estimate {
  const rule = findRule(batch.ingredientName, batch.locationName, batch.state);
  if (!rule) return { source: "unknown", label: "No verified rule" };
  const start = startDateFor(batch);
  if (!start) return { source: "unknown", rule, label: "Missing start date", qualityOrSafety: rule.qualityOrSafety };
  const minDate = rule.minDays != null ? addDays(start.date, rule.minDays) : undefined;
  const maxDate = addDays(start.date, rule.maxDays);
  return {
    minDate: minDate ? fmt(minDate) : undefined,
    maxDate: fmt(maxDate),
    source: `${norm(rule.ingredientName)}|${rule.locationName}|${rule.state}`,
    qualityOrSafety: rule.qualityOrSafety,
    rule,
    label: `${rule.minDays ?? "?"}–${rule.maxDays} days (${rule.qualityOrSafety}) from ${start.basis}`,
  };
}

export type FreshnessResult = {
  status: Freshness;
  label: string;
  daysLeft?: number;
  daysSince?: number;
  basis?: string;
  kind?: "use-by" | "best-before" | "estimate";
  qualityOrSafety?: "quality" | "safety";
};

export function computeFreshness(batch: BatchLike & { estimatedMaxDate?: string | null; estimatedMinDate?: string | null; estimateQualityOrSafety?: string | null }, today = new Date()): FreshnessResult {
  const t = new Date(fmt(today));
  const parse = (v?: string | null) => { if (!v) return null; const d = parseISO(v); return isValid(d) ? d : null; };

  const state = norm(batch.state || "");
  const estMaxEarly = parse(batch.estimatedMaxDate);
  if (state === "frozen" && !estMaxEarly) {
    return { status: "gray", label: "Frozen (clock paused)", kind: "estimate" };
  }

  const useBy = state === "frozen" || (state === "thawed" && estMaxEarly) ? null : parse(batch.useByDate);
  if (useBy) {
    const daysLeft = differenceInCalendarDays(useBy, t);
    if (daysLeft < 0) return { status: "red", label: "Use-by passed", daysLeft, kind: "use-by", qualityOrSafety: "safety" };
    if (daysLeft <= 1) return { status: "orange", label: "Use by very soon", daysLeft, kind: "use-by", qualityOrSafety: "safety" };
    if (daysLeft <= 3) return { status: "yellow", label: "Use by soon", daysLeft, kind: "use-by", qualityOrSafety: "safety" };
    return { status: "green", label: "Within use-by", daysLeft, kind: "use-by", qualityOrSafety: "safety" };
  }

  const estMax = parse(batch.estimatedMaxDate);
  const estQ = batch.estimateQualityOrSafety === "safety" ? "safety" : batch.estimateQualityOrSafety === "quality" ? "quality" : undefined;
  if (estMax) {
    const daysLeft = differenceInCalendarDays(estMax, t);
    const kind = "estimate" as const;
    if (daysLeft < 0) return { status: "red", label: estQ === "safety" ? "Past safety estimate" : "Past quality estimate", daysLeft, kind, qualityOrSafety: estQ };
    if (daysLeft <= 1) return { status: "orange", label: "Use soon", daysLeft, kind, qualityOrSafety: estQ };
    if (daysLeft <= 3) return { status: "yellow", label: "Approaching limit", daysLeft, kind, qualityOrSafety: estQ };
    return { status: "green", label: "Within estimate", daysLeft, kind, qualityOrSafety: estQ };
  }

  const bestBefore = parse(batch.bestBeforeDate);
  if (bestBefore) {
    const daysLeft = differenceInCalendarDays(bestBefore, t);
    if (daysLeft < 0) return { status: "orange", label: "Past best-before (quality)", daysLeft, kind: "best-before", qualityOrSafety: "quality" };
    if (daysLeft <= 3) return { status: "yellow", label: "Best-before soon", daysLeft, kind: "best-before", qualityOrSafety: "quality" };
    return { status: "green", label: "Within best-before", daysLeft, kind: "best-before", qualityOrSafety: "quality" };
  }

  // no dates at all
  return { status: "gray", label: "Unknown", qualityOrSafety: undefined };
}

export function daysSince(dateStr?: string | null, today = new Date()): number | undefined {
  if (!dateStr) return undefined;
  const d = parseISO(dateStr);
  if (!isValid(d)) return undefined;
  return differenceInCalendarDays(new Date(fmt(today)), d);
}

// ---------------------------------------------------------------------------
// Freezing and thawing
// Freezing pauses the fridge clock (USDA: frozen food at -18°C stays safe; only
// quality declines). We record how many days were left when the item was
// frozen and resume from there on thawing, never from the original purchase.
// ---------------------------------------------------------------------------

/** Whole days left until `deadline` counted from `onDate` (0 if already passed). */
export function daysLeftOn(deadline: string | null | undefined, onDate: string): number | undefined {
  if (!deadline) return undefined;
  const d = parseISO(deadline);
  const on = parseISO(onDate);
  if (!isValid(d) || !isValid(on)) return undefined;
  return Math.max(0, differenceInCalendarDays(d, on));
}

/** USDA: food thawed in the fridge should be used within 1–2 days when the limit is about safety. */
export const THAWED_SAFETY_MAX_DAYS = 2;

/**
 * Estimate for a batch that was just thawed in the fridge.
 * `remainingAtFreeze` is how many days were left on its deadline when it was frozen.
 * Unknown history stays unknown; a safety deadline is never longer than 2 days after thawing.
 */
export function thawedEstimate(remainingAtFreeze: number | undefined, qualityOrSafety: "quality" | "safety" | undefined, thawDate: string): Estimate {
  if (remainingAtFreeze === undefined) return { source: "unknown", label: "Thawed; no deadline was known before freezing" };
  const days = qualityOrSafety === "safety" ? Math.min(remainingAtFreeze, THAWED_SAFETY_MAX_DAYS) : remainingAtFreeze;
  const start = parseISO(thawDate);
  return {
    maxDate: fmt(addDays(start, days)),
    source: "thawed",
    qualityOrSafety,
    label: `${days} day${days === 1 ? "" : "s"} after thawing (${qualityOrSafety ?? "quality"}; clock paused while frozen)`,
  };
}
