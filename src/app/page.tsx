import Link from "next/link";
import { ensureReady, getHouseholdId, getDashboardData } from "@/lib/db/queries";
import { Mic, Refrigerator, Archive, Snowflake, Clock, ArrowRight, Soup, Salad, EggFried, Banana, Wheat, CookingPot, Sandwich, Croissant, Carrot, Pizza, type LucideIcon } from "lucide-react";

export const dynamic = "force-dynamic";

const TILES: { key: string; title: string; icon: LucideIcon; bg: string; href: string }[] = [
  { key: "refrigerator", title: "Refrigerator", icon: Refrigerator, bg: "bg-[var(--fridge)]", href: "/inventory" },
  { key: "pantry", title: "Pantry", icon: Archive, bg: "bg-[var(--pantry)]", href: "/inventory" },
  { key: "freezer", title: "Freezer", icon: Snowflake, bg: "bg-[var(--freezer)]", href: "/inventory" },
  { key: "use_soon", title: "Use soon", icon: Clock, bg: "bg-[var(--expiring)]", href: "/expiration" },
];

// Recipes have no photos yet, so each card gets a warm illustrated tile picked from its name.
const ART: { match: RegExp; icon: LucideIcon; bg: string }[] = [
  { match: /curry|soup|stew|chili|dal|broth/i, icon: Soup, bg: "from-[#E9D9B8] to-[#D9B98A]" },
  { match: /salad|bowl|greens/i, icon: Salad, bg: "from-[#DCE7D5] to-[#B9CFAE]" },
  { match: /egg|scramble|omelet|frittata|tofu/i, icon: EggFried, bg: "from-[#F1E6C6] to-[#E2CC8F]" },
  { match: /banana|yogurt|smoothie|fruit|oat/i, icon: Banana, bg: "from-[#F3E9CC] to-[#E5D29A]" },
  { match: /rice|stir|fry|noodle|pasta|seitan/i, icon: Wheat, bg: "from-[#EADBC8] to-[#D3B996]" },
  { match: /sandwich|toast|wrap/i, icon: Sandwich, bg: "from-[#EDE0CC] to-[#D8C3A0]" },
  { match: /bread|bake|croissant|cake/i, icon: Croissant, bg: "from-[#EFDDC5] to-[#DDBE94]" },
  { match: /carrot|veg|roast/i, icon: Carrot, bg: "from-[#F1DCCB] to-[#E2B896]" },
  { match: /pizza/i, icon: Pizza, bg: "from-[#F0D9CC] to-[#DDB29C]" },
];
const DEFAULT_ART = { icon: CookingPot, bg: "from-[#E3E9DF] to-[#C7D3C1]" };

function RecipeArt({ name }: { name: string }) {
  const art = ART.find((a) => a.match.test(name)) ?? DEFAULT_ART;
  const Icon = art.icon;
  return (
    <div className={`relative aspect-[5/3] max-h-[280px] w-full rounded-[22px] bg-gradient-to-br ${art.bg} dark:opacity-80 flex items-center justify-center overflow-hidden`}>
      <div className="absolute -right-8 -bottom-10 w-48 h-48 rounded-full bg-white/20" />
      <div className="absolute -left-6 -top-8 w-32 h-32 rounded-full bg-white/15" />
      <Icon size={84} strokeWidth={1.1} className="relative text-[#3D4A3F]/70" aria-hidden />
    </div>
  );
}

const STOCK_LABEL: Record<string, string> = { empty: "Empty", low: "Running low", half: "Half full", full: "In stock" };

export default async function DashboardPage() {
  await ensureReady();
  const data = getDashboardData(getHouseholdId());

  const byName = new Map(data.totalsByLocation.map((t) => [t.location.name.toLowerCase(), t.count]));
  const counts: Record<string, number> = {
    refrigerator: byName.get("refrigerator") ?? 0,
    pantry: byName.get("pantry") ?? 0,
    freezer: byName.get("freezer") ?? 0,
    use_soon: data.expiring.length,
  };
  const items = (n: number) => `${n} ${n === 1 ? "item" : "items"}`;

  const groceryRows = data.groceryItems.length > 0
    ? data.groceryItems.map((i) => ({ id: i.id, name: i.name, status: i.stockLevel ? STOCK_LABEL[i.stockLevel] ?? "" : `${i.quantity} ${i.unit}` }))
    : data.grocerySuggestions.map((s) => ({ id: s.ingredientId, name: s.name, status: STOCK_LABEL[s.stockLevel] ?? "" }));
  const showingSuggestions = data.groceryItems.length === 0 && groceryRows.length > 0;

  return (
    <div className="space-y-9">
      <section>
        <div className="flex flex-wrap items-end justify-between gap-3 mb-5">
          <h1 className="text-[30px] md:text-[40px] font-semibold tracking-[-0.02em] leading-tight text-[var(--fg)]">Your kitchen at a glance</h1>
          <Link href="/add" className="btn btn-primary min-h-[48px] px-5 text-[15px]"><Mic size={18} /> Add what I bought</Link>
        </div>
        <div className="grid grid-cols-2 2xl:grid-cols-4 gap-3 sm:gap-4">
          {TILES.map((t) => {
            const Icon = t.icon;
            return (
              <Link key={t.key} href={t.href}
                className={`${t.bg} rounded-[22px] px-4 py-4 sm:px-5 sm:py-5 min-h-[130px] sm:min-h-[150px] flex flex-col justify-between transition-transform hover:-translate-y-[1px] active:translate-y-0`}>
                <Icon size={30} strokeWidth={1.5} className="text-[var(--sage-dark)]" aria-hidden />
                <div>
                  <div className="text-[17px] text-[var(--fg)]/80 mt-3">{t.title}</div>
                  <div className="text-[26px] sm:text-[36px] md:text-[42px] font-semibold tracking-[-0.02em] leading-none mt-1.5 text-[var(--fg)]">{items(counts[t.key])}</div>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      <section>
        <div className="flex items-end justify-between gap-4 mb-5">
          <h2 className="text-[26px] md:text-[34px] font-semibold tracking-[-0.02em] leading-tight text-[var(--fg)]">What can I cook today?</h2>
          <Link href="/recipes" className="text-[15px] font-medium text-[var(--sage)] flex items-center gap-1.5 shrink-0 pb-1">All recipes <ArrowRight size={16} /></Link>
        </div>
        {data.recipes.length === 0 ? (
          <div className="rounded-[22px] bg-[var(--bg-muted)] p-8 text-center">
            <p className="font-medium text-[var(--fg)]">No recipes yet</p>
            <p className="text-sm mt-1 text-[var(--fg-muted)]">Add recipes to see what you can cook from your inventory.</p>
            <Link href="/recipes" className="btn mt-4">Add a recipe</Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            {data.recipes.map((r) => {
              const ready = r.missing === 0;
              return (
                <Link key={r.id} href="/recipes" className="group block">
                  <div className="transition-transform group-hover:-translate-y-[1px]"><RecipeArt name={r.name} /></div>
                  <div className="mt-3 text-[20px] text-[var(--fg)]">{r.name}</div>
                  <div className={`mt-0.5 text-[17px] ${ready ? "text-[var(--sage)]" : "text-[var(--warn-text)]"}`}
                    title={ready ? undefined : `Missing: ${r.missingNames.join(", ")}`}>
                    {ready ? "All ingredients available" : `${r.missing} ingredient${r.missing === 1 ? "" : "s"} missing`}
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      <section className="rounded-[22px] bg-[var(--bg-card)] border border-[var(--border)] px-5 md:px-6 pt-5 pb-5">
        <div className="flex items-start justify-between gap-4 pb-5 border-b border-[var(--border)]">
          <div>
            <h2 className="text-[20px] md:text-[22px] font-semibold text-[var(--fg)]">Upcoming grocery trip</h2>
            {showingSuggestions && <p className="text-[14px] text-[var(--fg-muted)] mt-1">Your list is empty. These are running low:</p>}
          </div>
          <Link href="/grocery" className="text-[17px] text-[var(--fg-muted)] hover:text-[var(--fg)] shrink-0">
            {items(data.groceryItems.length > 0 ? data.grocery.unchecked : groceryRows.length)}
          </Link>
        </div>

        {groceryRows.length === 0 ? (
          <div className="py-8 text-center">
            <p className="font-medium text-[var(--fg)]">Nothing to buy right now</p>
            <p className="text-sm mt-1 text-[var(--fg-muted)]">Items you mark as running low or empty will show up here.</p>
          </div>
        ) : (
          <ul className="py-3">
            {groceryRows.map((row) => (
              <li key={row.id}>
                <Link href="/grocery" className="flex items-center gap-4 py-3 min-h-[52px] rounded-xl hover:bg-[var(--bg-muted)] -mx-2 px-2">
                  <span className="w-[20px] h-[20px] rounded-[5px] border-[1.5px] border-[var(--fg)]/70 shrink-0" aria-hidden />
                  <span className="flex-1 min-w-0 truncate text-[18px] text-[var(--fg)]">{row.name}</span>
                  <span className="text-[17px] text-[var(--fg-muted)] shrink-0">{row.status}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}

        <div className="pt-5 border-t border-[var(--border)] flex items-center justify-between gap-4">
          <div className="text-[16px] sm:text-[18px] text-[var(--fg)]">Estimated total</div>
          <div className="flex items-center gap-4">
            <div className="text-[24px] font-semibold text-[var(--fg)]">€{data.grocery.estimatedTotal.toFixed(2)}</div>
            <Link href="/grocery" className="btn btn-primary whitespace-nowrap">Open list</Link>
          </div>
        </div>
      </section>

      <div className="flex flex-wrap gap-x-6 gap-y-2 text-[15px] text-[var(--fg-muted)]">
        <Link href="/inventory?add=1" className="hover:text-[var(--fg)]">Add ingredient</Link>
        <Link href="/inventory" className="hover:text-[var(--fg)]">Update inventory</Link>
        <Link href="/reminders" className="hover:text-[var(--fg)]">Reminders ({data.reminders.unread})</Link>
        <Link href="/purchases" className="hover:text-[var(--fg)]">Purchase history</Link>
      </div>
    </div>
  );
}
