import { db, schema } from "./index";
import { eq, and, desc, asc, sql, isNull, inArray, gte, lte } from "drizzle-orm";
import { ensureSeed } from "./seed";
import { estimateForBatch, computeFreshness, daysSince, daysLeftOn, thawedEstimate } from "../shelf-life/engine";
import { randomUUID as uuid } from "crypto";
import { toLocalDateString } from "../date";
import { parseShoppingText } from "../quick-add/parse";
import { resolveItem, nameVariants } from "../quick-add/resolve";

export type InventoryRow = {
  batch: typeof schema.inventoryBatches.$inferSelect;
  ingredient: typeof schema.ingredients.$inferSelect;
  location: typeof schema.locations.$inferSelect;
};

let seeded = false;
export async function ensureReady() {
  if (!seeded) { await ensureSeed(); seeded = true; }
}

export function getHouseholdId() {
  const row = db.select().from(schema.households).get();
  if (!row) throw new Error("No household");
  return row.id;
}

export function listLocations(householdId: string) {
  return db.select().from(schema.locations).where(eq(schema.locations.householdId, householdId)).orderBy(schema.locations.sortOrder).all();
}

export function listIngredients(householdId: string) {
  return db.select().from(schema.ingredients).where(eq(schema.ingredients.householdId, householdId)).orderBy(schema.ingredients.name).all();
}

export function listInventory(householdId: string): InventoryRow[] {
  const rows = db.select({ batch: schema.inventoryBatches, ingredient: schema.ingredients, location: schema.locations })
    .from(schema.inventoryBatches)
    .innerJoin(schema.ingredients, eq(schema.inventoryBatches.ingredientId, schema.ingredients.id))
    .innerJoin(schema.locations, eq(schema.inventoryBatches.locationId, schema.locations.id))
    .where(and(eq(schema.inventoryBatches.householdId, householdId), isNull(schema.inventoryBatches.removedAt)))
    .orderBy(desc(schema.inventoryBatches.updatedAt))
    .all();
  return rows;
}

export function getBatch(householdId: string, batchId: string) {
  return db.select({ batch: schema.inventoryBatches, ingredient: schema.ingredients, location: schema.locations })
    .from(schema.inventoryBatches)
    .innerJoin(schema.ingredients, eq(schema.inventoryBatches.ingredientId, schema.ingredients.id))
    .innerJoin(schema.locations, eq(schema.inventoryBatches.locationId, schema.locations.id))
    .where(and(eq(schema.inventoryBatches.householdId, householdId), eq(schema.inventoryBatches.id, batchId)))
    .get();
}

function resolveIngredient(householdId: string, name: string, category: string, defaultLocationId: string, defaultUnit: string) {
  const existing = db.select().from(schema.ingredients)
    .where(and(eq(schema.ingredients.householdId, householdId), sql`lower(${schema.ingredients.name}) = lower(${name})`))
    .get();
  if (existing) {
    // A real household item should never be removed by "clear sample data".
    if (existing.isSample) {
      db.update(schema.ingredients).set({ isSample: false }).where(eq(schema.ingredients.id, existing.id)).run();
    }
    return existing.id;
  }
  const id = uuid();
  db.insert(schema.ingredients).values({ id, householdId, name: name.trim(), category, defaultLocationId, defaultUnit, isSample: false, createdAt: new Date().toISOString() }).run();
  return id;
}

export type BatchInput = {
  name: string;
  category: string;
  locationId: string;
  quantity: number;
  unit: string;
  stockLevel: string;
  state: string;
  purchaseDate?: string;
  openedDate?: string;
  preparedDate?: string;
  bestBeforeDate?: string;
  useByDate?: string;
  notes?: string;
  price?: number;
  supermarket?: string;
};

export function createBatch(householdId: string, input: BatchInput) {
  const location = db.select().from(schema.locations).where(and(eq(schema.locations.householdId, householdId), eq(schema.locations.id, input.locationId))).get();
  if (!location) throw new Error("Storage location not found");
  const ingredientId = resolveIngredient(householdId, input.name, input.category, input.locationId, input.unit);
  const est = estimateForBatch({
    ingredientName: input.name, locationName: location?.name || "", state: input.state,
    purchaseDate: input.purchaseDate, openedDate: input.openedDate, preparedDate: input.preparedDate,
    bestBeforeDate: input.bestBeforeDate, useByDate: input.useByDate,
  });
  const id = uuid();
  const now = new Date().toISOString();
  db.insert(schema.inventoryBatches).values({
    id, householdId, ingredientId, locationId: input.locationId,
    quantity: input.quantity, unit: input.unit, stockLevel: input.stockLevel, state: input.state,
    purchaseDate: input.purchaseDate || null, openedDate: input.openedDate || null, preparedDate: input.preparedDate || null,
    bestBeforeDate: input.bestBeforeDate || null, useByDate: input.useByDate || null,
    estimatedMinDate: est.source === "unknown" && !est.minDate ? null : (est.minDate ?? null),
    estimatedMaxDate: est.maxDate ?? null, estimateSource: est.source, estimateQualityOrSafety: est.qualityOrSafety ?? null,
    notes: input.notes || null, price: input.price ?? null, supermarket: input.supermarket || null,
    isSample: false, createdAt: now, updatedAt: now,
  }).run();
  db.insert(schema.batchEvents).values({ id: uuid(), batchId: id, householdId, eventType: "added", toLocationId: input.locationId, toState: input.state, createdAt: now }).run();
  if (input.purchaseDate || input.price != null) {
    db.insert(schema.purchases).values({
      id: uuid(), householdId, batchId: id, ingredientId, name: input.name.trim(),
      category: input.category, quantity: input.quantity, unit: input.unit,
      price: input.price ?? null, supermarket: input.supermarket || null,
      purchasedAt: input.purchaseDate || toLocalDateString(), isSample: false, createdAt: now,
    }).run();
  }
  return id;
}

export function updateBatch(householdId: string, batchId: string, input: Partial<BatchInput> & { name?: string }) {
  const existing = getBatch(householdId, batchId);
  if (!existing) throw new Error("Not found");
  const locationId = input.locationId || existing.batch.locationId;
  const location = db.select().from(schema.locations).where(and(eq(schema.locations.householdId, householdId), eq(schema.locations.id, locationId))).get();
  if (!location) throw new Error("Storage location not found");
  const name = input.name ?? existing.ingredient.name;
  const state = input.state ?? existing.batch.state;
  const purchaseDate = input.purchaseDate !== undefined ? input.purchaseDate : existing.batch.purchaseDate;
  let openedDate = input.openedDate !== undefined ? input.openedDate : existing.batch.openedDate;
  let preparedDate = input.preparedDate !== undefined ? input.preparedDate : existing.batch.preparedDate;
  const bestBeforeDate = input.bestBeforeDate !== undefined ? input.bestBeforeDate : existing.batch.bestBeforeDate;
  const useByDate = input.useByDate !== undefined ? input.useByDate : existing.batch.useByDate;

  const todayISO = toLocalDateString();
  const stateChanged = input.state && input.state !== existing.batch.state;
  // Record real state changes with a real timestamp; never silently restart a clock.
  if (stateChanged && input.state === "opened" && !openedDate) openedDate = todayISO;
  if (stateChanged && (input.state === "cooked" || input.state === "homemade") && !preparedDate) preparedDate = todayISO;

  // Update ingredient name/category if changed
  if (input.name || input.category) {
    db.update(schema.ingredients).set({
      name: name.trim(),
      category: input.category ?? existing.ingredient.category,
      defaultUnit: input.unit ?? existing.ingredient.defaultUnit,
    }).where(eq(schema.ingredients.id, existing.ingredient.id)).run();
  }

  const est = estimateForBatch({
    ingredientName: name, locationName: location?.name || "", state,
    purchaseDate: purchaseDate || undefined, openedDate: openedDate || undefined, preparedDate: preparedDate || undefined,
    bestBeforeDate: bestBeforeDate || undefined, useByDate: useByDate || undefined,
  });
  let estimatedMaxDate = est.maxDate ?? null;
  let estimatedMinDate = est.minDate ?? null;
  let estimateSource = est.source;
  let estimateQualityOrSafety: string | null = est.qualityOrSafety ?? null;
  let stateEventNote: string | null = null;
  const wasSafety = existing.batch.estimateQualityOrSafety === "safety";

  if (stateChanged && state === "frozen") {
    // Freezing pauses the clock: remember how many days were left, then use a
    // freezer rule counted from today if one exists (otherwise "Frozen, clock paused").
    const deadline = useByDate || existing.batch.estimatedMaxDate;
    const remaining = daysLeftOn(deadline, todayISO);
    const prevKind = useByDate ? "safety" : (existing.batch.estimateQualityOrSafety ?? "");
    stateEventNote = remaining !== undefined ? `remainingDays=${remaining};kind=${prevKind}` : null;
    const frozenEst = estimateForBatch({ ingredientName: name, locationName: location?.name || "", state, purchaseDate: todayISO });
    estimatedMaxDate = frozenEst.maxDate ?? null;
    estimatedMinDate = frozenEst.minDate ?? null;
    estimateSource = frozenEst.source;
    estimateQualityOrSafety = frozenEst.qualityOrSafety ?? null;
  } else if (stateChanged && state === "thawed") {
    // Resume the clock from when it was frozen; never restart it from scratch.
    const lastFrozen = db.select().from(schema.batchEvents)
      .where(and(eq(schema.batchEvents.batchId, batchId), eq(schema.batchEvents.eventType, "frozen")))
      .orderBy(desc(schema.batchEvents.createdAt)).get();
    const m = lastFrozen?.note?.match(/remainingDays=(\d+)(?:;kind=(\w*))?/);
    const remaining = m ? Number(m[1]) : undefined;
    const kind = m?.[2] === "safety" ? "safety" : m?.[2] === "quality" ? "quality" : undefined;
    const t = thawedEstimate(remaining, kind, todayISO);
    estimatedMaxDate = t.maxDate ?? null;
    estimatedMinDate = null;
    estimateSource = t.source;
    estimateQualityOrSafety = t.qualityOrSafety ?? null;
  } else if (!stateChanged && (state === "frozen" || state === "thawed")) {
    // Ordinary edits (quantity, notes...) keep the freeze/thaw estimate.
    estimatedMaxDate = existing.batch.estimatedMaxDate;
    estimatedMinDate = existing.batch.estimatedMinDate;
    estimateSource = existing.batch.estimateSource ?? est.source;
    estimateQualityOrSafety = existing.batch.estimateQualityOrSafety;
  } else if (wasSafety && existing.batch.estimatedMaxDate && estimatedMaxDate && estimatedMaxDate > existing.batch.estimatedMaxDate) {
    // Safety estimates must never be extended by a move/state change. Quality estimates may update.
    estimatedMaxDate = existing.batch.estimatedMaxDate;
    estimatedMinDate = existing.batch.estimatedMinDate;
  }
  const now = new Date().toISOString();
  db.update(schema.inventoryBatches).set({
    locationId,
    quantity: input.quantity ?? existing.batch.quantity,
    unit: input.unit ?? existing.batch.unit,
    stockLevel: input.stockLevel ?? existing.batch.stockLevel,
    state,
    purchaseDate: purchaseDate || null, openedDate: openedDate || null, preparedDate: preparedDate || null,
    bestBeforeDate: bestBeforeDate || null, useByDate: useByDate || null,
    estimatedMinDate, estimatedMaxDate,
    estimateSource, estimateQualityOrSafety,
    notes: input.notes !== undefined ? (input.notes || null) : existing.batch.notes,
    price: input.price !== undefined ? (input.price ?? null) : existing.batch.price,
    supermarket: input.supermarket !== undefined ? (input.supermarket || null) : existing.batch.supermarket,
    updatedAt: now,
  }).where(eq(schema.inventoryBatches.id, batchId)).run();

  // record meaningful events
  if (input.locationId && input.locationId !== existing.batch.locationId) {
    db.insert(schema.batchEvents).values({ id: uuid(), batchId, householdId, eventType: "moved", fromLocationId: existing.batch.locationId, toLocationId: input.locationId, createdAt: now }).run();
  }
  if (input.state && input.state !== existing.batch.state) {
    db.insert(schema.batchEvents).values({ id: uuid(), batchId, householdId, eventType: input.state === "opened" ? "opened" : input.state === "cooked" ? "cooked" : input.state === "frozen" ? "frozen" : input.state === "thawed" ? "thawed" : "edited", fromState: existing.batch.state, toState: input.state, note: stateEventNote, createdAt: now }).run();
  }
  if (input.stockLevel && input.stockLevel !== existing.batch.stockLevel) {
    db.insert(schema.batchEvents).values({ id: uuid(), batchId, householdId, eventType: "status_changed", note: `${existing.batch.stockLevel} -> ${input.stockLevel}`, createdAt: now }).run();
  }
  return batchId;
}

export function updateStockLevel(householdId: string, batchId: string, stockLevel: string) {
  const existing = getBatch(householdId, batchId);
  if (!existing) throw new Error("Not found");
  const now = new Date().toISOString();
  db.update(schema.inventoryBatches).set({ stockLevel, updatedAt: now }).where(eq(schema.inventoryBatches.id, batchId)).run();
  db.insert(schema.batchEvents).values({ id: uuid(), batchId, householdId, eventType: "status_changed", note: `${existing.batch.stockLevel} -> ${stockLevel}`, createdAt: now }).run();
}

export function deleteBatch(householdId: string, batchId: string, reason?: string) {
  const existing = getBatch(householdId, batchId);
  if (!existing) return;
  const now = new Date().toISOString();
  db.insert(schema.inventoryTransactions).values({ id: uuid(), householdId, batchId, ingredientId: existing.ingredient.id, type: reason === "consumed" ? "consume" : reason === "discarded" || reason === "expired" ? "dispose" : "adjust", reason: reason || "correction", quantityDelta: -(existing.batch.quantity || 0), unit: existing.batch.unit, createdAt: now }).run();
  db.insert(schema.batchEvents).values({ id: uuid(), batchId, householdId, eventType: reason === "consumed" ? "consumed" : reason === "discarded" ? "discarded" : "removed", note: reason || null, createdAt: now }).run();
  // Soft-delete: keep the batch and its history, but hide it from active views.
  db.update(schema.inventoryBatches).set({ removedAt: now, removalReason: reason || "correction", stockLevel: "empty", updatedAt: now }).where(eq(schema.inventoryBatches.id, batchId)).run();
}

export function deleteSampleData(householdId: string) {
  const samples = db.select().from(schema.inventoryBatches).where(and(eq(schema.inventoryBatches.householdId, householdId), eq(schema.inventoryBatches.isSample, true))).all();
  db.delete(schema.purchases).where(and(eq(schema.purchases.householdId, householdId), eq(schema.purchases.isSample, true))).run();
  for (const b of samples) {
    db.delete(schema.batchEvents).where(eq(schema.batchEvents.batchId, b.id)).run();
    db.delete(schema.inventoryTransactions).where(eq(schema.inventoryTransactions.batchId, b.id)).run();
    db.delete(schema.reminders).where(eq(schema.reminders.batchId, b.id)).run();
    db.delete(schema.inventoryBatches).where(eq(schema.inventoryBatches.id, b.id)).run();
  }
  // Only remove sample ingredients that are no longer referenced by any batch
  // (including real batches the user may have created from the catalog).
  const sampleIngredients = db.select().from(schema.ingredients).where(and(eq(schema.ingredients.householdId, householdId), eq(schema.ingredients.isSample, true))).all();
  for (const ing of sampleIngredients) {
    const ref = db.select({ id: schema.inventoryBatches.id }).from(schema.inventoryBatches).where(eq(schema.inventoryBatches.ingredientId, ing.id)).get();
    if (!ref) db.delete(schema.ingredients).where(eq(schema.ingredients.id, ing.id)).run();
  }
}

export function getEnrichedInventory(householdId: string) {
  const rows = listInventory(householdId);
  const today = new Date();
  return rows.map((r) => {
    const freshness = computeFreshness({
      ingredientName: r.ingredient.name,
      locationName: r.location.name,
      state: r.batch.state,
      purchaseDate: r.batch.purchaseDate,
      openedDate: r.batch.openedDate,
      preparedDate: r.batch.preparedDate,
      bestBeforeDate: r.batch.bestBeforeDate,
      useByDate: r.batch.useByDate,
      estimatedMaxDate: r.batch.estimatedMaxDate,
      estimatedMinDate: r.batch.estimatedMinDate,
      estimateQualityOrSafety: r.batch.estimateQualityOrSafety,
    }, today);
    return { ...r, freshness, daysSincePurchase: daysSince(r.batch.purchaseDate, today) };
  });
}

export function getDashboardData(householdId: string) {
  const enriched = getEnrichedInventory(householdId);
  const locations = listLocations(householdId);

  const totalsByLocation = locations.map((l) => ({
    location: l,
    count: enriched.filter((e) => e.batch.locationId === l.id).length,
  }));
  const lowOrEmpty = enriched.filter((e) => e.batch.stockLevel === "low" || e.batch.stockLevel === "empty");
  const expiring = enriched.filter((e) => ["yellow","orange","red"].includes(e.freshness.status))
    .sort((a,b) => (a.freshness.daysLeft ?? 999) - (b.freshness.daysLeft ?? 999));
  const recent = [...enriched].sort((a,b)=> (b.batch.createdAt > a.batch.createdAt ? 1 : -1)).slice(0,6);
  const grocery = getGrocerySummary(householdId);
  const reminders = getReminderSummary(householdId);
  // Grocery preview: what is on the list, with the stock level of the matching
  // inventory item (Empty / Running low) when we know it.
  const stockByName = new Map<string, string>();
  for (const e of enriched) {
    const key = normalizeName(e.ingredient.name);
    const prev = stockByName.get(key);
    // keep the "most stocked" batch: if any batch is full, the item is not low
    const rank = (s?: string) => ["empty", "low", "half", "full"].indexOf(s ?? "");
    if (!prev || rank(e.batch.stockLevel) > rank(prev)) stockByName.set(key, e.batch.stockLevel);
  }
  const openItems = listGroceryItems(householdId, grocery.list.id).filter((i) => !i.checked);
  const groceryItems = openItems.slice(0, 5).map((i) => ({
    id: i.id, name: i.name, quantity: i.quantity, unit: i.unit,
    stockLevel: stockByName.get(normalizeName(i.name)) ?? null,
  }));
  // When the list is empty, suggest the low/empty items so the card is still useful.
  const grocerySuggestions = openItems.length > 0 ? [] : getGrocerySuggestions(householdId, grocery.list.id).slice(0, 5);

  // "What can I cook today?": the best two matches, fewest missing ingredients first.
  const recipes = getRecipeMatches(householdId)
    .sort((a, b) => a.missingCount - b.missingCount || Number(b.usesExpiring) - Number(a.usesExpiring) || b.matchScore - a.matchScore)
    .slice(0, 2)
    .map((r) => ({ id: r.id, name: r.title, missing: r.missingCount, missingNames: r.missing, usesExpiring: r.usesExpiring }));

  return { enriched, totalsByLocation, lowOrEmpty, expiring, recent, totalCount: enriched.length, locations, grocery, reminders, groceryItems, grocerySuggestions, recipes };
}

// ---------------------------------------------------------------------------
// Phase 2: grocery lists, purchases, reminders, preferences
// ---------------------------------------------------------------------------

export type GroceryItemInput = {
  name: string;
  category?: string;
  quantity?: number;
  unit?: string;
  priority?: string;
  storeSection?: string;
  estimatedPrice?: number | null;
  actualPrice?: number | null;
  source?: string;
  ingredientId?: string | null;
  notes?: string | null;
};

export function listSupermarkets(householdId: string) {
  return db.select().from(schema.supermarkets).where(eq(schema.supermarkets.householdId, householdId)).orderBy(schema.supermarkets.sortOrder).all();
}

export function createSupermarket(householdId: string, name: string) {
  const clean = name.trim();
  if (!clean) throw new Error("Store name required");
  const existing = db.select().from(schema.supermarkets)
    .where(and(eq(schema.supermarkets.householdId, householdId), sql`lower(${schema.supermarkets.name}) = lower(${clean})`)).get();
  if (existing) return existing.id;
  const id = uuid();
  const count = db.select().from(schema.supermarkets).where(eq(schema.supermarkets.householdId, householdId)).all().length;
  db.insert(schema.supermarkets).values({ id, householdId, name: clean, sortOrder: count }).run();
  return id;
}

export function listGroceryLists(householdId: string) {
  return db.select().from(schema.groceryLists).where(eq(schema.groceryLists.householdId, householdId)).orderBy(desc(schema.groceryLists.createdAt)).all();
}

export function createGroceryList(householdId: string, name: string, supermarketId?: string | null) {
  const id = uuid();
  db.insert(schema.groceryLists).values({ id, householdId, name: name.trim() || "Grocery list", supermarketId: supermarketId || null, status: "active", createdAt: new Date().toISOString() }).run();
  return id;
}

export function getActiveGroceryList(householdId: string, listId?: string) {
  if (listId) {
    const found = db.select().from(schema.groceryLists)
      .where(and(eq(schema.groceryLists.householdId, householdId), eq(schema.groceryLists.id, listId))).get();
    if (found) return found;
  }
  const active = db.select().from(schema.groceryLists)
    .where(and(eq(schema.groceryLists.householdId, householdId), eq(schema.groceryLists.status, "active")))
    .orderBy(desc(schema.groceryLists.createdAt)).get();
  if (active) return active;
  const id = createGroceryList(householdId, "My Grocery List");
  return db.select().from(schema.groceryLists).where(eq(schema.groceryLists.id, id)).get()!;
}

export function listGroceryItems(householdId: string, listId: string) {
  return db.select().from(schema.groceryItems)
    .where(and(eq(schema.groceryItems.householdId, householdId), eq(schema.groceryItems.listId, listId)))
    .orderBy(asc(schema.groceryItems.checked), asc(schema.groceryItems.storeSection), desc(schema.groceryItems.priority), asc(schema.groceryItems.name))
    .all();
}

const SECTION_BY_CATEGORY: Record<string, string> = {
  fruit: "Produce", vegetables: "Produce", "plant-based proteins": "Dairy & chilled",
  "dairy and alternatives": "Dairy & chilled", eggs: "Dairy & chilled", "frozen food": "Frozen",
  grains: "Pantry", pasta: "Pantry", "flour/baking": "Pantry", legumes: "Pantry", spices: "Pantry",
  "oils/sauces": "Pantry", drinks: "Drinks", "homemade food": "Other", leftovers: "Other", other: "Other",
};

export function defaultStoreSection(category?: string) {
  return (category && SECTION_BY_CATEGORY[category]) || "Other";
}

export function addGroceryItem(householdId: string, listId: string, input: GroceryItemInput) {
  const list = db.select().from(schema.groceryLists).where(and(eq(schema.groceryLists.householdId, householdId), eq(schema.groceryLists.id, listId))).get();
  if (!list) throw new Error("Grocery list not found");
  const id = uuid();
  db.insert(schema.groceryItems).values({
    id, listId, householdId,
    name: input.name.trim(),
    category: input.category || "other",
    quantity: input.quantity ?? 1,
    unit: input.unit || "pcs",
    priority: input.priority || "normal",
    storeSection: input.storeSection || defaultStoreSection(input.category),
    estimatedPrice: input.estimatedPrice ?? null,
    actualPrice: input.actualPrice ?? null,
    checked: false,
    source: input.source || "manual",
    ingredientId: input.ingredientId || null,
    notes: input.notes || null,
    createdAt: new Date().toISOString(),
  }).run();
  return id;
}

export function getGroceryItem(householdId: string, itemId: string) {
  return db.select().from(schema.groceryItems).where(and(eq(schema.groceryItems.householdId, householdId), eq(schema.groceryItems.id, itemId))).get();
}

export function updateGroceryItem(householdId: string, itemId: string, input: Partial<GroceryItemInput> & { checked?: boolean }) {
  const existing = db.select().from(schema.groceryItems).where(and(eq(schema.groceryItems.householdId, householdId), eq(schema.groceryItems.id, itemId))).get();
  if (!existing) throw new Error("Item not found");
  const checked = input.checked ?? existing.checked;
  const now = new Date().toISOString();
  db.update(schema.groceryItems).set({
    name: input.name !== undefined ? input.name.trim() : existing.name,
    category: input.category ?? existing.category,
    quantity: input.quantity !== undefined ? input.quantity : existing.quantity,
    unit: input.unit ?? existing.unit,
    priority: input.priority ?? existing.priority,
    storeSection: input.storeSection ?? existing.storeSection,
    estimatedPrice: input.estimatedPrice !== undefined ? input.estimatedPrice : existing.estimatedPrice,
    actualPrice: input.actualPrice !== undefined ? input.actualPrice : existing.actualPrice,
    notes: input.notes !== undefined ? input.notes : existing.notes,
    checked,
    checkedAt: checked ? (existing.checkedAt || now) : null,
  }).where(eq(schema.groceryItems.id, itemId)).run();
  return itemId;
}

export function deleteGroceryItem(householdId: string, itemId: string) {
  db.delete(schema.groceryItems).where(and(eq(schema.groceryItems.householdId, householdId), eq(schema.groceryItems.id, itemId))).run();
}

export type GrocerySuggestion = {
  name: string;
  category: string;
  quantity: number;
  unit: string;
  stockLevel: string;
  reason: string;
  defaultLocationId: string | null;
  storeSection: string;
  ingredientId: string;
};

export function getGrocerySuggestions(householdId: string, listId: string): GrocerySuggestion[] {
  const enriched = getEnrichedInventory(householdId);
  const existing = listGroceryItems(householdId, listId);
  const existingNames = new Set(existing.map((i) => i.name.trim().toLowerCase()));
  const map = new Map<string, GrocerySuggestion>();
  for (const e of enriched) {
    if (e.batch.stockLevel !== "low" && e.batch.stockLevel !== "empty") continue;
    const key = e.ingredient.name.trim().toLowerCase();
    if (existingNames.has(key)) continue;
    const prev = map.get(key);
    if (prev) {
      prev.quantity += e.batch.quantity || 0;
      if (e.batch.stockLevel === "empty") { prev.stockLevel = "empty"; prev.reason = "Empty — restock"; }
    } else {
      map.set(key, {
        name: e.ingredient.name,
        category: e.ingredient.category,
        quantity: e.batch.quantity || 1,
        unit: e.batch.unit,
        stockLevel: e.batch.stockLevel,
        reason: e.batch.stockLevel === "empty" ? "Empty — restock" : "Running low",
        defaultLocationId: e.batch.locationId,
        storeSection: defaultStoreSection(e.ingredient.category),
        ingredientId: e.ingredient.id,
      });
    }
  }
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
}

export function getGrocerySummary(householdId: string) {
  const list = getActiveGroceryList(householdId);
  const items = listGroceryItems(householdId, list.id);
  const unchecked = items.filter((i) => !i.checked);
  const estimated = unchecked.reduce((sum, i) => sum + (i.estimatedPrice ?? 0), 0);
  return {
    list,
    total: items.length,
    unchecked: unchecked.length,
    checked: items.length - unchecked.length,
    estimatedTotal: Math.round(estimated * 100) / 100,
  };
}

export function getPurchases(householdId: string) {
  return db.select().from(schema.purchases).where(eq(schema.purchases.householdId, householdId)).orderBy(desc(schema.purchases.purchasedAt), desc(schema.purchases.createdAt)).all();
}

export function getPurchasesData(householdId: string) {
  const purchases = getPurchases(householdId);
  const total = purchases.reduce((sum, p) => sum + (p.price ?? 0), 0);
  const byStore = new Map<string, number>();
  const byCategory = new Map<string, number>();
  for (const p of purchases) {
    if (p.price == null) continue;
    byStore.set(p.supermarket || "Unknown", (byStore.get(p.supermarket || "Unknown") || 0) + p.price);
    byCategory.set(p.category || "other", (byCategory.get(p.category || "other") || 0) + p.price);
  }
  return {
    purchases,
    total: Math.round(total * 100) / 100,
    byStore: [...byStore.entries()].map(([name, value]) => ({ name, value: Math.round(value * 100) / 100 })).sort((a, b) => b.value - a.value),
    byCategory: [...byCategory.entries()].map(([name, value]) => ({ name, value: Math.round(value * 100) / 100 })).sort((a, b) => b.value - a.value),
    sampleCount: purchases.filter((p) => p.isSample).length,
  };
}

export function getPreference(householdId: string, key: string, fallback = "true") {
  const row = db.select().from(schema.preferences).where(and(eq(schema.preferences.householdId, householdId), eq(schema.preferences.key, key))).get();
  return row?.value ?? fallback;
}

export function setPreference(householdId: string, key: string, value: string) {
  const row = db.select().from(schema.preferences).where(and(eq(schema.preferences.householdId, householdId), eq(schema.preferences.key, key))).get();
  if (row) db.update(schema.preferences).set({ value }).where(eq(schema.preferences.id, row.id)).run();
  else db.insert(schema.preferences).values({ id: uuid(), householdId, key, value }).run();
}

export function listPreferences(householdId: string) {
  const rows = db.select().from(schema.preferences).where(eq(schema.preferences.householdId, householdId)).all();
  return Object.fromEntries(rows.map((r) => [r.key, r.value]));
}

function createReminderIfMissing(householdId: string, r: { type: string; dedupeKey: string; title: string; message: string; dueAt?: string | null; batchId?: string | null }) {
  const existing = db.select().from(schema.reminders).where(and(eq(schema.reminders.householdId, householdId), eq(schema.reminders.dedupeKey, r.dedupeKey))).get();
  if (existing) return existing.id;
  const id = uuid();
  db.insert(schema.reminders).values({ id, householdId, type: r.type, dedupeKey: r.dedupeKey, title: r.title, message: r.message, dueAt: r.dueAt ?? null, batchId: r.batchId ?? null, createdAt: new Date().toISOString() }).run();
  return id;
}

export function syncReminders(householdId: string) {
  const enriched = getEnrichedInventory(householdId);
  const activeKeys = new Set<string>();

  if (getPreference(householdId, "reminders.lowStock") === "true") {
    for (const e of enriched) {
      if (e.batch.stockLevel !== "low" && e.batch.stockLevel !== "empty") continue;
      const key = `low_stock:${e.batch.id}:${e.batch.stockLevel}`;
      activeKeys.add(key);
      createReminderIfMissing(householdId, {
        type: "low_stock", dedupeKey: key, batchId: e.batch.id,
        title: `${e.batch.stockLevel === "empty" ? "Empty" : "Running low"}: ${e.ingredient.name}`,
        message: `${e.batch.quantity} ${e.batch.unit} in ${e.location.name}. Add it to your grocery list.`,
      });
    }
  }

  if (getPreference(householdId, "reminders.storage") === "true") {
    for (const e of enriched) {
      if (!["yellow", "orange", "red"].includes(e.freshness.status)) continue;
      const key = `storage:${e.batch.id}:${e.freshness.status}`;
      activeKeys.add(key);
      createReminderIfMissing(householdId, {
        type: "storage", dedupeKey: key, batchId: e.batch.id, dueAt: e.batch.useByDate || e.batch.estimatedMaxDate || null,
        title: `${e.freshness.label}: ${e.ingredient.name}`,
        message: `${e.batch.quantity} ${e.batch.unit} in ${e.location.name}.${e.freshness.kind ? ` Based on ${e.freshness.kind} (${e.freshness.qualityOrSafety || "quality"}).` : ""}`,
      });
    }
  }

  if (getPreference(householdId, "reminders.leftovers") === "true") {
    for (const e of enriched) {
      const isLeftover = e.ingredient.category.toLowerCase().includes("leftover") || e.batch.state === "cooked" || e.batch.state === "homemade";
      if (!isLeftover) continue;
      const key = `leftovers:${e.batch.id}`;
      activeKeys.add(key);
      createReminderIfMissing(householdId, {
        type: "leftovers", dedupeKey: key, batchId: e.batch.id,
        title: `Leftovers: ${e.ingredient.name}`,
        message: `${e.batch.quantity} ${e.batch.unit} in ${e.location.name}${e.batch.preparedDate ? `, prepared ${e.batch.preparedDate}` : ""}.`,
      });
    }
  }

  // Remove stale unread reminders whose condition no longer applies.
  const stale = db.select().from(schema.reminders)
    .where(and(eq(schema.reminders.householdId, householdId), isNull(schema.reminders.readAt), inArray(schema.reminders.type, ["low_stock", "storage", "leftovers"])))
    .all()
    .filter((r) => !activeKeys.has(r.dedupeKey));
  for (const r of stale) db.delete(schema.reminders).where(eq(schema.reminders.id, r.id)).run();
}

export function listReminders(householdId: string, unreadOnly = false) {
  syncReminders(householdId);
  const rows = db.select().from(schema.reminders).where(eq(schema.reminders.householdId, householdId)).orderBy(asc(schema.reminders.readAt), desc(schema.reminders.createdAt)).all();
  return unreadOnly ? rows.filter((r) => !r.readAt) : rows;
}

export function getReminderSummary(householdId: string) {
  const rows = listReminders(householdId);
  const unread = rows.filter((r) => !r.readAt);
  return { unread: unread.length, total: rows.length, latest: unread.slice(0, 4) };
}

export function markReminderRead(householdId: string, id: string) {
  db.update(schema.reminders).set({ readAt: new Date().toISOString() }).where(and(eq(schema.reminders.householdId, householdId), eq(schema.reminders.id, id))).run();
}

export function markAllRemindersRead(householdId: string) {
  db.update(schema.reminders).set({ readAt: new Date().toISOString() }).where(and(eq(schema.reminders.householdId, householdId), isNull(schema.reminders.readAt))).run();
}

// ---------------------------------------------------------------------------
// Phase 3: recipes & meal planner
// ---------------------------------------------------------------------------

export type RecipeIngredientInput = { name: string; quantity?: number | null; unit?: string; optional?: boolean; note?: string | null };
export type RecipeInput = {
  title: string; description?: string | null; servings?: number; prepMinutes?: number | null; cookMinutes?: number | null;
  tags?: string[]; instructions?: string; notes?: string | null; isFavorite?: boolean; ingredients?: RecipeIngredientInput[];
};

export function listRecipes(householdId: string) {
  return db.select().from(schema.recipes).where(eq(schema.recipes.householdId, householdId)).orderBy(desc(schema.recipes.updatedAt)).all();
}

export function getRecipe(householdId: string, id: string) {
  const recipe = db.select().from(schema.recipes).where(and(eq(schema.recipes.householdId, householdId), eq(schema.recipes.id, id))).get();
  if (!recipe) return null;
  const ingredients = db.select().from(schema.recipeIngredients).where(eq(schema.recipeIngredients.recipeId, id)).orderBy(asc(schema.recipeIngredients.sortOrder)).all();
  return { ...recipe, ingredients, tags: JSON.parse(recipe.tags || "[]") as string[] };
}

export function createRecipe(householdId: string, input: RecipeInput) {
  if (!input.title?.trim()) throw new Error("Title required");
  const id = uuid();
  const now = new Date().toISOString();
  db.insert(schema.recipes).values({
    id, householdId, title: input.title.trim(), description: input.description || null,
    servings: Math.max(1, Number(input.servings || 2)), prepMinutes: input.prepMinutes ?? null, cookMinutes: input.cookMinutes ?? null,
    tags: JSON.stringify((input.tags || []).map((t) => t.trim()).filter(Boolean)), instructions: input.instructions || "",
    notes: input.notes || null, isFavorite: !!input.isFavorite, isSample: false, createdAt: now, updatedAt: now,
  }).run();
  (input.ingredients || []).forEach((ing, i) => {
    if (!ing.name?.trim()) return;
    db.insert(schema.recipeIngredients).values({
      id: uuid(), recipeId: id, name: ing.name.trim(), quantity: ing.quantity ?? null, unit: ing.unit || "", optional: !!ing.optional, note: ing.note || null, sortOrder: i,
    }).run();
  });
  return id;
}

export function updateRecipe(householdId: string, id: string, input: RecipeInput) {
  const existing = getRecipe(householdId, id);
  if (!existing) throw new Error("Recipe not found");
  const now = new Date().toISOString();
  db.update(schema.recipes).set({
    title: input.title.trim(), description: input.description || null, servings: Math.max(1, Number(input.servings || 2)),
    prepMinutes: input.prepMinutes ?? null, cookMinutes: input.cookMinutes ?? null, tags: JSON.stringify((input.tags || []).map((t) => t.trim()).filter(Boolean)),
    instructions: input.instructions || "", notes: input.notes || null, isFavorite: input.isFavorite ?? existing.isFavorite, updatedAt: now,
  }).where(eq(schema.recipes.id, id)).run();
  db.delete(schema.recipeIngredients).where(eq(schema.recipeIngredients.recipeId, id)).run();
  (input.ingredients || []).forEach((ing, i) => {
    if (!ing.name?.trim()) return;
    db.insert(schema.recipeIngredients).values({ id: uuid(), recipeId: id, name: ing.name.trim(), quantity: ing.quantity ?? null, unit: ing.unit || "", optional: !!ing.optional, note: ing.note || null, sortOrder: i }).run();
  });
  return id;
}

export function deleteRecipe(householdId: string, id: string) {
  const existing = getRecipe(householdId, id);
  if (!existing) return;
  db.delete(schema.mealPlanItems).where(and(eq(schema.mealPlanItems.householdId, householdId), eq(schema.mealPlanItems.recipeId, id))).run();
  db.delete(schema.recipeIngredients).where(eq(schema.recipeIngredients.recipeId, id)).run();
  db.delete(schema.recipes).where(and(eq(schema.recipes.householdId, householdId), eq(schema.recipes.id, id))).run();
}

export function toggleRecipeFavorite(householdId: string, id: string) {
  const row = db.select().from(schema.recipes).where(and(eq(schema.recipes.householdId, householdId), eq(schema.recipes.id, id))).get();
  if (!row) throw new Error("Recipe not found");
  db.update(schema.recipes).set({ isFavorite: !row.isFavorite, updatedAt: new Date().toISOString() }).where(eq(schema.recipes.id, id)).run();
}

function normalizeName(s: string) {
  return s.trim().toLowerCase().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
}

export function getRecipeMatches(householdId: string) {
  const inventory = getEnrichedInventory(householdId);
  const invNames = new Set(inventory.map((e) => normalizeName(e.ingredient.name)));
  const recipes = listRecipes(householdId).map((r) => getRecipe(householdId, r.id)!).filter(Boolean);
  return recipes.map((r) => {
    const required = r.ingredients.filter((i) => !i.optional);
    const missing = required.filter((i) => !invNames.has(normalizeName(i.name)));
    const have = required.filter((i) => invNames.has(normalizeName(i.name)));
    const score = required.length === 0 ? 1 : have.length / required.length;
    const usesExpiring = r.ingredients.some((i) => inventory.some((e) => normalizeName(e.ingredient.name) === normalizeName(i.name) && ["yellow","orange","red"].includes(e.freshness.status)));
    return { ...r, matchScore: score, haveCount: have.length, missingCount: missing.length, missing: missing.map((m) => m.name), usesExpiring };
  }).sort((a, b) => (b.usesExpiring === a.usesExpiring ? b.matchScore - a.matchScore : b.usesExpiring ? 1 : -1) || a.title.localeCompare(b.title));
}

export function getRecipesData(householdId: string) {
  return { recipes: getRecipeMatches(householdId) };
}

// Meal planner
export type MealPlanInput = { date: string; slot: string; recipeId?: string | null; customTitle?: string | null; notes?: string | null };

export function listMealPlan(householdId: string, from: string, to: string) {
  const rows = db.select().from(schema.mealPlanItems)
    .where(and(eq(schema.mealPlanItems.householdId, householdId), gte(schema.mealPlanItems.date, from), lte(schema.mealPlanItems.date, to)))
    .orderBy(asc(schema.mealPlanItems.date), asc(schema.mealPlanItems.slot)).all();
  const recipes = Object.fromEntries(listRecipes(householdId).map((r) => [r.id, r]));
  return rows.map((r) => ({ ...r, recipe: r.recipeId ? recipes[r.recipeId] ?? null : null }));
}

export function createMealPlanItem(householdId: string, input: MealPlanInput) {
  if (!input.date) throw new Error("Date required");
  if (!input.recipeId && !input.customTitle?.trim()) throw new Error("Recipe or title required");
  const id = uuid();
  db.insert(schema.mealPlanItems).values({
    id, householdId, date: input.date, slot: input.slot || "dinner", recipeId: input.recipeId || null,
    customTitle: input.customTitle?.trim() || null, notes: input.notes || null, createdAt: new Date().toISOString(),
  }).run();
  return id;
}

export function deleteMealPlanItem(householdId: string, id: string) {
  db.delete(schema.mealPlanItems).where(and(eq(schema.mealPlanItems.householdId, householdId), eq(schema.mealPlanItems.id, id))).run();
}

export function getMealPlanData(householdId: string, weekStart: string) {
  const start = new Date(weekStart + "T00:00:00");
  const from = toLocalDateString(start);
  const end = new Date(start); end.setDate(end.getDate() + 6);
  const to = toLocalDateString(end);
  const items = listMealPlan(householdId, from, to);
  const recipes = listRecipes(householdId);
  return { from, to, items, recipes };
}

export function addMealPlanMissingToGrocery(householdId: string, from: string, to: string) {
  const items = listMealPlan(householdId, from, to);
  const list = getActiveGroceryList(householdId);
  const invNames = new Set(getEnrichedInventory(householdId).map((e) => normalizeName(e.ingredient.name)));
  const existing = new Set(listGroceryItems(householdId, list.id).map((i) => normalizeName(i.name)));
  let added = 0;
  for (const item of items) {
    if (!item.recipeId) continue;
    const recipe = getRecipe(householdId, item.recipeId);
    if (!recipe) continue;
    for (const ing of recipe.ingredients) {
      const n = normalizeName(ing.name);
      if (!n || ing.optional || invNames.has(n) || existing.has(n)) continue;
      addGroceryItem(householdId, list.id, { name: ing.name, category: "other", quantity: ing.quantity ?? 1, unit: ing.unit || "pcs", source: "meal_plan", storeSection: defaultStoreSection("other") });
      existing.add(n);
      added++;
    }
  }
  return { added, listId: list.id };
}

export function addRecipeMissingToGrocery(householdId: string, recipeId: string) {
  const recipe = getRecipe(householdId, recipeId);
  if (!recipe) throw new Error("Recipe not found");
  const list = getActiveGroceryList(householdId);
  const invNames = new Set(getEnrichedInventory(householdId).map((e) => normalizeName(e.ingredient.name)));
  const existing = new Set(listGroceryItems(householdId, list.id).map((i) => normalizeName(i.name)));
  let added = 0;
  for (const ing of recipe.ingredients) {
    const n = normalizeName(ing.name);
    if (!n || ing.optional || invNames.has(n) || existing.has(n)) continue;
    addGroceryItem(householdId, list.id, { name: ing.name, category: "other", quantity: ing.quantity ?? 1, unit: ing.unit || "pcs", source: "recipe", storeSection: defaultStoreSection("other") });
    existing.add(n); added++;
  }
  return { added, listId: list.id };
}

// ---------------------------------------------------------------------------
// Phase 4: analytics
// ---------------------------------------------------------------------------

export function getAnalyticsData(householdId: string) {
  const purchases = getPurchases(householdId);
  const txs = db.select().from(schema.inventoryTransactions)
    .where(eq(schema.inventoryTransactions.householdId, householdId))
    .orderBy(desc(schema.inventoryTransactions.createdAt)).all();
  const ingredients = db.select().from(schema.ingredients).where(eq(schema.ingredients.householdId, householdId)).all();
  const nameByIng = new Map(ingredients.map((i) => [i.id, i.name]));

  const totalSpent = purchases.reduce((s, p) => s + (p.price ?? 0), 0);
  const now = new Date();
  const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const thisMonthPurchases = purchases.filter((p) => p.purchasedAt?.startsWith(monthKey));
  const monthSpent = thisMonthPurchases.reduce((s, p) => s + (p.price ?? 0), 0);

  const byMonth = new Map<string, number>();
  for (const p of purchases) {
    const k = (p.purchasedAt || "").slice(0, 7) || "Unknown";
    if (p.price != null) byMonth.set(k, (byMonth.get(k) || 0) + p.price);
  }
  const monthly = [...byMonth.entries()].sort((a, b) => a[0].localeCompare(b[0])).slice(-6)
    .map(([month, value]) => ({ month, value: Math.round(value * 100) / 100 }));

  const byStore = new Map<string, number>();
  const byCategory = new Map<string, number>();
  for (const p of purchases) {
    if (p.price == null) continue;
    byStore.set(p.supermarket || "Unknown", (byStore.get(p.supermarket || "Unknown") || 0) + p.price);
    byCategory.set(p.category || "other", (byCategory.get(p.category || "other") || 0) + p.price);
  }
  const stores = [...byStore.entries()].map(([name, value]) => ({ name, value: Math.round(value * 100) / 100 })).sort((a, b) => b.value - a.value);
  const categories = [...byCategory.entries()].map(([name, value]) => ({ name, value: Math.round(value * 100) / 100 })).sort((a, b) => b.value - a.value);

  const consumed = txs.filter((t) => t.type === "consume" || t.reason === "consumed");
  const disposed = txs.filter((t) => t.type === "dispose" || t.reason === "discarded" || t.reason === "expired");
  const wasteByName = new Map<string, number>();
  for (const t of disposed) {
    const name = (t.ingredientId && nameByIng.get(t.ingredientId)) || "Unknown item";
    wasteByName.set(name, (wasteByName.get(name) || 0) + 1);
  }
  const topWaste = [...wasteByName.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count).slice(0, 6);

  const purchasedByName = new Map<string, { count: number; total: number }>();
  for (const p of purchases) {
    const e = purchasedByName.get(p.name) || { count: 0, total: 0 };
    e.count += 1;
    e.total += p.price ?? 0;
    purchasedByName.set(p.name, e);
  }
  const topPurchased = [...purchasedByName.entries()].map(([name, v]) => ({ name, count: v.count, total: Math.round(v.total * 100) / 100 }))
    .sort((a, b) => b.count - a.count || b.total - a.total).slice(0, 6);

  const inventory = getEnrichedInventory(householdId);
  const expiringSoon = inventory.filter((e) => ["yellow", "orange", "red"].includes(e.freshness.status)).length;
  const lowOrEmpty = inventory.filter((e) => e.batch.stockLevel === "low" || e.batch.stockLevel === "empty").length;

  return {
    totalSpent: Math.round(totalSpent * 100) / 100,
    monthSpent: Math.round(monthSpent * 100) / 100,
    purchaseCount: purchases.length,
    avgPurchase: purchases.length ? Math.round((totalSpent / purchases.length) * 100) / 100 : 0,
    monthly, stores, categories,
    consumedCount: consumed.length,
    disposedCount: disposed.length,
    topWaste, topPurchased,
    inventoryCount: inventory.length,
    expiringSoon,
    lowOrEmpty,
    recentTransactions: txs.slice(0, 8).map((t) => ({ ...t, ingredientName: t.ingredientId ? nameByIng.get(t.ingredientId) || null : null })),
  };
}

export function exportHouseholdData(householdId: string) {
  const tables = {
    household: db.select().from(schema.households).where(eq(schema.households.id, householdId)).get() ?? null,
    locations: db.select().from(schema.locations).where(eq(schema.locations.householdId, householdId)).all(),
    ingredients: db.select().from(schema.ingredients).where(eq(schema.ingredients.householdId, householdId)).all(),
    inventoryBatches: db.select().from(schema.inventoryBatches).where(eq(schema.inventoryBatches.householdId, householdId)).all(),
    batchEvents: db.select().from(schema.batchEvents).where(eq(schema.batchEvents.householdId, householdId)).all(),
    inventoryTransactions: db.select().from(schema.inventoryTransactions).where(eq(schema.inventoryTransactions.householdId, householdId)).all(),
    supermarkets: db.select().from(schema.supermarkets).where(eq(schema.supermarkets.householdId, householdId)).all(),
    groceryLists: db.select().from(schema.groceryLists).where(eq(schema.groceryLists.householdId, householdId)).all(),
    groceryItems: db.select().from(schema.groceryItems).where(eq(schema.groceryItems.householdId, householdId)).all(),
    purchases: db.select().from(schema.purchases).where(eq(schema.purchases.householdId, householdId)).all(),
    reminders: db.select().from(schema.reminders).where(eq(schema.reminders.householdId, householdId)).all(),
    preferences: db.select().from(schema.preferences).where(eq(schema.preferences.householdId, householdId)).all(),
    recipes: db.select().from(schema.recipes).where(eq(schema.recipes.householdId, householdId)).all(),
    recipeIngredients: db.select().from(schema.recipeIngredients).all().filter((ri) => db.select({ id: schema.recipes.id }).from(schema.recipes).where(and(eq(schema.recipes.id, ri.recipeId), eq(schema.recipes.householdId, householdId))).get()),
    mealPlanItems: db.select().from(schema.mealPlanItems).where(eq(schema.mealPlanItems.householdId, householdId)).all(),
  };
  return { version: 1, exportedAt: new Date().toISOString(), app: "KitchenOS", data: tables };
}

export function importHouseholdData(householdId: string, payload: { data?: Record<string, unknown[]> }) {
  const d = payload?.data;
  if (!d || typeof d !== "object") throw new Error("Invalid export file");
  const get = <T>(k: string) => (Array.isArray(d[k]) ? (d[k] as T[]) : []);
  const recipeIds = db.select({ id: schema.recipes.id }).from(schema.recipes).where(eq(schema.recipes.householdId, householdId)).all().map((r) => r.id);

  // All-or-nothing: the whole replace runs in one SQLite transaction. If any row
  // fails to insert, everything is rolled back and the existing data is kept.
  db.transaction((tx) => {
    for (const rid of recipeIds) tx.delete(schema.recipeIngredients).where(eq(schema.recipeIngredients.recipeId, rid)).run();
    tx.delete(schema.batchEvents).where(eq(schema.batchEvents.householdId, householdId)).run();
    tx.delete(schema.inventoryTransactions).where(eq(schema.inventoryTransactions.householdId, householdId)).run();
    tx.delete(schema.groceryItems).where(eq(schema.groceryItems.householdId, householdId)).run();
    tx.delete(schema.purchases).where(eq(schema.purchases.householdId, householdId)).run();
    tx.delete(schema.reminders).where(eq(schema.reminders.householdId, householdId)).run();
    tx.delete(schema.mealPlanItems).where(eq(schema.mealPlanItems.householdId, householdId)).run();
    tx.delete(schema.inventoryBatches).where(eq(schema.inventoryBatches.householdId, householdId)).run();
    tx.delete(schema.recipes).where(eq(schema.recipes.householdId, householdId)).run();
    tx.delete(schema.groceryLists).where(eq(schema.groceryLists.householdId, householdId)).run();
    tx.delete(schema.ingredients).where(eq(schema.ingredients.householdId, householdId)).run();
    tx.delete(schema.supermarkets).where(eq(schema.supermarkets.householdId, householdId)).run();
    tx.delete(schema.preferences).where(eq(schema.preferences.householdId, householdId)).run();
    tx.delete(schema.locations).where(eq(schema.locations.householdId, householdId)).run();

    const insert = (label: string, table: Parameters<typeof db.insert>[0], rows: unknown[], scoped = true) => {
      rows.forEach((r, i) => {
        try {
          tx.insert(table).values((scoped ? { ...(r as object), householdId } : r) as never).run();
        } catch (e) {
          throw new Error(`Import failed at ${label} row ${i + 1}: ${e instanceof Error ? e.message : "invalid row"}. Nothing was changed.`);
        }
      });
    };
    insert("locations", schema.locations, get("locations"));
    insert("ingredients", schema.ingredients, get("ingredients"));
    insert("supermarkets", schema.supermarkets, get("supermarkets"));
    insert("groceryLists", schema.groceryLists, get("groceryLists"));
    insert("groceryItems", schema.groceryItems, get("groceryItems"));
    insert("inventoryBatches", schema.inventoryBatches, get("inventoryBatches"));
    insert("batchEvents", schema.batchEvents, get("batchEvents"));
    insert("inventoryTransactions", schema.inventoryTransactions, get("inventoryTransactions"));
    insert("purchases", schema.purchases, get("purchases"));
    insert("reminders", schema.reminders, get("reminders"));
    insert("preferences", schema.preferences, get("preferences"));
    insert("recipes", schema.recipes, get("recipes"));
    insert("recipeIngredients", schema.recipeIngredients, get("recipeIngredients"), false);
    insert("mealPlanItems", schema.mealPlanItems, get("mealPlanItems"));
  });
}

// ---------------------------------------------------------------------------
// Quick add: "what did you buy?" -> reviewed suggestions -> saved batches
// ---------------------------------------------------------------------------

export function previewQuickAdd(householdId: string, text: string, purchaseDate = toLocalDateString()) {
  const items = parseShoppingText(text);
  const catalog = listIngredients(householdId);
  const locations = listLocations(householdId);
  return items.map((i) => resolveItem(i, catalog, locations, purchaseDate));
}

export type QuickAddItem = { name: string; category: string; locationId: string; state: string; quantity: number; unit: string; price?: number };

/** Save all reviewed items at once. All-or-nothing; optionally ticks matching grocery-list items. */
export function saveQuickAdd(householdId: string, items: QuickAddItem[], purchaseDate: string, tickGroceryList: boolean) {
  const ids: string[] = [];
  let ticked = 0;
  db.transaction(() => {
    for (const it of items) {
      ids.push(createBatch(householdId, {
        name: it.name, category: it.category, locationId: it.locationId, quantity: it.quantity, unit: it.unit,
        stockLevel: "full", state: it.state, purchaseDate, price: it.price,
      }));
    }
    if (tickGroceryList) {
      const list = getActiveGroceryList(householdId);
      const bought = new Set(items.flatMap((i) => nameVariants(i.name)));
      for (const g of listGroceryItems(householdId, list.id)) {
        if (!g.checked && nameVariants(g.name).some((v) => bought.has(v))) {
          updateGroceryItem(householdId, g.id, { checked: true });
          ticked++;
        }
      }
    }
  });
  return { ids, ticked };
}
