import { describe, it, expect } from "vitest";
import { estimateForBatch, computeFreshness, daysLeftOn, thawedEstimate, findRule } from "./engine";

const day = (iso: string) => new Date(iso + "T12:00:00");

describe("estimateForBatch", () => {
  it("estimates a recognised food from its purchase date", () => {
    const e = estimateForBatch({ ingredientName: "eggs", locationName: "Refrigerator", state: "unopened", purchaseDate: "2026-12-01" });
    expect(e).toMatchObject({ minDate: "2026-12-22", maxDate: "2027-01-05", qualityOrSafety: "safety" });
  });

  it("counts an opened item from the opening date, not the purchase date", () => {
    const e = estimateForBatch({ ingredientName: "milk", locationName: "Refrigerator", state: "opened", purchaseDate: "2026-12-01", openedDate: "2026-12-05" });
    expect(e.maxDate).toBe("2026-12-12");
  });

  it("counts a cooked item from the preparation date", () => {
    const e = estimateForBatch({ ingredientName: "cooked rice", locationName: "Refrigerator", state: "cooked", preparedDate: "2026-12-08" });
    expect(e.maxDate).toBeDefined();
    expect(e.label).toContain("preparation");
  });

  it("says Unknown for foods without a verified rule", () => {
    expect(estimateForBatch({ ingredientName: "dragon fruit", locationName: "Refrigerator", state: "raw", purchaseDate: "2026-12-01" }).source).toBe("unknown");
  });

  it("does not borrow a rule from a different storage place or state", () => {
    expect(findRule("milk", "pantry", "unopened")).toBeUndefined();
    expect(findRule("oat milk", "refrigerator", "unopened")).toBeUndefined();
  });

  it("never invents a date when the start date is missing", () => {
    const e = estimateForBatch({ ingredientName: "eggs", locationName: "Refrigerator", state: "unopened" });
    expect(e.maxDate).toBeUndefined();
    expect(e.label).toBe("Missing start date");
  });
});

describe("computeFreshness", () => {
  it("uses the manufacturer use-by date first", () => {
    const f = computeFreshness({ ingredientName: "milk", locationName: "Refrigerator", state: "unopened", useByDate: "2026-12-20", estimatedMaxDate: "2026-12-10" }, day("2026-12-12"));
    expect(f).toMatchObject({ status: "green", kind: "use-by" });
  });

  it("colours by days left at the boundaries", () => {
    const at = (d: string) => computeFreshness({ ingredientName: "x", locationName: "y", state: "unopened", useByDate: "2026-12-10" }, day(d)).status;
    expect(at("2026-12-06")).toBe("green");  // 4 days left
    expect(at("2026-12-07")).toBe("yellow"); // 3 days left
    expect(at("2026-12-09")).toBe("orange"); // 1 day left
    expect(at("2026-12-10")).toBe("orange"); // last day
    expect(at("2026-12-11")).toBe("red");    // passed
  });

  it("treats a passed best-before as a quality warning, not a safety failure", () => {
    const f = computeFreshness({ ingredientName: "pasta", locationName: "Pantry", state: "unopened", bestBeforeDate: "2026-12-01" }, day("2026-12-10"));
    expect(f).toMatchObject({ status: "orange", qualityOrSafety: "quality" });
  });

  it("shows Unknown in gray when there are no dates", () => {
    expect(computeFreshness({ ingredientName: "x", locationName: "y", state: "raw" }).status).toBe("gray");
  });

  it("does not turn a frozen item red because its use-by passed while frozen", () => {
    const f = computeFreshness({ ingredientName: "chicken", locationName: "Freezer", state: "frozen", useByDate: "2026-12-01" }, day("2026-12-20"));
    expect(f.status).toBe("gray");
    expect(f.label).toContain("Frozen");
  });
});

describe("freezing and thawing", () => {
  it("counts days left when frozen", () => {
    expect(daysLeftOn("2026-12-15", "2026-12-10")).toBe(5);
    expect(daysLeftOn("2026-12-01", "2026-12-10")).toBe(0);
    expect(daysLeftOn(null, "2026-12-10")).toBeUndefined();
  });

  it("resumes a quality clock after thawing instead of restarting it", () => {
    expect(thawedEstimate(5, "quality", "2027-02-01").maxDate).toBe("2027-02-06");
  });

  it("allows at most 2 days after thawing for safety deadlines", () => {
    expect(thawedEstimate(5, "safety", "2027-02-01").maxDate).toBe("2027-02-03");
    expect(thawedEstimate(1, "safety", "2027-02-01").maxDate).toBe("2027-02-02");
  });

  it("stays Unknown when no deadline was known before freezing", () => {
    expect(thawedEstimate(undefined, undefined, "2027-02-01")).toMatchObject({ source: "unknown" });
  });
});
