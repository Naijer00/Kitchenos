import type Database from "better-sqlite3";

export function bootstrap(sqlite: Database.Database) {
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS households (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS locations (
      id TEXT PRIMARY KEY,
      household_id TEXT NOT NULL REFERENCES households(id),
      name TEXT NOT NULL,
      is_default INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS ingredients (
      id TEXT PRIMARY KEY,
      household_id TEXT NOT NULL REFERENCES households(id),
      name TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'other',
      default_location_id TEXT REFERENCES locations(id),
      default_unit TEXT NOT NULL DEFAULT 'pcs',
      image_url TEXT,
      barcode TEXT,
      notes TEXT,
      is_sample INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS shelf_life_sources (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      url TEXT NOT NULL,
      accessed_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS shelf_life_rules (
      id TEXT PRIMARY KEY,
      ingredient_name TEXT NOT NULL,
      aliases TEXT NOT NULL DEFAULT '[]',
      location_name TEXT NOT NULL,
      state TEXT NOT NULL DEFAULT 'unopened',
      min_days INTEGER,
      max_days INTEGER NOT NULL,
      quality_or_safety TEXT NOT NULL DEFAULT 'quality',
      storage_conditions TEXT,
      source_id TEXT REFERENCES shelf_life_sources(id),
      source_url TEXT,
      verified_at TEXT,
      notes TEXT
    );
    CREATE TABLE IF NOT EXISTS inventory_batches (
      id TEXT PRIMARY KEY,
      household_id TEXT NOT NULL REFERENCES households(id),
      ingredient_id TEXT NOT NULL REFERENCES ingredients(id),
      location_id TEXT NOT NULL REFERENCES locations(id),
      quantity REAL NOT NULL DEFAULT 1,
      unit TEXT NOT NULL DEFAULT 'pcs',
      stock_level TEXT NOT NULL DEFAULT 'full',
      purchase_date TEXT,
      opened_date TEXT,
      prepared_date TEXT,
      best_before_date TEXT,
      use_by_date TEXT,
      estimated_min_date TEXT,
      estimated_max_date TEXT,
      estimate_source TEXT,
      estimate_quality_or_safety TEXT,
      state TEXT NOT NULL DEFAULT 'unopened',
      price REAL,
      supermarket TEXT,
      barcode TEXT,
      notes TEXT,
      is_sample INTEGER NOT NULL DEFAULT 0,
      removed_at TEXT,
      removal_reason TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS batch_events (
      id TEXT PRIMARY KEY,
      batch_id TEXT NOT NULL REFERENCES inventory_batches(id),
      household_id TEXT NOT NULL REFERENCES households(id),
      event_type TEXT NOT NULL,
      from_location_id TEXT,
      to_location_id TEXT,
      from_state TEXT,
      to_state TEXT,
      note TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS inventory_transactions (
      id TEXT PRIMARY KEY,
      household_id TEXT NOT NULL REFERENCES households(id),
      batch_id TEXT REFERENCES inventory_batches(id),
      ingredient_id TEXT REFERENCES ingredients(id),
      type TEXT NOT NULL,
      quantity_delta REAL,
      unit TEXT,
      reason TEXT,
      price REAL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS supermarkets (
      id TEXT PRIMARY KEY,
      household_id TEXT NOT NULL REFERENCES households(id),
      name TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS grocery_lists (
      id TEXT PRIMARY KEY,
      household_id TEXT NOT NULL REFERENCES households(id),
      name TEXT NOT NULL,
      supermarket_id TEXT REFERENCES supermarkets(id),
      status TEXT NOT NULL DEFAULT 'active',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      completed_at TEXT
    );
    CREATE TABLE IF NOT EXISTS grocery_items (
      id TEXT PRIMARY KEY,
      list_id TEXT NOT NULL REFERENCES grocery_lists(id),
      household_id TEXT NOT NULL REFERENCES households(id),
      name TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'other',
      quantity REAL NOT NULL DEFAULT 1,
      unit TEXT NOT NULL DEFAULT 'pcs',
      priority TEXT NOT NULL DEFAULT 'normal',
      store_section TEXT NOT NULL DEFAULT 'Other',
      estimated_price REAL,
      actual_price REAL,
      checked INTEGER NOT NULL DEFAULT 0,
      source TEXT NOT NULL DEFAULT 'manual',
      ingredient_id TEXT REFERENCES ingredients(id),
      notes TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      checked_at TEXT
    );
    CREATE TABLE IF NOT EXISTS purchases (
      id TEXT PRIMARY KEY,
      household_id TEXT NOT NULL REFERENCES households(id),
      batch_id TEXT REFERENCES inventory_batches(id),
      ingredient_id TEXT REFERENCES ingredients(id),
      name TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'other',
      quantity REAL NOT NULL DEFAULT 1,
      unit TEXT NOT NULL DEFAULT 'pcs',
      price REAL,
      supermarket TEXT,
      purchased_at TEXT NOT NULL,
      is_sample INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS reminders (
      id TEXT PRIMARY KEY,
      household_id TEXT NOT NULL REFERENCES households(id),
      type TEXT NOT NULL,
      dedupe_key TEXT NOT NULL,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      due_at TEXT,
      batch_id TEXT REFERENCES inventory_batches(id),
      read_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS preferences (
      id TEXT PRIMARY KEY,
      household_id TEXT NOT NULL REFERENCES households(id),
      key TEXT NOT NULL,
      value TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS recipes (
      id TEXT PRIMARY KEY,
      household_id TEXT NOT NULL REFERENCES households(id),
      title TEXT NOT NULL,
      description TEXT,
      servings INTEGER NOT NULL DEFAULT 2,
      prep_minutes INTEGER,
      cook_minutes INTEGER,
      tags TEXT NOT NULL DEFAULT '[]',
      instructions TEXT NOT NULL DEFAULT '',
      notes TEXT,
      is_favorite INTEGER NOT NULL DEFAULT 0,
      is_sample INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS recipe_ingredients (
      id TEXT PRIMARY KEY,
      recipe_id TEXT NOT NULL REFERENCES recipes(id),
      name TEXT NOT NULL,
      quantity REAL,
      unit TEXT NOT NULL DEFAULT '',
      optional INTEGER NOT NULL DEFAULT 0,
      note TEXT,
      sort_order INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS meal_plan_items (
      id TEXT PRIMARY KEY,
      household_id TEXT NOT NULL REFERENCES households(id),
      date TEXT NOT NULL,
      slot TEXT NOT NULL DEFAULT 'dinner',
      recipe_id TEXT REFERENCES recipes(id),
      custom_title TEXT,
      notes TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_batches_household ON inventory_batches(household_id);
    CREATE INDEX IF NOT EXISTS idx_grocery_items_list ON grocery_items(list_id);
    CREATE INDEX IF NOT EXISTS idx_purchases_household ON purchases(household_id);
    CREATE UNIQUE INDEX IF NOT EXISTS idx_reminders_dedupe ON reminders(household_id, dedupe_key);
    CREATE UNIQUE INDEX IF NOT EXISTS idx_preferences_key ON preferences(household_id, key);
    CREATE INDEX IF NOT EXISTS idx_ingredients_household ON ingredients(household_id);
    CREATE INDEX IF NOT EXISTS idx_rules_name ON shelf_life_rules(ingredient_name);
    CREATE INDEX IF NOT EXISTS idx_recipes_household ON recipes(household_id);
    CREATE INDEX IF NOT EXISTS idx_recipe_ingredients_recipe ON recipe_ingredients(recipe_id);
    CREATE INDEX IF NOT EXISTS idx_meal_plan_household_date ON meal_plan_items(household_id, date);
  `);

  const cols = sqlite.prepare("PRAGMA table_info(inventory_batches)").all() as Array<{ name: string }>;
  const has = (name: string) => cols.some((c) => c.name === name);
  if (!has("removed_at")) sqlite.exec("ALTER TABLE inventory_batches ADD COLUMN removed_at TEXT");
  if (!has("removal_reason")) sqlite.exec("ALTER TABLE inventory_batches ADD COLUMN removal_reason TEXT");
}
