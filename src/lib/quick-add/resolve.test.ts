import { describe, it, expect } from "vitest";
import { resolveItem, guessCategory, nameVariants } from "./resolve";
import { parseShoppingText } from "./parse";

const locations = [
  { id: "fridge", name: "Refrigerator" },
  { id: "pantry", name: "Pantry" },
  { id: "freezer", name: "Freezer" },
  { id: "counter", name: "Countertop" },
];
const resolve = (text: string, catalog = [] as Parameters<typeof resolveItem>[1]) =>
  resolveItem(parseShoppingText(text)[0], catalog, locations, "2026-12-10");

describe("resolveItem", () => {
  it("fills in place, state and expiry for a known food", () => {
    const eggs = resolve("10 eggs");
    expect(eggs).toMatchObject({ name: "eggs", category: "eggs", locationId: "fridge", state: "unopened", quantity: 10, known: "rule" });
    expect(eggs.estimate.maxDate).toBe("2027-01-14"); // 35 days from purchase
  });

  it("matches singular/plural and German names to the same rule", () => {
    expect(resolve("carrot").name).toBe("carrots");
    expect(resolve("Spinat").name).toBe("spinach");
    expect(resolve("Eier").locationId).toBe("fridge");
  });

  it("keeps bananas on the countertop and pasta in the pantry", () => {
    expect(resolve("bananas")).toMatchObject({ locationId: "counter", category: "fruit", state: "raw" });
    expect(resolve("pasta").locationId).toBe("pantry");
  });

  it("prefers what the household chose before", () => {
    const catalog = [{ id: "i1", name: "Bananas", category: "fruit", defaultLocationId: "fridge", defaultUnit: "pcs" }];
    expect(resolve("bananas", catalog)).toMatchObject({ name: "Bananas", locationId: "fridge", known: "catalog" });
  });

  it("shows no expiry rather than inventing one for unknown foods", () => {
    const r = resolve("dragon fruit");
    expect(r.known).toBe("guess");
    expect(r.category).toBe("fruit");
    expect(r.estimate.maxDate).toBeUndefined();
  });

  it("does not invent an estimate for unopened oat milk (only opened/homemade rules exist)", () => {
    const r = resolve("oat milk");
    expect(r.locationId).toBe("fridge");
    expect(r.estimate.maxDate).toBeUndefined();
  });
});

describe("guessCategory", () => {
  it("puts spreads and sauces before their main ingredient", () => {
    expect(guessCategory("peanut butter")).toBe("oils/sauces");
    expect(guessCategory("tomato sauce")).toBe("oils/sauces");
    expect(guessCategory("frozen peas")).toBe("frozen food");
  });
});

describe("nameVariants", () => {
  it("covers common English plurals", () => {
    expect(nameVariants("berries")).toContain("berry");
    expect(nameVariants("tomato")).toContain("tomatoes");
  });
});
