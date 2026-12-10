// End-to-end checks of inventory batches against a real, throw-away SQLite database.
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import fs from "fs";
import os from "os";
import path from "path";

let q: typeof import("./queries");
let dir: string;
const cwd = process.cwd();

beforeAll(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "kitchenos-test-"));
  process.chdir(dir); // the database lives in <cwd>/data
  q = await import("./queries");
  await q.ensureReady();
});
afterAll(() => {
  process.chdir(cwd);
  fs.rmSync(dir, { recursive: true, force: true });
});

const hid = () => q.getHouseholdId();
const loc = (name: string) => q.listLocations(hid()).find((l) => l.name === name)!.id;
const batch = (id: string) => q.getBatch(hid(), id)!.batch;
const events = (id: string) => q.exportHouseholdData(hid()).data.batchEvents.filter((e) => e.batchId === id).map((e) => e.eventType);
const isoDaysFromToday = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

describe("inventory batches", () => {
  it("a fresh install has sample recipes, stores and a grocery list straight away", () => {
    expect(q.listRecipes(hid()).length).toBeGreaterThan(0);
    expect(q.listSupermarkets(hid()).length).toBeGreaterThan(0);
    expect(q.getActiveGroceryList(hid())).toBeTruthy();
  });

  it("adds a batch with an automatic estimate and keeps batches separate", () => {
    const a = q.createBatch(hid(), { name: "Eggs", category: "eggs", locationId: loc("Refrigerator"), quantity: 10, unit: "pcs", stockLevel: "full", state: "unopened", purchaseDate: isoDaysFromToday(-1) });
    const b = q.createBatch(hid(), { name: "Eggs", category: "eggs", locationId: loc("Refrigerator"), quantity: 6, unit: "pcs", stockLevel: "full", state: "unopened", purchaseDate: isoDaysFromToday(-10) });
    expect(batch(a).estimatedMaxDate).toBe(isoDaysFromToday(34));
    expect(batch(b).estimatedMaxDate).toBe(isoDaysFromToday(25));
    expect(a).not.toBe(b);
  });

  it("quick stock updates keep history", () => {
    const id = q.createBatch(hid(), { name: "Rice", category: "grains", locationId: loc("Pantry"), quantity: 1, unit: "kg", stockLevel: "full", state: "unopened", purchaseDate: isoDaysFromToday(0) });
    q.updateStockLevel(hid(), id, "low");
    expect(batch(id).stockLevel).toBe("low");
    expect(events(id)).toContain("status_changed");
  });

  it("opening records the date and restarts nothing that was already counting", () => {
    const id = q.createBatch(hid(), { name: "Milk", category: "dairy and alternatives", locationId: loc("Refrigerator"), quantity: 1, unit: "L", stockLevel: "full", state: "unopened", purchaseDate: isoDaysFromToday(-3) });
    const before = batch(id).estimatedMaxDate!;
    q.updateBatch(hid(), id, { state: "opened" });
    const after = batch(id);
    expect(after.openedDate).toBe(isoDaysFromToday(0));
    expect(events(id)).toContain("opened");
    // milk is a safety estimate: opening must not push the deadline later
    expect(after.estimatedMaxDate! <= before).toBe(true);
  });

  it("freezing pauses the clock and thawing resumes it (safety capped at 2 days)", () => {
    const id = q.createBatch(hid(), { name: "Milk", category: "dairy and alternatives", locationId: loc("Refrigerator"), quantity: 1, unit: "L", stockLevel: "full", state: "unopened", purchaseDate: isoDaysFromToday(-2) });
    q.updateBatch(hid(), id, { state: "frozen", locationId: loc("Freezer") });
    const frozen = q.getBatch(hid(), id)!;
    expect(frozen.batch.estimatedMaxDate).toBeNull();
    expect(events(id)).toContain("frozen");
    q.updateBatch(hid(), id, { quantity: 0.5 }); // an ordinary edit keeps the frozen state
    q.updateBatch(hid(), id, { state: "thawed", locationId: loc("Refrigerator") });
    const thawed = batch(id);
    expect(thawed.estimateSource).toBe("thawed");
    expect(thawed.estimatedMaxDate).toBe(isoDaysFromToday(2));
    q.updateBatch(hid(), id, { notes: "for pancakes" });
    expect(batch(id).estimatedMaxDate).toBe(isoDaysFromToday(2));
  });

  it("thawing something with no known deadline stays Unknown", () => {
    const id = q.createBatch(hid(), { name: "Mystery soup", category: "leftovers", locationId: loc("Freezer"), quantity: 1, unit: "container", stockLevel: "full", state: "cooked" });
    q.updateBatch(hid(), id, { state: "frozen" });
    q.updateBatch(hid(), id, { state: "thawed" });
    expect(batch(id).estimatedMaxDate).toBeNull();
  });

  it("removing a batch keeps it in history with a reason", () => {
    const id = q.createBatch(hid(), { name: "Spinach", category: "vegetables", locationId: loc("Refrigerator"), quantity: 1, unit: "bag", stockLevel: "full", state: "raw", purchaseDate: isoDaysFromToday(0) });
    q.deleteBatch(hid(), id, "discarded");
    const b = batch(id);
    expect(b.removedAt).not.toBeNull();
    expect(b.removalReason).toBe("discarded");
    expect(q.listInventory(hid()).some((r) => r.batch.id === id)).toBe(false);
  });

  it("removing sample data leaves the household's own items alone", () => {
    const mine = q.createBatch(hid(), { name: "Tofu", category: "plant-based proteins", locationId: loc("Refrigerator"), quantity: 200, unit: "g", stockLevel: "full", state: "unopened", purchaseDate: isoDaysFromToday(0) });
    q.deleteSampleData(hid());
    const left = q.listInventory(hid());
    expect(left.some((r) => r.batch.isSample)).toBe(false);
    expect(left.some((r) => r.batch.id === mine)).toBe(true);
  });
});

describe("quick add", () => {
  it("previews items with place and estimate, then saves them and ticks the grocery list", () => {
    const list = q.getActiveGroceryList(hid());
    q.addGroceryItem(hid(), list.id, { name: "Bananas" });
    const preview = q.previewQuickAdd(hid(), "a dozen eggs, some bananas and 2 bags of spinach");
    expect(preview.map((p) => p.name.toLowerCase())).toEqual(["eggs", "bananas", "spinach"]);
    expect(preview[0].quantity).toBe(12);
    expect(preview.every((p) => p.locationId)).toBe(true);

    const before = q.listInventory(hid()).length;
    const res = q.saveQuickAdd(hid(), preview, isoDaysFromToday(0), true);
    expect(res.ids).toHaveLength(3);
    expect(res.ticked).toBe(1);
    expect(q.listInventory(hid()).length).toBe(before + 3);
  });

  it("saves nothing if one item is invalid", () => {
    const before = q.listInventory(hid()).length;
    expect(() => q.saveQuickAdd(hid(), [
      { name: "Apples", category: "fruit", locationId: loc("Countertop"), state: "raw", quantity: 4, unit: "pcs" },
      { name: "Pears", category: "fruit", locationId: "no-such-place", state: "raw", quantity: 4, unit: "pcs" },
    ], isoDaysFromToday(0), false)).toThrow();
    expect(q.listInventory(hid()).length).toBe(before);
  });
});
