import Link from "next/link";
import { ensureReady, getHouseholdId, getPurchasesData } from "@/lib/db/queries";
import { Receipt, Wallet, Store, CalendarDays, Package, ArrowRight } from "lucide-react";

export const dynamic = "force-dynamic";

function money(n: number) {
  return `€${n.toFixed(2)}`;
}

export default async function PurchasesPage() {
  await ensureReady();
  const hid = getHouseholdId();
  const data = getPurchasesData(hid);
  const month = new Date().toISOString().slice(0, 7);
  const thisMonth = data.purchases.filter((p) => p.purchasedAt?.startsWith(month));
  const monthTotal = thisMonth.reduce((sum, p) => sum + (p.price ?? 0), 0);
  const maxStore = Math.max(1, ...data.byStore.map((s) => s.value));
  const maxCategory = Math.max(1, ...data.byCategory.map((s) => s.value));

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="page-title">Purchase History</h1>
          <p className="page-sub">Prices recorded from inventory adds and grocery check-offs, grouped by store and category.</p>
        </div>
        <Link href="/inventory?add=1" className="btn btn-primary"><Package size={16}/>Add with price</Link>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="card p-4"><div className="flex items-center gap-2 text-[13px] text-[var(--fg-muted)]"><Wallet size={14}/>Total spent</div><div className="mt-2 text-2xl font-semibold">{money(data.total)}</div></div>
        <div className="card p-4"><div className="flex items-center gap-2 text-[13px] text-[var(--fg-muted)]"><CalendarDays size={14}/>This month</div><div className="mt-2 text-2xl font-semibold">{money(monthTotal)}</div></div>
        <div className="card p-4"><div className="flex items-center gap-2 text-[13px] text-[var(--fg-muted)]"><Receipt size={14}/>Purchases</div><div className="mt-2 text-2xl font-semibold">{data.purchases.length}</div></div>
        <div className="card p-4"><div className="flex items-center gap-2 text-[13px] text-[var(--fg-muted)]"><Store size={14}/>Top store</div><div className="mt-2 text-xl font-semibold truncate">{data.byStore[0]?.name ?? "—"}</div><div className="text-xs text-[var(--fg-muted)]">{data.byStore[0] ? money(data.byStore[0].value) : "No priced purchases"}</div></div>
      </div>

      {(data.byStore.length > 0 || data.byCategory.length > 0) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <section className="card p-5">
            <h2 className="font-semibold mb-3">Spending by store</h2>
            {data.byStore.length === 0 ? <p className="text-sm text-[var(--fg-muted)]">No store prices yet.</p> : (
              <div className="space-y-3">
                {data.byStore.map((s) => (
                  <div key={s.name}>
                    <div className="flex items-center justify-between text-sm mb-1"><span>{s.name}</span><span className="text-[var(--fg-muted)]">{money(s.value)}</span></div>
                    <div className="h-2 rounded-full bg-[var(--bg-muted)]"><div className="h-2 rounded-full bg-[var(--sage)]" style={{ width: `${Math.max(4, (s.value / maxStore) * 100)}%` }} /></div>
                  </div>
                ))}
              </div>
            )}
          </section>
          <section className="card p-5">
            <h2 className="font-semibold mb-3">Spending by category</h2>
            {data.byCategory.length === 0 ? <p className="text-sm text-[var(--fg-muted)]">No category prices yet.</p> : (
              <div className="space-y-3">
                {data.byCategory.map((s) => (
                  <div key={s.name}>
                    <div className="flex items-center justify-between text-sm mb-1"><span className="capitalize">{s.name}</span><span className="text-[var(--fg-muted)]">{money(s.value)}</span></div>
                    <div className="h-2 rounded-full bg-[var(--bg-muted)]"><div className="h-2 rounded-full bg-[var(--sage)]" style={{ width: `${Math.max(4, (s.value / maxCategory) * 100)}%` }} /></div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      <section className="card overflow-hidden">
        <div className="px-5 py-4 border-b border-[var(--border)] flex items-center justify-between">
          <div>
            <h2 className="font-semibold text-lg">All purchases</h2>
            <p className="text-sm text-[var(--fg-muted)]">Newest first.{data.sampleCount > 0 ? ` ${data.sampleCount} sample purchase${data.sampleCount === 1 ? "" : "s"} included.` : ""}</p>
          </div>
          {data.sampleCount > 0 && <Link href="/settings" className="text-sm text-[var(--sage-dark)] font-medium flex items-center gap-1">Manage samples <ArrowRight size={14}/></Link>}
        </div>
        {data.purchases.length === 0 ? (
          <div className="p-10 text-center">
            <Receipt size={30} className="mx-auto mb-2 opacity-40" />
            <p className="font-medium text-lg">No purchases recorded</p>
            <p className="text-[var(--fg-muted)] mt-1">Add an item with a price or purchase date, or check off a grocery item into inventory.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-[var(--fg-muted)] border-b border-[var(--border)]">
                  <th className="px-4 py-2.5 font-medium">Date</th>
                  <th className="px-4 py-2.5 font-medium">Item</th>
                  <th className="px-4 py-2.5 font-medium">Store</th>
                  <th className="px-4 py-2.5 font-medium">Category</th>
                  <th className="px-4 py-2.5 font-medium">Qty</th>
                  <th className="px-4 py-2.5 font-medium text-right">Price</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {data.purchases.map((p) => (
                  <tr key={p.id}>
                    <td className="px-4 py-3 text-[var(--fg-muted)] whitespace-nowrap">{p.purchasedAt ? new Date(p.purchasedAt + "T00:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "—"}</td>
                    <td className="px-4 py-3"><span className="font-medium">{p.name}</span>{p.isSample && <span className="ml-2 text-[10px] uppercase tracking-wide px-1.5 py-0.5 rounded bg-[var(--bg-muted)] text-[var(--fg-muted)]">Sample</span>}</td>
                    <td className="px-4 py-3 text-[var(--fg-muted)]">{p.supermarket ?? "—"}</td>
                    <td className="px-4 py-3 text-[var(--fg-muted)] capitalize">{p.category ?? "—"}</td>
                    <td className="px-4 py-3 text-[var(--fg-muted)]">{p.quantity ? `${p.quantity} ${p.unit}` : "—"}</td>
                    <td className="px-4 py-3 text-right font-medium">{p.price != null ? money(p.price) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
