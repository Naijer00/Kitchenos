import { z } from "zod";
import { STOCK_LEVELS, STATES, PRIORITIES, GROCERY_SOURCES } from "./types";

// Shared field helpers. Empty strings are allowed where the UI sends "" for "not set".
const isoDate = /^\d{4}-\d{2}-\d{2}$/;
const dateField = z.string().refine((v) => v === "" || (isoDate.test(v) && !Number.isNaN(Date.parse(v))), "must be a date (YYYY-MM-DD)");
const optDate = dateField.optional();
const name = z.string().trim().min(1, "is required").max(200);
const shortText = z.string().max(200);
const longText = z.string().max(10_000);
const id = z.string().min(1).max(100);
const quantity = z.number().finite().min(0).max(1_000_000);
const price = z.number().finite().min(0).max(1_000_000);

export const batchCreateSchema = z.object({
  name,
  category: shortText.default("other"),
  locationId: id,
  quantity: quantity.default(1),
  unit: shortText.default("pcs"),
  stockLevel: z.enum(STOCK_LEVELS).default("full"),
  state: z.enum(STATES).default("unopened"),
  purchaseDate: optDate,
  openedDate: optDate,
  preparedDate: optDate,
  bestBeforeDate: optDate,
  useByDate: optDate,
  notes: longText.optional(),
  price: price.optional(),
  supermarket: shortText.optional(),
});

export const batchUpdateSchema = z.object({
  stockLevelOnly: z.boolean().optional(),
  name: name.optional(),
  category: shortText.optional(),
  locationId: id.optional(),
  quantity: quantity.optional(),
  unit: shortText.optional(),
  stockLevel: z.enum(STOCK_LEVELS).optional(),
  state: z.enum(STATES).optional(),
  purchaseDate: optDate,
  openedDate: optDate,
  preparedDate: optDate,
  bestBeforeDate: optDate,
  useByDate: optDate,
  notes: longText.optional(),
  price: price.optional(),
  supermarket: shortText.optional(),
}).refine((b) => !b.stockLevelOnly || b.stockLevel, { message: "stockLevel is required", path: ["stockLevel"] });

export const removalReasonSchema = z.enum(["consumed", "discarded", "expired", "correction"]).optional();

export const groceryItemCreateSchema = z.object({
  listId: id.optional(),
  name,
  category: shortText.optional(),
  quantity: quantity.optional(),
  unit: shortText.optional(),
  priority: z.enum(PRIORITIES).optional(),
  storeSection: shortText.optional(),
  estimatedPrice: price.nullish(),
  actualPrice: price.nullish(),
  source: z.enum(GROCERY_SOURCES).optional(),
  ingredientId: id.nullish(),
  notes: longText.nullish(),
});

export const groceryItemUpdateSchema = groceryItemCreateSchema
  .omit({ listId: true, source: true, ingredientId: true })
  .partial()
  .extend({ checked: z.boolean().optional() });

export const groceryToInventorySchema = z.object({
  locationId: id,
  quantity: quantity.optional(),
  price: price.nullish(),
  purchaseDate: optDate,
  supermarket: shortText.optional(),
  unit: shortText.optional(),
  stockLevel: z.enum(STOCK_LEVELS).optional(),
  state: z.enum(STATES).optional(),
});

export const nameSchema = z.object({ name });
export const groceryListSchema = z.object({ name, supermarketId: id.nullish() });

export const recipeSchema = z.object({
  title: name,
  description: longText.nullish(),
  servings: z.number().int().min(1).max(100).optional(),
  prepMinutes: z.number().int().min(0).max(10_000).nullish(),
  cookMinutes: z.number().int().min(0).max(10_000).nullish(),
  tags: z.array(shortText).max(50).optional(),
  instructions: longText.optional(),
  notes: longText.nullish(),
  isFavorite: z.boolean().optional(),
  ingredients: z.array(z.object({
    name: shortText,
    quantity: quantity.nullish(),
    unit: shortText.optional(),
    optional: z.boolean().optional(),
    note: shortText.nullish(),
  })).max(200).optional(),
});

export const mealPlanSchema = z.object({
  date: z.string().regex(isoDate, "must be a date (YYYY-MM-DD)"),
  slot: z.enum(["breakfast", "lunch", "dinner", "snack"]).default("dinner"),
  recipeId: id.nullish(),
  customTitle: shortText.nullish(),
  notes: longText.nullish(),
}).refine((b) => b.recipeId || b.customTitle?.trim(), { message: "Choose a recipe or enter a title" });

export const dateRangeSchema = z.object({
  from: z.string().regex(isoDate, "must be a date (YYYY-MM-DD)"),
  to: z.string().regex(isoDate, "must be a date (YYYY-MM-DD)"),
});

export const preferenceSchema = z.object({
  key: z.string().trim().min(1, "Key required").max(100),
  value: z.union([z.string().max(1000), z.number(), z.boolean()]),
});

export const reminderUpdateSchema = z.object({ all: z.boolean().optional(), id: id.optional() })
  .refine((b) => b.all || b.id, { message: "Send either id or all" });

export const pinSchema = z.object({ pin: z.string().max(100).default("") });

// The import file: rows are checked again by the database inside a transaction.
const rows = z.array(z.record(z.string(), z.unknown())).optional();
export const importSchema = z.object({
  app: z.literal("KitchenOS", { message: "This is not a KitchenOS export file" }),
  data: z.object({
    locations: z.array(z.record(z.string(), z.unknown())).min(1, "The file has no storage locations"),
    ingredients: rows,
    supermarkets: rows,
    groceryLists: rows,
    groceryItems: rows,
    inventoryBatches: rows,
    batchEvents: rows,
    inventoryTransactions: rows,
    purchases: rows,
    reminders: rows,
    preferences: rows,
    recipes: rows,
    recipeIngredients: rows,
    mealPlanItems: rows,
  }),
});


export const quickAddParseSchema = z.object({ text: z.string().trim().min(1, "Say or type what you bought").max(5000) });

export const quickAddSaveSchema = z.object({
  purchaseDate: z.string().regex(isoDate, "must be a date (YYYY-MM-DD)"),
  tickGroceryList: z.boolean().default(true),
  items: z.array(z.object({
    name,
    category: shortText.default("other"),
    locationId: id,
    state: z.enum(STATES).default("unopened"),
    quantity: quantity.default(1),
    unit: shortText.default("pcs"),
    price: price.optional(),
  })).min(1, "Nothing to add").max(100),
});
