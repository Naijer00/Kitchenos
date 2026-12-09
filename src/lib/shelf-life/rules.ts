export type Rule = {
  ingredientName: string;
  aliases?: string[];
  locationName: "refrigerator" | "freezer" | "pantry" | "countertop";
  state: "unopened" | "opened" | "cooked" | "raw" | "frozen" | "thawed" | "homemade" | "commercial" | "cut";
  minDays?: number;
  maxDays: number;
  qualityOrSafety: "quality" | "safety";
  storageConditions?: string;
  sourceUrl: string;
  verifiedAt: string;
  notes?: string;
};

// Verified subset based on USDA FoodKeeper / FoodSafety.gov guidance (accessed 2026-12-05).
// Ranges are conservative. Manufacturer use-by/best-before dates take precedence.
const FK = "https://www.foodsafety.gov/keep-food-safe/foodkeeper-app";
const V = "2026-12-05";

export const SHELF_LIFE_RULES: Rule[] = [
  // Dairy & alternatives
  { ingredientName: "milk", aliases: ["whole milk","2% milk","skim milk"], locationName: "refrigerator", state: "opened", minDays: 5, maxDays: 7, qualityOrSafety: "safety", sourceUrl: FK, verifiedAt: V, notes: "Keep at or below 4°C." },
  { ingredientName: "milk", aliases: ["whole milk","2% milk","skim milk"], locationName: "refrigerator", state: "unopened", minDays: 5, maxDays: 7, qualityOrSafety: "safety", sourceUrl: FK, verifiedAt: V, notes: "Use by date on package takes precedence." },
  { ingredientName: "oat milk", aliases: ["oat drink"], locationName: "refrigerator", state: "opened", minDays: 5, maxDays: 7, qualityOrSafety: "quality", sourceUrl: FK, verifiedAt: V, notes: "Follow package after-opening instructions." },
  { ingredientName: "oat milk", aliases: ["oat drink"], locationName: "refrigerator", state: "homemade", minDays: 3, maxDays: 5, qualityOrSafety: "safety", sourceUrl: FK, verifiedAt: V, notes: "Homemade; keep refrigerated, no preservatives." },
  { ingredientName: "soy milk", aliases: ["soy drink"], locationName: "refrigerator", state: "opened", minDays: 5, maxDays: 7, qualityOrSafety: "quality", sourceUrl: FK, verifiedAt: V },
  { ingredientName: "yogurt", aliases: ["yoghurt"], locationName: "refrigerator", state: "opened", minDays: 5, maxDays: 7, qualityOrSafety: "quality", sourceUrl: FK, verifiedAt: V },
  { ingredientName: "yogurt", aliases: ["yoghurt"], locationName: "refrigerator", state: "unopened", minDays: 7, maxDays: 14, qualityOrSafety: "quality", sourceUrl: FK, verifiedAt: V },
  { ingredientName: "butter", locationName: "refrigerator", state: "opened", minDays: 30, maxDays: 90, qualityOrSafety: "quality", sourceUrl: FK, verifiedAt: V },
  { ingredientName: "hard cheese", aliases: ["parmesan","cheddar","gouda"], locationName: "refrigerator", state: "opened", minDays: 21, maxDays: 42, qualityOrSafety: "quality", sourceUrl: FK, verifiedAt: V, notes: "Wrap tightly." },
  { ingredientName: "soft cheese", aliases: ["brie","camembert"], locationName: "refrigerator", state: "opened", minDays: 5, maxDays: 7, qualityOrSafety: "safety", sourceUrl: FK, verifiedAt: V },
  { ingredientName: "cream cheese", locationName: "refrigerator", state: "opened", minDays: 10, maxDays: 14, qualityOrSafety: "quality", sourceUrl: FK, verifiedAt: V },
  { ingredientName: "heavy cream", aliases: ["whipping cream"], locationName: "refrigerator", state: "opened", minDays: 5, maxDays: 7, qualityOrSafety: "safety", sourceUrl: FK, verifiedAt: V },
  { ingredientName: "sour cream", locationName: "refrigerator", state: "opened", minDays: 7, maxDays: 21, qualityOrSafety: "quality", sourceUrl: FK, verifiedAt: V },

  // Eggs
  { ingredientName: "eggs", aliases: ["egg"], locationName: "refrigerator", state: "unopened", minDays: 21, maxDays: 35, qualityOrSafety: "safety", sourceUrl: FK, verifiedAt: V, notes: "Keep in shell, refrigerated." },
  { ingredientName: "hard boiled eggs", aliases: ["boiled eggs"], locationName: "refrigerator", state: "cooked", minDays: 7, maxDays: 7, qualityOrSafety: "safety", sourceUrl: FK, verifiedAt: V },

  // Produce - fridge
  { ingredientName: "lettuce", aliases: ["salad","salad greens"], locationName: "refrigerator", state: "raw", minDays: 5, maxDays: 7, qualityOrSafety: "quality", sourceUrl: FK, verifiedAt: V },
  { ingredientName: "spinach", locationName: "refrigerator", state: "raw", minDays: 3, maxDays: 7, qualityOrSafety: "quality", sourceUrl: FK, verifiedAt: V },
  { ingredientName: "carrots", aliases: ["carrot"], locationName: "refrigerator", state: "raw", minDays: 21, maxDays: 28, qualityOrSafety: "quality", sourceUrl: FK, verifiedAt: V },
  { ingredientName: "cucumber", aliases: ["cucumbers"], locationName: "refrigerator", state: "raw", minDays: 5, maxDays: 7, qualityOrSafety: "quality", sourceUrl: FK, verifiedAt: V },
  { ingredientName: "bell pepper", aliases: ["paprika","peppers"], locationName: "refrigerator", state: "raw", minDays: 5, maxDays: 7, qualityOrSafety: "quality", sourceUrl: FK, verifiedAt: V },
  { ingredientName: "broccoli", locationName: "refrigerator", state: "raw", minDays: 3, maxDays: 5, qualityOrSafety: "quality", sourceUrl: FK, verifiedAt: V },
  { ingredientName: "zucchini", aliases: ["courgette"], locationName: "refrigerator", state: "raw", minDays: 4, maxDays: 5, qualityOrSafety: "quality", sourceUrl: FK, verifiedAt: V },
  { ingredientName: "mushrooms", aliases: ["mushroom"], locationName: "refrigerator", state: "raw", minDays: 4, maxDays: 7, qualityOrSafety: "quality", sourceUrl: FK, verifiedAt: V },
  { ingredientName: "tomatoes", aliases: ["tomato"], locationName: "countertop", state: "raw", minDays: 3, maxDays: 5, qualityOrSafety: "quality", sourceUrl: FK, verifiedAt: V, notes: "Room temp for best quality; refrigerate when ripe." },
  { ingredientName: "tomatoes", aliases: ["tomato"], locationName: "refrigerator", state: "raw", minDays: 5, maxDays: 7, qualityOrSafety: "quality", sourceUrl: FK, verifiedAt: V },
  { ingredientName: "berries", aliases: ["strawberries","blueberries","raspberries"], locationName: "refrigerator", state: "raw", minDays: 3, maxDays: 7, qualityOrSafety: "quality", sourceUrl: FK, verifiedAt: V },
  { ingredientName: "apples", aliases: ["apple"], locationName: "refrigerator", state: "raw", minDays: 28, maxDays: 42, qualityOrSafety: "quality", sourceUrl: FK, verifiedAt: V },
  { ingredientName: "apples", aliases: ["apple"], locationName: "countertop", state: "raw", minDays: 5, maxDays: 7, qualityOrSafety: "quality", sourceUrl: FK, verifiedAt: V },
  { ingredientName: "bananas", aliases: ["banana"], locationName: "countertop", state: "raw", minDays: 2, maxDays: 5, qualityOrSafety: "quality", sourceUrl: FK, verifiedAt: V },
  { ingredientName: "lemons", aliases: ["lemon","limes","lime"], locationName: "refrigerator", state: "raw", minDays: 21, maxDays: 42, qualityOrSafety: "quality", sourceUrl: FK, verifiedAt: V },
  { ingredientName: "avocado", aliases: ["avocados"], locationName: "countertop", state: "raw", minDays: 3, maxDays: 5, qualityOrSafety: "quality", sourceUrl: FK, verifiedAt: V },
  { ingredientName: "onions", aliases: ["onion"], locationName: "pantry", state: "raw", minDays: 30, maxDays: 60, qualityOrSafety: "quality", sourceUrl: FK, verifiedAt: V, notes: "Cool, dry, dark place." },
  { ingredientName: "garlic", locationName: "pantry", state: "raw", minDays: 90, maxDays: 180, qualityOrSafety: "quality", sourceUrl: FK, verifiedAt: V },
  { ingredientName: "potatoes", aliases: ["potato"], locationName: "pantry", state: "raw", minDays: 30, maxDays: 60, qualityOrSafety: "quality", sourceUrl: FK, verifiedAt: V, notes: "Cool, dark, ventilated place." },

  // Proteins / plant proteins
  { ingredientName: "tofu", locationName: "refrigerator", state: "opened", minDays: 3, maxDays: 5, qualityOrSafety: "safety", sourceUrl: FK, verifiedAt: V, notes: "Keep submerged in water, change daily." },
  { ingredientName: "tofu", locationName: "refrigerator", state: "unopened", minDays: 7, maxDays: 21, qualityOrSafety: "safety", sourceUrl: FK, verifiedAt: V, notes: "Use package date." },
  { ingredientName: "tempeh", locationName: "refrigerator", state: "unopened", minDays: 7, maxDays: 14, qualityOrSafety: "safety", sourceUrl: FK, verifiedAt: V },
  { ingredientName: "seitan", locationName: "refrigerator", state: "homemade", minDays: 5, maxDays: 7, qualityOrSafety: "safety", sourceUrl: FK, verifiedAt: V, notes: "Homemade; keep refrigerated in broth or sealed container." },
  { ingredientName: "cooked beans", aliases: ["beans","lentils","chickpeas"], locationName: "refrigerator", state: "cooked", minDays: 3, maxDays: 5, qualityOrSafety: "safety", sourceUrl: FK, verifiedAt: V },
  { ingredientName: "hummus", locationName: "refrigerator", state: "opened", minDays: 4, maxDays: 7, qualityOrSafety: "safety", sourceUrl: FK, verifiedAt: V },

  // Grains / pantry
  { ingredientName: "rice", aliases: ["white rice"], locationName: "pantry", state: "unopened", minDays: 365, maxDays: 730, qualityOrSafety: "quality", sourceUrl: FK, verifiedAt: V, notes: "Dry, sealed container." },
  { ingredientName: "cooked rice", locationName: "refrigerator", state: "cooked", minDays: 3, maxDays: 4, qualityOrSafety: "safety", sourceUrl: FK, verifiedAt: V, notes: "Cool quickly and refrigerate promptly." },
  { ingredientName: "pasta", aliases: ["dry pasta","spaghetti"], locationName: "pantry", state: "unopened", minDays: 365, maxDays: 730, qualityOrSafety: "quality", sourceUrl: FK, verifiedAt: V },
  { ingredientName: "cooked pasta", locationName: "refrigerator", state: "cooked", minDays: 3, maxDays: 5, qualityOrSafety: "safety", sourceUrl: FK, verifiedAt: V },
  { ingredientName: "flour", aliases: ["all-purpose flour","wheat flour"], locationName: "pantry", state: "unopened", minDays: 180, maxDays: 365, qualityOrSafety: "quality", sourceUrl: FK, verifiedAt: V },
  { ingredientName: "oats", aliases: ["rolled oats","oatmeal"], locationName: "pantry", state: "unopened", minDays: 180, maxDays: 365, qualityOrSafety: "quality", sourceUrl: FK, verifiedAt: V },
  { ingredientName: "bread", locationName: "countertop", state: "commercial", minDays: 3, maxDays: 7, qualityOrSafety: "quality", sourceUrl: FK, verifiedAt: V },
  { ingredientName: "bread", locationName: "refrigerator", state: "commercial", minDays: 7, maxDays: 14, qualityOrSafety: "quality", sourceUrl: FK, verifiedAt: V, notes: "Refrigeration can affect texture." },
  { ingredientName: "bread", locationName: "countertop", state: "homemade", minDays: 2, maxDays: 5, qualityOrSafety: "quality", sourceUrl: FK, verifiedAt: V },
  { ingredientName: "tortillas", locationName: "pantry", state: "unopened", minDays: 7, maxDays: 30, qualityOrSafety: "quality", sourceUrl: FK, verifiedAt: V, notes: "Follow package date." },

  // Condiments / sauces
  { ingredientName: "ketchup", locationName: "refrigerator", state: "opened", minDays: 180, maxDays: 365, qualityOrSafety: "quality", sourceUrl: FK, verifiedAt: V },
  { ingredientName: "mustard", locationName: "refrigerator", state: "opened", minDays: 365, maxDays: 365, qualityOrSafety: "quality", sourceUrl: FK, verifiedAt: V },
  { ingredientName: "mayonnaise", aliases: ["mayo"], locationName: "refrigerator", state: "opened", minDays: 60, maxDays: 90, qualityOrSafety: "quality", sourceUrl: FK, verifiedAt: V },
  { ingredientName: "soy sauce", locationName: "pantry", state: "opened", minDays: 365, maxDays: 730, qualityOrSafety: "quality", sourceUrl: FK, verifiedAt: V },
  { ingredientName: "olive oil", locationName: "pantry", state: "opened", minDays: 90, maxDays: 180, qualityOrSafety: "quality", sourceUrl: FK, verifiedAt: V, notes: "Cool, dark place." },
  { ingredientName: "vegetable oil", aliases: ["canola oil","sunflower oil"], locationName: "pantry", state: "opened", minDays: 180, maxDays: 365, qualityOrSafety: "quality", sourceUrl: FK, verifiedAt: V },
  { ingredientName: "vinegar", locationName: "pantry", state: "opened", minDays: 365, maxDays: 730, qualityOrSafety: "quality", sourceUrl: FK, verifiedAt: V },
  { ingredientName: "peanut butter", locationName: "pantry", state: "opened", minDays: 60, maxDays: 90, qualityOrSafety: "quality", sourceUrl: FK, verifiedAt: V },
  { ingredientName: "jam", aliases: ["jelly","preserves"], locationName: "refrigerator", state: "opened", minDays: 180, maxDays: 365, qualityOrSafety: "quality", sourceUrl: FK, verifiedAt: V },
  { ingredientName: "maple syrup", locationName: "refrigerator", state: "opened", minDays: 365, maxDays: 365, qualityOrSafety: "quality", sourceUrl: FK, verifiedAt: V },

  // Frozen
  { ingredientName: "frozen vegetables", aliases: ["frozen mixed vegetables"], locationName: "freezer", state: "frozen", minDays: 240, maxDays: 365, qualityOrSafety: "quality", sourceUrl: FK, verifiedAt: V },
  { ingredientName: "frozen fruit", locationName: "freezer", state: "frozen", minDays: 240, maxDays: 365, qualityOrSafety: "quality", sourceUrl: FK, verifiedAt: V },
  { ingredientName: "frozen leftovers", aliases: ["leftovers"], locationName: "freezer", state: "frozen", minDays: 60, maxDays: 90, qualityOrSafety: "quality", sourceUrl: FK, verifiedAt: V },

  // Prepared / leftovers
  { ingredientName: "leftovers", aliases: ["prepared meal","cooked meal"], locationName: "refrigerator", state: "cooked", minDays: 3, maxDays: 4, qualityOrSafety: "safety", sourceUrl: FK, verifiedAt: V, notes: "Refrigerate within 2 hours." },
  { ingredientName: "soup", aliases: ["stew"], locationName: "refrigerator", state: "cooked", minDays: 3, maxDays: 4, qualityOrSafety: "safety", sourceUrl: FK, verifiedAt: V },
  { ingredientName: "fresh pasta", locationName: "refrigerator", state: "homemade", minDays: 2, maxDays: 3, qualityOrSafety: "safety", sourceUrl: FK, verifiedAt: V },
  { ingredientName: "pizza dough", aliases: ["dough"], locationName: "refrigerator", state: "homemade", minDays: 2, maxDays: 3, qualityOrSafety: "quality", sourceUrl: FK, verifiedAt: V },

  // --- Phase 2 expansion (FoodKeeper / FoodSafety.gov, verified 2026-12-05) ---
  { ingredientName: "apples", locationName: "refrigerator", state: "cut", maxDays: 5, qualityOrSafety: "quality", verifiedAt: "2026-12-05", sourceUrl: "https://www.foodsafety.gov/keep-food-safe/foodkeeper-app" },
  { ingredientName: "avocado", locationName: "refrigerator", state: "cut", maxDays: 2, qualityOrSafety: "quality", verifiedAt: "2026-12-05", sourceUrl: "https://www.foodsafety.gov/keep-food-safe/foodkeeper-app" },
  { ingredientName: "bananas", locationName: "refrigerator", state: "raw", maxDays: 7, qualityOrSafety: "quality", verifiedAt: "2026-12-05", sourceUrl: "https://www.foodsafety.gov/keep-food-safe/foodkeeper-app", notes: "Refrigeration slows ripening; peel may darken." },
  { ingredientName: "beef", locationName: "refrigerator", state: "raw", maxDays: 3, qualityOrSafety: "safety", verifiedAt: "2026-12-05", sourceUrl: "https://www.foodsafety.gov/food-safety-charts/cold-food-storage-charts", notes: "Steaks/roasts/chops; ground use within 1-2 days." },
  { ingredientName: "chicken", locationName: "refrigerator", state: "raw", maxDays: 2, qualityOrSafety: "safety", verifiedAt: "2026-12-05", sourceUrl: "https://www.foodsafety.gov/food-safety-charts/cold-food-storage-charts" },
  { ingredientName: "chicken", locationName: "refrigerator", state: "cooked", maxDays: 4, qualityOrSafety: "safety", verifiedAt: "2026-12-05", sourceUrl: "https://www.foodsafety.gov/food-safety-charts/cold-food-storage-charts" },
  { ingredientName: "cooked beans", locationName: "refrigerator", state: "cooked", maxDays: 5, qualityOrSafety: "safety", verifiedAt: "2026-12-05", sourceUrl: "https://www.foodsafety.gov/keep-food-safe/foodkeeper-app" },
  { ingredientName: "cooked pasta", locationName: "refrigerator", state: "cooked", maxDays: 5, qualityOrSafety: "safety", verifiedAt: "2026-12-05", sourceUrl: "https://www.foodsafety.gov/keep-food-safe/foodkeeper-app" },
  { ingredientName: "cooked rice", locationName: "refrigerator", state: "cooked", maxDays: 4, qualityOrSafety: "safety", verifiedAt: "2026-12-05", sourceUrl: "https://www.foodsafety.gov/food-safety-charts/cold-food-storage-charts" },
  { ingredientName: "cream cheese", locationName: "refrigerator", state: "opened", maxDays: 14, qualityOrSafety: "quality", verifiedAt: "2026-12-05", sourceUrl: "https://www.foodsafety.gov/food-safety-charts/cold-food-storage-charts" },
  { ingredientName: "fish", locationName: "refrigerator", state: "raw", maxDays: 2, qualityOrSafety: "safety", verifiedAt: "2026-12-05", sourceUrl: "https://www.foodsafety.gov/food-safety-charts/cold-food-storage-charts" },
  { ingredientName: "grapes", locationName: "refrigerator", state: "raw", maxDays: 7, qualityOrSafety: "quality", verifiedAt: "2026-12-05", sourceUrl: "https://www.foodsafety.gov/keep-food-safe/foodkeeper-app" },
  { ingredientName: "green beans", locationName: "refrigerator", state: "raw", maxDays: 7, qualityOrSafety: "quality", verifiedAt: "2026-12-05", sourceUrl: "https://www.foodsafety.gov/keep-food-safe/foodkeeper-app" },
  { ingredientName: "ground meat", locationName: "refrigerator", state: "raw", maxDays: 2, qualityOrSafety: "safety", verifiedAt: "2026-12-05", sourceUrl: "https://www.foodsafety.gov/food-safety-charts/cold-food-storage-charts" },
  { ingredientName: "hard boiled eggs", locationName: "refrigerator", state: "cooked", maxDays: 7, qualityOrSafety: "safety", verifiedAt: "2026-12-05", sourceUrl: "https://www.foodsafety.gov/food-safety-charts/cold-food-storage-charts" },
  { ingredientName: "herbs", locationName: "refrigerator", state: "raw", maxDays: 7, qualityOrSafety: "quality", verifiedAt: "2026-12-05", sourceUrl: "https://www.foodsafety.gov/keep-food-safe/foodkeeper-app", notes: "Fresh herbs; basil is better at room temp." },
  { ingredientName: "kale", locationName: "refrigerator", state: "raw", maxDays: 5, qualityOrSafety: "quality", verifiedAt: "2026-12-05", sourceUrl: "https://www.foodsafety.gov/keep-food-safe/foodkeeper-app" },
  { ingredientName: "leftovers", locationName: "refrigerator", state: "cooked", maxDays: 4, qualityOrSafety: "safety", verifiedAt: "2026-12-05", sourceUrl: "https://www.foodsafety.gov/food-safety-charts/cold-food-storage-charts" },
  { ingredientName: "lemons", locationName: "refrigerator", state: "raw", maxDays: 42, qualityOrSafety: "quality", verifiedAt: "2026-12-05", sourceUrl: "https://www.foodsafety.gov/keep-food-safe/foodkeeper-app" },
  { ingredientName: "limes", locationName: "refrigerator", state: "raw", maxDays: 42, qualityOrSafety: "quality", verifiedAt: "2026-12-05", sourceUrl: "https://www.foodsafety.gov/keep-food-safe/foodkeeper-app" },
  { ingredientName: "mushrooms", locationName: "refrigerator", state: "raw", maxDays: 7, qualityOrSafety: "quality", verifiedAt: "2026-12-05", sourceUrl: "https://www.foodsafety.gov/keep-food-safe/foodkeeper-app" },
  { ingredientName: "oranges", locationName: "refrigerator", state: "raw", maxDays: 21, qualityOrSafety: "quality", verifiedAt: "2026-12-05", sourceUrl: "https://www.foodsafety.gov/keep-food-safe/foodkeeper-app" },
  { ingredientName: "pesto", locationName: "refrigerator", state: "opened", maxDays: 7, qualityOrSafety: "safety", verifiedAt: "2026-12-05", sourceUrl: "https://www.foodsafety.gov/keep-food-safe/foodkeeper-app" },
  { ingredientName: "salad greens", locationName: "refrigerator", state: "raw", maxDays: 5, qualityOrSafety: "quality", verifiedAt: "2026-12-05", sourceUrl: "https://www.foodsafety.gov/keep-food-safe/foodkeeper-app" },
  { ingredientName: "salsa", locationName: "refrigerator", state: "opened", maxDays: 7, qualityOrSafety: "safety", verifiedAt: "2026-12-05", sourceUrl: "https://www.foodsafety.gov/keep-food-safe/foodkeeper-app" },
  { ingredientName: "sour cream", locationName: "refrigerator", state: "opened", maxDays: 21, qualityOrSafety: "quality", verifiedAt: "2026-12-05", sourceUrl: "https://www.foodsafety.gov/food-safety-charts/cold-food-storage-charts" },
  { ingredientName: "strawberries", locationName: "refrigerator", state: "raw", maxDays: 3, qualityOrSafety: "quality", verifiedAt: "2026-12-05", sourceUrl: "https://www.foodsafety.gov/keep-food-safe/foodkeeper-app" },
  { ingredientName: "tomato sauce", locationName: "refrigerator", state: "opened", maxDays: 5, qualityOrSafety: "safety", verifiedAt: "2026-12-05", sourceUrl: "https://www.foodsafety.gov/keep-food-safe/foodkeeper-app" },
  { ingredientName: "zucchini", locationName: "refrigerator", state: "raw", maxDays: 5, qualityOrSafety: "quality", verifiedAt: "2026-12-05", sourceUrl: "https://www.foodsafety.gov/keep-food-safe/foodkeeper-app" },
];
