import Link from "next/link";
import Image from "next/image";
import { ensureReady, getHouseholdId, getDashboardData } from "@/lib/db/queries";
import { Refrigerator, Archive, Snowflake, Clock, ArrowRight, ShoppingCart, Circle } from "lucide-react";

export const dynamic = "force-dynamic";

const cardStyles: Record<string, { bg: string; icon: typeof Refrigerator }> = {
  refrigerator: { bg: "bg-[var(--fridge)]", icon: Refrigerator },
  pantry: { bg: "bg-[var(--pantry)]", icon: Archive },
  freezer: { bg: "bg-[var(--freezer)]", icon: Snowflake },
};

const recipeImages = [
  "https://images.unsplash.com/photo-1585937421612-70a008356fbe?auto=format&fit=crop&w=1200&q=80",
  "https://images.unsplash.com/photo-1512058564366-18510be2db19?auto=format&fit=crop&w=1200&q=80",
  "https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=1200&q=80",
  "https://images.unsplash.com/photo-1473093295043-cdd812d0e601?auto=format&fit=crop&w=1200&q=80",
];

export default async function DashboardPage() {
  await ensureReady();
  const hid = getHouseholdId();
  const data = getDashboardData(hid);

  const byName = new Map(data.totalsByLocation.map((t) => [t.location.name.toLowerCase(), t.count]));
  const overview = [
    { key: "refrigerator", title: "Refrigerator", value: byName.get("refrigerator") ?? 0, href: "/inventory" },
    { key: "pantry", title: "Pantry", value: byName.get("pantry") ?? 0, href: "/inventory" },
    { key: "freezer", title: "Freezer", value: byName.get("freezer") ?? 0, href: "/inventory" },
    { key: "use_soon", title: "Use soon", value: data.expiring.length, href: "/expiration" },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="page-title">Your kitchen at a glance</h1>
        <p className="page-sub">A calm overview of what you have, what to cook, and what to pick up next.</p>
      </div>

      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {overview.map((item) => {
          const style = cardStyles[item.key];
          const Icon = item.key === "use_soon" ? Clock : style.icon;
          const bg = item.key === "use_soon" ? "bg-[var(--expiring)]" : style.bg;
          return (
            <Link key={item.key} href={item.href} className={`rounded-[20px] border border-[rgba(52,75,59,0.06)] p-5 min-h-[168px] flex flex-col justify-between transition-transform hover:-translate-y-[1px] ${bg}`}>
              <div className="flex items-start justify-between gap-4">
                <div className="text-[15px] font-medium text-[#5F665F]">{item.title}</div>
                <div className="w-11 h-11 rounded-2xl bg-white/55 text-[#41694E] flex items-center justify-center">
                  <Icon size={22} strokeWidth={1.7} />
                </div>
              </div>
              <div>
                <div className="text-[40px] leading-none font-semibold tracking-[-0.02em] text-[#344B3B]">{item.value}</div>
                <div className="mt-2 text-[14px] text-[#6F726D]">{item.value === 1 ? "item" : "items"}</div>
              </div>
            </Link>
          );
        })}
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-[1.65fr_1fr] gap-6">
        <section className="card p-6 md:p-7">
          <div className="flex items-end justify-between gap-4 mb-5">
            <div>
              <h2 className="section-title">What can I cook today?</h2>
              <p className="section-sub">Recipes based on what is already in your kitchen.</p>
            </div>
            <Link href="/recipes" className="text-sm font-medium text-[#41694E] flex items-center gap-1.5 shrink-0">See recipes <ArrowRight size={15}/></Link>
          </div>
          {data.recipes.length === 0 ? (
            <div className="rounded-2xl bg-[var(--bg-muted)] p-8 text-center text-[var(--fg-muted)]">
              <p className="font-medium text-[#344B3B]">No recipes yet</p>
              <p className="text-sm mt-1">Add recipes to see what you can cook from your inventory.</p>
              <Link href="/recipes" className="btn mt-4">Add a recipe</Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {data.recipes.map((r, idx) => {
                const img = r.image || recipeImages[idx % recipeImages.length];
                const available = r.missing === 0;
                return (
                  <Link key={r.id} href={`/recipes/${r.id}`} className="group rounded-[20px] border border-[var(--border)] bg-white overflow-hidden hover:border-[#D4D8D1] transition-colors">
                    <div className="relative aspect-[4/3] bg-[#ECEAE5]">
                      <Image src={img} alt={r.name} fill className="object-cover" sizes="(max-width: 768px) 100vw, 40vw" />
                    </div>
                    <div className="p-4">
                      <div className="text-[20px] font-semibold tracking-[-0.01em] text-[#344B3B]">{r.name}</div>
                      <div className="mt-2 flex items-center gap-2 text-[14px]">
                        <span className={`inline-block w-2 h-2 rounded-full ${available ? "bg-[#47754D]" : "bg-[#9B7437]"}`} />
                        <span className={available ? "text-[#47754D]" : "text-[#9B7437]"}>
                          {available ? "All ingredients available" : `${r.missing} ingredient${r.missing === 1 ? "" : "s"} missing`}
                        </span>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </section>

        <section className="card p-6 md:p-7 flex flex-col">
          <div className="flex items-start justify-between gap-4 mb-5">
            <div>
              <h2 className="section-title">Upcoming grocery trip</h2>
              <p className="section-sub">{data.grocery.unchecked} item{data.grocery.unchecked === 1 ? "" : "s"} to pick up</p>
            </div>
            <Link href="/grocery" className="w-10 h-10 rounded-xl bg-[#F3F2EE] text-[#41694E] flex items-center justify-center shrink-0" aria-label="Open groceries">
              <ShoppingCart size={18} />
            </Link>
          </div>

          {data.groceryItems.length === 0 ? (
            <div className="rounded-2xl bg-[var(--bg-muted)] p-6 text-center text-[var(--fg-muted)] flex-1 flex flex-col items-center justify-center">
              <p className="font-medium text-[#344B3B]">Your list is clear</p>
              <p className="text-sm mt-1">Low or empty items will be easy to add from inventory.</p>
              <Link href="/grocery" className="btn mt-4">Open groceries</Link>
            </div>
          ) : (
            <div className="space-y-3 flex-1">
              {data.groceryItems.map((item) => {
                const status = (item.notes || "").toLowerCase().includes("empty") ? "Empty" : (item.notes || "").toLowerCase().includes("low") ? "Running low" : (item.priority === "high" ? "Running low" : "Needed");
                return (
                  <div key={item.id} className="flex items-center gap-3 py-3 border-b border-[var(--border)] last:border-0">
                    <div className="w-6 h-6 rounded-full border border-[#CFCBC2] bg-white flex items-center justify-center text-transparent shrink-0">
                      <Circle size={10} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-[15px] font-medium text-[#344B3B] truncate">{item.name}</div>
                      <div className="text-[13px] text-[#777970] mt-0.5">{status}</div>
                    </div>
                    <div className="text-[13px] text-[#777970]">{item.quantity} {item.unit}</div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="mt-6 pt-5 border-t border-[var(--border)] flex items-end justify-between gap-4">
            <div>
              <div className="text-[13px] text-[#777970]">Estimated total</div>
              <div className="text-[28px] font-semibold tracking-[-0.01em] text-[#344B3B] mt-1">€{data.grocery.estimatedTotal.toFixed(2)}</div>
            </div>
            <Link href="/grocery" className="btn btn-primary">Open list</Link>
          </div>
        </section>
      </div>

      <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-[#777970] pt-1">
        <Link href="/inventory?add=1" className="hover:text-[#344B3B]">Add ingredient</Link>
        <Link href="/inventory" className="hover:text-[#344B3B]">Update inventory</Link>
        <Link href="/reminders" className="hover:text-[#344B3B]">Reminders ({data.reminders.unread})</Link>
        <Link href="/purchases" className="hover:text-[#344B3B]">Purchase history</Link>
      </div>
    </div>
  );
}
