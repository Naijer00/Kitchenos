import { describe, it, expect } from "vitest";
import { parseShoppingText } from "./parse";

const names = (t: string) => parseShoppingText(t).map((i) => i.name);

describe("parseShoppingText", () => {
  it("splits on commas, new lines and 'and'", () => {
    expect(names("oat milk, eggs\nspinach and bananas")).toEqual(["oat milk", "eggs", "spinach", "bananas"]);
  });

  it("reads numbers and units", () => {
    expect(parseShoppingText("2 litres of oat milk")[0]).toMatchObject({ name: "oat milk", quantity: 2, unit: "L" });
    expect(parseShoppingText("500g tofu")[0]).toMatchObject({ name: "tofu", quantity: 500, unit: "g" });
    expect(parseShoppingText("1,5 kg potatoes")[0]).toMatchObject({ name: "potatoes", quantity: 1.5, unit: "kg" });
    expect(parseShoppingText("2 bags of spinach")[0]).toMatchObject({ name: "spinach", quantity: 2, unit: "bag" });
    expect(parseShoppingText("10 eggs")[0]).toMatchObject({ name: "eggs", quantity: 10, unit: "pcs" });
  });

  it("understands spoken number words", () => {
    expect(parseShoppingText("a dozen eggs")[0]).toMatchObject({ name: "eggs", quantity: 12 });
    expect(parseShoppingText("half a dozen eggs")[0]).toMatchObject({ quantity: 6 });
    expect(parseShoppingText("three bottles of water")[0]).toMatchObject({ name: "water", quantity: 3, unit: "bottle" });
    expect(parseShoppingText("a bunch of herbs")[0]).toMatchObject({ name: "herbs", quantity: 1, unit: "bunch" });
  });

  it("drops filler words people say", () => {
    expect(names("I bought some spinach and also some bananas too")).toEqual(["spinach", "bananas"]);
  });

  it("leaves quantity empty when none was said", () => {
    expect(parseShoppingText("spinach")[0]).toEqual({ raw: "spinach", name: "spinach" });
  });

  it("handles German dictation", () => {
    expect(parseShoppingText("zwei Flaschen Milch und Eier")).toMatchObject([
      { name: "milch", quantity: 2, unit: "bottle" },
      { name: "eier" },
    ]);
  });

  it("ignores empty input", () => {
    expect(parseShoppingText(" , ,\n ")).toEqual([]);
  });
});
