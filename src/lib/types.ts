export const CATEGORIES = [
  "fruit","vegetables","dairy and alternatives","eggs","grains","pasta","flour/baking",
  "legumes","spices","oils/sauces","drinks","frozen food","plant-based proteins",
  "homemade food","leftovers","other"
] as const;
export type Category = typeof CATEGORIES[number];

export const STOCK_LEVELS = ["full","half","low","empty"] as const;
export type StockLevel = typeof STOCK_LEVELS[number];

export const STATES = ["unopened","opened","cooked","raw","frozen","thawed","homemade","commercial"] as const;
export type BatchState = typeof STATES[number];

export const UNITS = ["pcs","g","kg","ml","L","tbsp","tsp","cup","bag","pack","bottle","can","jar","container","slice","bunch"] as const;

export const STORE_SECTIONS = [
  "Produce","Dairy & chilled","Meat & fish","Bakery","Pantry","Frozen","Drinks","Household","Other"
] as const;
export type StoreSection = typeof STORE_SECTIONS[number];

export const PRIORITIES = ["low","normal","high"] as const;
export type Priority = typeof PRIORITIES[number];

export const GROCERY_SOURCES = ["low_stock","manual","recipe","meal_plan","expiring"] as const;
