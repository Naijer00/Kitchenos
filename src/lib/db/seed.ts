import { db, schema } from "./index";
import { SHELF_LIFE_RULES } from "../shelf-life/rules";
import { estimateForBatch } from "../shelf-life/engine";
import { randomUUID as uuid } from "crypto";
import { daysAgoISO } from "../date";
import { and, eq } from "drizzle-orm";

const now = () => new Date().toISOString();
const daysAgo = (n: number) => daysAgoISO(n);

function ensurePhase3Defaults(householdId: string) {
  const existing = db.select().from(schema.recipes).where(eq(schema.recipes.householdId, householdId)).all();
  if (existing.length > 0) return;
  const now = new Date().toISOString();
  const samples = [
    {
      title: "Spinach & Tofu Scramble", description: "Quick savory breakfast/lunch using common fridge staples.", servings: 2, prepMinutes: 5, cookMinutes: 10,
      tags: ["quick","vegan","breakfast"], instructions: "Press tofu lightly and crumble.\nSauté spinach until wilted.\nAdd tofu, season with salt, pepper, and turmeric.\nCook 5-7 minutes and serve.",
      ingredients: [
        { name: "Tofu", quantity: 200, unit: "g" }, { name: "Spinach", quantity: 1, unit: "bag" }, { name: "Olive oil", quantity: 1, unit: "tbsp" }, { name: "Salt", quantity: null, unit: "", optional: true },
      ],
    },
    {
      title: "Yogurt Banana Bowl", description: "Easy snack using items that expire sooner.", servings: 1, prepMinutes: 3, cookMinutes: 0,
      tags: ["snack","quick","no-cook"], instructions: "Slice banana.\nAdd yogurt to a bowl.\nTop with banana and any pantry toppings.",
      ingredients: [
        { name: "Yogurt", quantity: 1, unit: "cup" }, { name: "Bananas", quantity: 1, unit: "pcs" }, { name: "Oats", quantity: 30, unit: "g", optional: true },
      ],
    },
    {
      title: "Simple Fried Rice", description: "Uses leftover cooked rice.", servings: 2, prepMinutes: 5, cookMinutes: 10,
      tags: ["leftovers","dinner"], instructions: "Heat oil in a pan.\nAdd vegetables and cook briefly.\nAdd cooked rice and soy sauce.\nStir-fry until hot.",
      ingredients: [
        { name: "Cooked rice", quantity: 1, unit: "container" }, { name: "Frozen vegetables", quantity: 150, unit: "g" }, { name: "Soy sauce", quantity: 1, unit: "tbsp" }, { name: "Olive oil", quantity: 1, unit: "tbsp" },
      ],
    },
  ];
  for (const r of samples) {
    const id = uuid();
    db.insert(schema.recipes).values({ id, householdId, title: r.title, description: r.description, servings: r.servings, prepMinutes: r.prepMinutes, cookMinutes: r.cookMinutes, tags: JSON.stringify(r.tags), instructions: r.instructions, notes: null, isFavorite: false, isSample: true, createdAt: now, updatedAt: now }).run();
    r.ingredients.forEach((ing, i) => {
      db.insert(schema.recipeIngredients).values({ id: uuid(), recipeId: id, name: ing.name, quantity: ing.quantity ?? null, unit: ing.unit || "", optional: !!(ing as {optional?:boolean}).optional, note: null, sortOrder: i }).run();
    });
  }
}

function ensurePhase2Defaults(householdId: string) {
  const stores = db.select().from(schema.supermarkets).where(eq(schema.supermarkets.householdId, householdId)).all();
  if (stores.length === 0) {
    ["REWE", "Lidl", "Aldi", "Edeka", "Kaufland"].forEach((name, i) => {
      db.insert(schema.supermarkets).values({ id: uuid(), householdId, name, sortOrder: i }).run();
    });
  }
  const lists = db.select().from(schema.groceryLists).where(eq(schema.groceryLists.householdId, householdId)).all();
  if (lists.length === 0) {
    db.insert(schema.groceryLists).values({ id: uuid(), householdId, name: "My Grocery List", supermarketId: null, status: "active", createdAt: now() }).run();
  }
  const prefs = db.select().from(schema.preferences).where(eq(schema.preferences.householdId, householdId)).all();
  if (prefs.length === 0) {
    for (const key of ["reminders.lowStock", "reminders.storage", "reminders.leftovers"]) {
      db.insert(schema.preferences).values({ id: uuid(), householdId, key, value: "true" }).run();
    }
  }
  const purchaseCount = db.select().from(schema.purchases).where(eq(schema.purchases.householdId, householdId)).all().length;
  if (purchaseCount === 0) {
    const samplePurchases = [
      { name: "Milk", category: "dairy and alternatives", qty: 1, unit: "L", price: 1.29, store: "REWE", date: daysAgo(3) },
      { name: "Eggs", category: "eggs", qty: 10, unit: "pcs", price: 2.99, store: "REWE", date: daysAgo(10) },
      { name: "Spinach", category: "vegetables", qty: 1, unit: "bag", price: 1.49, store: "Lidl", date: daysAgo(5) },
      { name: "Yogurt", category: "dairy and alternatives", qty: 1, unit: "cup", price: 0.89, store: "Lidl", date: daysAgo(6) },
      { name: "Tofu", category: "plant-based proteins", qty: 200, unit: "g", price: 2.19, store: "Aldi", date: daysAgo(4) },
      { name: "Rice", category: "grains", qty: 1, unit: "kg", price: 1.99, store: "Aldi", date: daysAgo(20) },
      { name: "Olive oil", category: "oils/sauces", qty: 500, unit: "ml", price: 8.99, store: "Edeka", date: daysAgo(40) },
      { name: "Bananas", category: "fruit", qty: 4, unit: "pcs", price: 1.19, store: "Kaufland", date: daysAgo(2) },
      { name: "Frozen vegetables", category: "frozen food", qty: 1, unit: "bag", price: 2.49, store: "REWE", date: daysAgo(30) },
    ];
    for (const p of samplePurchases) {
      db.insert(schema.purchases).values({ id: uuid(), householdId, name: p.name, category: p.category, quantity: p.qty, unit: p.unit, price: p.price, supermarket: p.store, purchasedAt: p.date, isSample: true, createdAt: now() }).run();
    }
  }
}

function syncShelfLifeRules() {
  const source = db.select().from(schema.shelfLifeSources).get();
  const sourceId = source?.id ?? uuid();
  if (!source) {
    db.insert(schema.shelfLifeSources).values({ id: sourceId, name: "USDA FoodKeeper / FoodSafety.gov", url: "https://www.foodsafety.gov/keep-food-safe/foodkeeper-app", accessedAt: "2026-12-05" }).run();
  }
  for (const r of SHELF_LIFE_RULES) {
    const exists = db.select({ id: schema.shelfLifeRules.id }).from(schema.shelfLifeRules)
      .where(and(
        eq(schema.shelfLifeRules.ingredientName, r.ingredientName.toLowerCase()),
        eq(schema.shelfLifeRules.locationName, r.locationName),
        eq(schema.shelfLifeRules.state, r.state),
      )).get();
    if (exists) continue;
    db.insert(schema.shelfLifeRules).values({
      id: uuid(), ingredientName: r.ingredientName.toLowerCase(), aliases: JSON.stringify(r.aliases || []),
      locationName: r.locationName, state: r.state, minDays: r.minDays ?? null, maxDays: r.maxDays,
      qualityOrSafety: r.qualityOrSafety, storageConditions: r.storageConditions ?? null, sourceId,
      sourceUrl: r.sourceUrl, verifiedAt: r.verifiedAt, notes: r.notes ?? null,
    }).run();
  }
}

export async function ensureSeed() {
  const existing = db.select().from(schema.households).all();
  if (existing.length > 0) {
    ensurePhase2Defaults(existing[0].id);
    ensurePhase3Defaults(existing[0].id);
    syncShelfLifeRules();
    return existing[0].id;
  }

  const householdId = uuid();
  db.insert(schema.households).values({ id: householdId, name: "My Household", createdAt: now() }).run();

  const locs = [
    { name: "Refrigerator", sort: 0 },
    { name: "Pantry", sort: 1 },
    { name: "Freezer", sort: 2 },
    { name: "Countertop", sort: 3 },
  ];
  const locIds: Record<string, string> = {};
  for (const l of locs) {
    const id = uuid();
    locIds[l.name.toLowerCase()] = id;
    db.insert(schema.locations).values({ id, householdId, name: l.name, isDefault: true, sortOrder: l.sort }).run();
  }

  // supermarkets + default grocery list + reminder preferences
  const storeNames = ["REWE", "Lidl", "Aldi", "Edeka", "Kaufland"];
  const storeIds: Record<string, string> = {};
  storeNames.forEach((name, i) => {
    const id = uuid();
    storeIds[name] = id;
    db.insert(schema.supermarkets).values({ id, householdId, name, sortOrder: i }).run();
  });
  db.insert(schema.groceryLists).values({ id: uuid(), householdId, name: "My Grocery List", supermarketId: null, status: "active", createdAt: now() }).run();
  const prefs: Array<[string, string]> = [
    ["reminders.lowStock", "true"],
    ["reminders.storage", "true"],
    ["reminders.leftovers", "true"],
  ];
  for (const [key, value] of prefs) {
    db.insert(schema.preferences).values({ id: uuid(), householdId, key, value }).run();
  }

  // source
  const sourceId = uuid();
  db.insert(schema.shelfLifeSources).values({ id: sourceId, name: "USDA FoodKeeper / FoodSafety.gov", url: "https://www.foodsafety.gov/keep-food-safe/foodkeeper-app", accessedAt: "2026-12-05" }).run();

  for (const r of SHELF_LIFE_RULES) {
    db.insert(schema.shelfLifeRules).values({
      id: uuid(),
      ingredientName: r.ingredientName.toLowerCase(),
      aliases: JSON.stringify(r.aliases || []),
      locationName: r.locationName,
      state: r.state,
      minDays: r.minDays ?? null,
      maxDays: r.maxDays,
      qualityOrSafety: r.qualityOrSafety,
      storageConditions: r.storageConditions ?? null,
      sourceId,
      sourceUrl: r.sourceUrl,
      verifiedAt: r.verifiedAt,
      notes: r.notes ?? null,
    }).run();
  }

  // sample ingredients + batches (clearly labeled)
  const samples: Array<{name:string; category:string; loc:string; state:string; qty:number; unit:string; stock:string; purchase?:string; opened?:string; prepared?:string; bestBefore?:string|null; useBy?:string|null}> = [
    { name: "Milk", category: "dairy and alternatives", loc: "refrigerator", state: "opened", qty: 1, unit: "L", stock: "half", purchase: daysAgo(3), opened: daysAgo(3) },
    { name: "Eggs", category: "eggs", loc: "refrigerator", state: "unopened", qty: 10, unit: "pcs", stock: "full", purchase: daysAgo(10) },
    { name: "Spinach", category: "vegetables", loc: "refrigerator", state: "raw", qty: 1, unit: "bag", stock: "low", purchase: daysAgo(5) },
    { name: "Yogurt", category: "dairy and alternatives", loc: "refrigerator", state: "opened", qty: 1, unit: "cup", stock: "low", purchase: daysAgo(6), opened: daysAgo(6) },
    { name: "Tofu", category: "plant-based proteins", loc: "refrigerator", state: "opened", qty: 200, unit: "g", stock: "half", purchase: daysAgo(4), opened: daysAgo(4) },
    { name: "Rice", category: "grains", loc: "pantry", state: "unopened", qty: 1, unit: "kg", stock: "full", purchase: daysAgo(20) },
    { name: "Olive oil", category: "oils/sauces", loc: "pantry", state: "opened", qty: 500, unit: "ml", stock: "half", purchase: daysAgo(40), opened: daysAgo(40) },
    { name: "Bananas", category: "fruit", loc: "countertop", state: "raw", qty: 4, unit: "pcs", stock: "half", purchase: daysAgo(2) },
    { name: "Cooked rice", category: "leftovers", loc: "refrigerator", state: "cooked", qty: 1, unit: "container", stock: "half", prepared: daysAgo(2) },
    { name: "Frozen vegetables", category: "frozen food", loc: "freezer", state: "frozen", qty: 1, unit: "bag", stock: "full", purchase: daysAgo(30) },
  ];

  for (const s of samples) {
    const ingId = uuid();
    const locId = locIds[s.loc];
    db.insert(schema.ingredients).values({ id: ingId, householdId, name: s.name, category: s.category, defaultLocationId: locId, defaultUnit: s.unit, isSample: true, createdAt: now() }).run();
    const est = estimateForBatch({ ingredientName: s.name, locationName: s.loc, state: s.state, purchaseDate: s.purchase, openedDate: s.opened, preparedDate: s.prepared, bestBeforeDate: s.bestBefore ?? undefined, useByDate: s.useBy ?? undefined });
    const batchId = uuid();
    db.insert(schema.inventoryBatches).values({
      id: batchId, householdId, ingredientId: ingId, locationId: locId, quantity: s.qty, unit: s.unit, stockLevel: s.stock,
      purchaseDate: s.purchase ?? null, openedDate: s.opened ?? null, preparedDate: s.prepared ?? null,
      bestBeforeDate: s.bestBefore ?? null, useByDate: s.useBy ?? null,
      estimatedMinDate: est.minDate ?? null, estimatedMaxDate: est.maxDate ?? null, estimateSource: est.source, estimateQualityOrSafety: est.qualityOrSafety ?? null,
      state: s.state, isSample: true, createdAt: now(), updatedAt: now(),
    }).run();
    db.insert(schema.batchEvents).values({ id: uuid(), batchId, householdId, eventType: "added", toLocationId: locId, toState: s.state, note: "Sample seed", createdAt: now() }).run();
  }

  // sample purchase history (clearly labeled)
  const samplePurchases: Array<{ name: string; category: string; qty: number; unit: string; price: number; store: string; date: string }> = [
    { name: "Milk", category: "dairy and alternatives", qty: 1, unit: "L", price: 1.29, store: "REWE", date: daysAgo(3) },
    { name: "Eggs", category: "eggs", qty: 10, unit: "pcs", price: 2.99, store: "REWE", date: daysAgo(10) },
    { name: "Spinach", category: "vegetables", qty: 1, unit: "bag", price: 1.49, store: "Lidl", date: daysAgo(5) },
    { name: "Yogurt", category: "dairy and alternatives", qty: 1, unit: "cup", price: 0.89, store: "Lidl", date: daysAgo(6) },
    { name: "Tofu", category: "plant-based proteins", qty: 200, unit: "g", price: 2.19, store: "Aldi", date: daysAgo(4) },
    { name: "Rice", category: "grains", qty: 1, unit: "kg", price: 1.99, store: "Aldi", date: daysAgo(20) },
    { name: "Olive oil", category: "oils/sauces", qty: 500, unit: "ml", price: 8.99, store: "Edeka", date: daysAgo(40) },
    { name: "Bananas", category: "fruit", qty: 4, unit: "pcs", price: 1.19, store: "Kaufland", date: daysAgo(2) },
    { name: "Frozen vegetables", category: "frozen food", qty: 1, unit: "bag", price: 2.49, store: "REWE", date: daysAgo(30) },
  ];
  for (const p of samplePurchases) {
    db.insert(schema.purchases).values({ id: uuid(), householdId, name: p.name, category: p.category, quantity: p.qty, unit: p.unit, price: p.price, supermarket: p.store, purchasedAt: p.date, isSample: true, createdAt: now() }).run();
  }

  // A brand-new install also needs the stores, grocery list, preferences and
  // sample recipes; previously these only appeared after the first restart.
  ensurePhase2Defaults(householdId);
  ensurePhase3Defaults(householdId);
  return householdId;
}

export function getDefaultHouseholdId() {
  const row = db.select().from(schema.households).get();
  if (row) return row.id;
  // seed synchronously-ish; ensureSeed is idempotent
  // but ensureSeed is async signature; run logic directly
  throw new Error("No household. Call ensureSeed() first.");
}
