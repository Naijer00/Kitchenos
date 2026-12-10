// Fills in everything the user should not have to type: which known food it is,
// its category, where it is usually stored, its storage state and the shelf-life
// estimate. Pure (inputs in, suggestion out) so it can be unit tested.
import { SHELF_LIFE_RULES } from "../shelf-life/rules";
import { estimateForBatch } from "../shelf-life/engine";
import type { ParsedItem } from "./parse";

export type CatalogIngredient = { id: string; name: string; category: string; defaultLocationId: string | null; defaultUnit: string };
export type CatalogLocation = { id: string; name: string };

export type QuickAddSuggestion = {
  raw: string;
  name: string;
  category: string;
  locationId: string;
  state: string;
  quantity: number;
  unit: string;
  known: "catalog" | "rule" | "guess";
  estimate: { minDate?: string; maxDate?: string; qualityOrSafety?: string; label: string };
};

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");

/** Name variants so "carrot" finds "carrots", "tomatoes" finds "tomato", "berries" finds "berry". */
export function nameVariants(name: string): string[] {
  const n = norm(name);
  const v = new Set([n]);
  if (n.endsWith("ies")) v.add(n.slice(0, -3) + "y");
  if (n.endsWith("oes")) v.add(n.slice(0, -2));
  if (n.endsWith("es")) v.add(n.slice(0, -2));
  if (n.endsWith("s")) v.add(n.slice(0, -1));
  if (n.endsWith("y")) v.add(n.slice(0, -1) + "ies");
  v.add(n + "s");
  v.add(n + "es");
  return [...v];
}

// Common German / alternative names -> the name used by the shelf-life rules.
const SYNONYMS: Record<string, string> = {
  milch: "milk", hafermilch: "oat milk", sojamilch: "soy milk", joghurt: "yogurt", butter: "butter", "käse": "hard cheese",
  eier: "eggs", ei: "eggs", spinat: "spinach", karotten: "carrots", "möhren": "carrots", tomaten: "tomatoes", kartoffeln: "potatoes",
  zwiebeln: "onions", knoblauch: "garlic", "äpfel": "apples", apfel: "apples", bananen: "bananas", banane: "bananas", zitronen: "lemons",
  brot: "bread", reis: "rice", nudeln: "pasta", mehl: "flour", haferflocken: "oats", tofu: "tofu", pilze: "mushrooms", champignons: "mushrooms",
  gurke: "cucumber", paprika: "bell pepper", salat: "lettuce", brokkoli: "broccoli", erdbeeren: "strawberries", trauben: "grapes",
  peppers: "bell pepper", pepper: "bell pepper", "bell peppers": "bell pepper", courgette: "zucchini", courgettes: "zucchini",
  mince: "ground meat", "minced meat": "ground meat", hackfleisch: "ground meat", "olive oil": "olive oil", "olivenöl": "olive oil",
  "oat drink": "oat milk", "frozen veg": "frozen vegetables", "frozen veggies": "frozen vegetables",
};

// Keyword -> category, for foods that are neither in the catalog nor in the rules.
const CATEGORY_KEYWORDS: [RegExp, string][] = [
  [/sauce|ketchup|mustard|mayo|pesto|salsa|peanut butter|jam|syrup|honey|nutella|soße|senf|marmelade/, "oils/sauces"],
  [/frozen|tiefkühl|ice cream|\beis\b/, "frozen food"],
  [/milk|yog|cheese|butter|cream|quark|skyr|milch|käse|sahne|joghurt/, "dairy and alternatives"],
  [/\beggs?\b|\beier\b/, "eggs"],
  [/apple|banana|berr|grape|lemon|lime|orange|pear|peach|plum|mango|kiwi|melon|fruit|obst|apfel|birne/, "fruit"],
  [/spinach|lettuce|salad|kale|carrot|tomato|potato|onion|garlic|pepper|cucumber|zucchini|broccoli|mushroom|bean sprout|cabbage|leek|celery|herb|basil|parsley|veg|gemüse|kohl/, "vegetables"],
  [/tofu|tempeh|seitan|vegan|plant/, "plant-based proteins"],
  [/rice|oat|quinoa|couscous|bulgur|cereal|muesli|müsli|bread|tortilla|wrap|reis/, "grains"],
  [/pasta|spaghetti|penne|noodle|nudel|lasagne/, "pasta"],
  [/flour|sugar|yeast|baking|mehl|zucker|hefe/, "flour/baking"],
  [/lentil|chickpea|bean|linsen|kichererbsen|bohnen/, "legumes"],
  [/salt|cumin|paprika powder|cinnamon|spice|gewürz|curry powder|oregano/, "spices"],
  [/oil|vinegar|sauce|ketchup|mustard|mayo|pesto|salsa|soy|öl|essig|soße|senf/, "oils/sauces"],
  [/water|juice|coffee|tea|beer|wine|soda|cola|lemonade|wasser|saft|kaffee|tee|bier|wein/, "drinks"],
];

const CATEGORY_LOCATION: Record<string, string> = {
  "dairy and alternatives": "refrigerator", eggs: "refrigerator", vegetables: "refrigerator", "plant-based proteins": "refrigerator",
  leftovers: "refrigerator", "homemade food": "refrigerator", "frozen food": "freezer", fruit: "countertop",
};

export function guessCategory(name: string): string {
  const n = norm(name);
  for (const [re, cat] of CATEGORY_KEYWORDS) if (re.test(n)) return cat;
  return "other";
}

function ruleCategory(ruleName: string): string {
  return guessCategory(ruleName);
}

/** States a freshly bought item can be in, best first. */
const BOUGHT_STATES = ["unopened", "raw", "commercial"];

export function resolveItem(
  item: ParsedItem,
  catalog: CatalogIngredient[],
  locations: CatalogLocation[],
  purchaseDate: string,
): QuickAddSuggestion {
  const locByName = new Map(locations.map((l) => [norm(l.name), l]));
  const locById = new Map(locations.map((l) => [l.id, l]));
  const fallbackLoc = locByName.get("pantry") ?? locations[0];

  const spoken = norm(item.name);
  const canonical = SYNONYMS[spoken] ?? spoken;
  const variants = nameVariants(canonical);

  // 1) The household's own catalog (what they have bought before) wins.
  const fromCatalog = catalog.find((c) => variants.includes(norm(c.name)));
  // 2) Otherwise a food the shelf-life rules know about.
  const ruleMatches = SHELF_LIFE_RULES.filter((r) =>
    [r.ingredientName, ...(r.aliases ?? [])].some((n) => variants.includes(norm(n))));
  const boughtRule = BOUGHT_STATES.map((st) => ruleMatches.find((r) => r.state === st)).find(Boolean);

  const name = fromCatalog?.name ?? (ruleMatches[0]?.ingredientName ?? canonical);
  const category = fromCatalog?.category ?? (ruleMatches[0] ? ruleCategory(ruleMatches[0].ingredientName) : guessCategory(canonical));

  let location: CatalogLocation | undefined =
    (fromCatalog?.defaultLocationId ? locById.get(fromCatalog.defaultLocationId) : undefined)
    ?? (boughtRule ? locByName.get(boughtRule.locationName) : undefined)
    ?? (ruleMatches[0] ? locByName.get(ruleMatches[0].locationName) : undefined)
    ?? locByName.get(CATEGORY_LOCATION[category] ?? "pantry");
  if (!location) location = fallbackLoc;

  // Pick the storage state that has a rule for this place, so the estimate is filled in.
  const locName = norm(location?.name ?? "");
  const stateWithRule = BOUGHT_STATES.find((st) => ruleMatches.some((r) => r.state === st && r.locationName === locName));
  const state = stateWithRule ?? (["fruit", "vegetables"].includes(category) ? "raw" : category === "frozen food" ? "frozen" : "unopened");

  const est = estimateForBatch({ ingredientName: name, locationName: location?.name ?? "", state, purchaseDate });

  return {
    raw: item.raw,
    name,
    category,
    locationId: location?.id ?? "",
    state,
    quantity: item.quantity ?? 1,
    unit: item.unit ?? fromCatalog?.defaultUnit ?? "pcs",
    known: fromCatalog ? "catalog" : ruleMatches.length ? "rule" : "guess",
    estimate: { minDate: est.minDate, maxDate: est.maxDate, qualityOrSafety: est.qualityOrSafety, label: est.source === "unknown" ? "No verified shelf-life rule" : est.label },
  };
}
