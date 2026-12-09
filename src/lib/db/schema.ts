import { sqliteTable, text, integer, real } from "drizzle-orm/sqlite-core";
import { sql } from "drizzle-orm";

export const households = sqliteTable("households", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  createdAt: text("created_at").notNull().default(sql`(datetime('now'))`),
});

export const locations = sqliteTable("locations", {
  id: text("id").primaryKey(),
  householdId: text("household_id").notNull().references(() => households.id),
  name: text("name").notNull(),
  isDefault: integer("is_default", { mode: "boolean" }).notNull().default(false),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const ingredients = sqliteTable("ingredients", {
  id: text("id").primaryKey(),
  householdId: text("household_id").notNull().references(() => households.id),
  name: text("name").notNull(),
  category: text("category").notNull().default("other"),
  defaultLocationId: text("default_location_id").references(() => locations.id),
  defaultUnit: text("default_unit").notNull().default("pcs"),
  imageUrl: text("image_url"),
  barcode: text("barcode"),
  notes: text("notes"),
  isSample: integer("is_sample", { mode: "boolean" }).notNull().default(false),
  createdAt: text("created_at").notNull().default(sql`(datetime('now'))`),
});

export const shelfLifeSources = sqliteTable("shelf_life_sources", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  url: text("url").notNull(),
  accessedAt: text("accessed_at").notNull(),
});

export const shelfLifeRules = sqliteTable("shelf_life_rules", {
  id: text("id").primaryKey(),
  ingredientName: text("ingredient_name").notNull(), // normalized lower-case key
  aliases: text("aliases").notNull().default("[]"), // JSON array
  locationName: text("location_name").notNull(), // refrigerator|freezer|pantry|countertop
  state: text("state").notNull().default("unopened"), // unopened|opened|cooked|raw|frozen|thawed|homemade|commercial
  minDays: integer("min_days"),
  maxDays: integer("max_days").notNull(),
  qualityOrSafety: text("quality_or_safety").notNull().default("quality"), // quality|safety
  storageConditions: text("storage_conditions"),
  sourceId: text("source_id").references(() => shelfLifeSources.id),
  sourceUrl: text("source_url"),
  verifiedAt: text("verified_at"),
  notes: text("notes"),
});

export const inventoryBatches = sqliteTable("inventory_batches", {
  id: text("id").primaryKey(),
  householdId: text("household_id").notNull().references(() => households.id),
  ingredientId: text("ingredient_id").notNull().references(() => ingredients.id),
  locationId: text("location_id").notNull().references(() => locations.id),
  quantity: real("quantity").notNull().default(1),
  unit: text("unit").notNull().default("pcs"),
  stockLevel: text("stock_level").notNull().default("full"), // full|half|low|empty
  purchaseDate: text("purchase_date"),
  openedDate: text("opened_date"),
  preparedDate: text("prepared_date"),
  bestBeforeDate: text("best_before_date"),
  useByDate: text("use_by_date"),
  estimatedMinDate: text("estimated_min_date"),
  estimatedMaxDate: text("estimated_max_date"),
  estimateSource: text("estimate_source"), // rule id or "manual" or "unknown"
  estimateQualityOrSafety: text("estimate_quality_or_safety"),
  state: text("state").notNull().default("unopened"), // unopened|opened|cooked|raw|frozen|thawed|homemade
  price: real("price"),
  supermarket: text("supermarket"),
  barcode: text("barcode"),
  notes: text("notes"),
  isSample: integer("is_sample", { mode: "boolean" }).notNull().default(false),
  removedAt: text("removed_at"),
  removalReason: text("removal_reason"),
  createdAt: text("created_at").notNull().default(sql`(datetime('now'))`),
  updatedAt: text("updated_at").notNull().default(sql`(datetime('now'))`),
});

export const batchEvents = sqliteTable("batch_events", {
  id: text("id").primaryKey(),
  batchId: text("batch_id").notNull().references(() => inventoryBatches.id),
  householdId: text("household_id").notNull().references(() => households.id),
  eventType: text("event_type").notNull(), // added|opened|cooked|frozen|thawed|moved|status_changed|edited|removed|consumed|discarded
  fromLocationId: text("from_location_id"),
  toLocationId: text("to_location_id"),
  fromState: text("from_state"),
  toState: text("to_state"),
  note: text("note"),
  createdAt: text("created_at").notNull().default(sql`(datetime('now'))`),
});

export const inventoryTransactions = sqliteTable("inventory_transactions", {
  id: text("id").primaryKey(),
  householdId: text("household_id").notNull().references(() => households.id),
  batchId: text("batch_id").references(() => inventoryBatches.id),
  ingredientId: text("ingredient_id").references(() => ingredients.id),
  type: text("type").notNull(), // purchase|consume|adjust|dispose|correction
  quantityDelta: real("quantity_delta"),
  unit: text("unit"),
  reason: text("reason"), // consumed|discarded|expired|correction
  price: real("price"),
  createdAt: text("created_at").notNull().default(sql`(datetime('now'))`),
});

export const supermarkets = sqliteTable("supermarkets", {
  id: text("id").primaryKey(),
  householdId: text("household_id").notNull().references(() => households.id),
  name: text("name").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const groceryLists = sqliteTable("grocery_lists", {
  id: text("id").primaryKey(),
  householdId: text("household_id").notNull().references(() => households.id),
  name: text("name").notNull(),
  supermarketId: text("supermarket_id").references(() => supermarkets.id),
  status: text("status").notNull().default("active"), // active|completed
  createdAt: text("created_at").notNull().default(sql`(datetime('now'))`),
  completedAt: text("completed_at"),
});

export const groceryItems = sqliteTable("grocery_items", {
  id: text("id").primaryKey(),
  listId: text("list_id").notNull().references(() => groceryLists.id),
  householdId: text("household_id").notNull().references(() => households.id),
  name: text("name").notNull(),
  category: text("category").notNull().default("other"),
  quantity: real("quantity").notNull().default(1),
  unit: text("unit").notNull().default("pcs"),
  priority: text("priority").notNull().default("normal"), // low|normal|high
  storeSection: text("store_section").notNull().default("Other"),
  estimatedPrice: real("estimated_price"),
  actualPrice: real("actual_price"),
  checked: integer("checked", { mode: "boolean" }).notNull().default(false),
  source: text("source").notNull().default("manual"), // low_stock|manual|recipe|meal_plan|expiring
  ingredientId: text("ingredient_id").references(() => ingredients.id),
  notes: text("notes"),
  createdAt: text("created_at").notNull().default(sql`(datetime('now'))`),
  checkedAt: text("checked_at"),
});

export const purchases = sqliteTable("purchases", {
  id: text("id").primaryKey(),
  householdId: text("household_id").notNull().references(() => households.id),
  batchId: text("batch_id").references(() => inventoryBatches.id),
  ingredientId: text("ingredient_id").references(() => ingredients.id),
  name: text("name").notNull(),
  category: text("category").notNull().default("other"),
  quantity: real("quantity").notNull().default(1),
  unit: text("unit").notNull().default("pcs"),
  price: real("price"),
  supermarket: text("supermarket"),
  purchasedAt: text("purchased_at").notNull(),
  isSample: integer("is_sample", { mode: "boolean" }).notNull().default(false),
  createdAt: text("created_at").notNull().default(sql`(datetime('now'))`),
});

export const reminders = sqliteTable("reminders", {
  id: text("id").primaryKey(),
  householdId: text("household_id").notNull().references(() => households.id),
  type: text("type").notNull(), // storage|low_stock|grocery|leftovers|meal_plan|timer
  dedupeKey: text("dedupe_key").notNull(),
  title: text("title").notNull(),
  message: text("message").notNull(),
  dueAt: text("due_at"),
  batchId: text("batch_id").references(() => inventoryBatches.id),
  readAt: text("read_at"),
  createdAt: text("created_at").notNull().default(sql`(datetime('now'))`),
});

export const preferences = sqliteTable("preferences", {
  id: text("id").primaryKey(),
  householdId: text("household_id").notNull().references(() => households.id),
  key: text("key").notNull(),
  value: text("value").notNull(),
});

export const recipes = sqliteTable("recipes", {
  id: text("id").primaryKey(),
  householdId: text("household_id").notNull().references(() => households.id),
  title: text("title").notNull(),
  description: text("description"),
  servings: integer("servings").notNull().default(2),
  prepMinutes: integer("prep_minutes"),
  cookMinutes: integer("cook_minutes"),
  tags: text("tags").notNull().default("[]"), // JSON array
  instructions: text("instructions").notNull().default(""), // newline-separated steps
  notes: text("notes"),
  isFavorite: integer("is_favorite", { mode: "boolean" }).notNull().default(false),
  isSample: integer("is_sample", { mode: "boolean" }).notNull().default(false),
  createdAt: text("created_at").notNull().default(sql`(datetime('now'))`),
  updatedAt: text("updated_at").notNull().default(sql`(datetime('now'))`),
});

export const recipeIngredients = sqliteTable("recipe_ingredients", {
  id: text("id").primaryKey(),
  recipeId: text("recipe_id").notNull().references(() => recipes.id),
  name: text("name").notNull(),
  quantity: real("quantity"),
  unit: text("unit").notNull().default(""),
  optional: integer("optional", { mode: "boolean" }).notNull().default(false),
  note: text("note"),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const mealPlanItems = sqliteTable("meal_plan_items", {
  id: text("id").primaryKey(),
  householdId: text("household_id").notNull().references(() => households.id),
  date: text("date").notNull(), // YYYY-MM-DD
  slot: text("slot").notNull().default("dinner"), // breakfast|lunch|dinner|snack
  recipeId: text("recipe_id").references(() => recipes.id),
  customTitle: text("custom_title"),
  notes: text("notes"),
  createdAt: text("created_at").notNull().default(sql`(datetime('now'))`),
});
