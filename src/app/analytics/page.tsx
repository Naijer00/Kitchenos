import { ensureReady, getHouseholdId, getAnalyticsData } from "@/lib/db/queries";
import { Wallet, ShoppingCart, TrendingDown, Trash2, Package, AlertTriangle, BarChart3, ArrowDownUp } from "lucide-react";

export const dynamic = "force-dynamic";

function money(n: number) { return `€${n.toFixed(2)}`; }

export default async function AnalyticsPage() {
  await ensureReady();
  const hid = getHouseholdId();
  const data = getAnalyticsData(hid);
  const maxMonth = Math.max(1, ...data.monthly.map((m) => m.value));
  const maxCat = Math.max(1, ...data.categories.map((m) => m.value));
  const maxStore = Math.max(1, ...data.stores.map((m) => m.value));

  return (
    <div className="space-y-5">
      <div>
        <h1 className="page-title">Analytics</h1>
        <p className="page-sub">Spending, waste, and kitchen activity from your recorded purchases and inventory actions.</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Stat icon={Wallet} label="Total spent" value={money(data.totalSpent)} sub={`${data.purchaseCount} purchases`} />
        <Stat icon={ShoppingCart} label="This month" value={money(data.monthSpent)} sub={data.avgPurchase ? `Avg ${money(data.avgPurchase)} / purchase` : "No purchases this month"} />
        <Stat icon={TrendingDown} label="Consumed" value={String(data.consumedCount)} sub="Recorded consume actions" />
        <Stat icon={Trash2} label="Discarded / waste" value={String(data.disposedCount)} sub="Disposed or expired actions" />
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Stat icon={Package} label="In inventory" value={String(data.inventoryCount)} sub="Active batches" />
        <Stat icon={AlertTriangle} label="Needs attention" value={String(data.expiringSoon)} sub="Approaching/past limits" />
        <Stat icon={BarChart3} label="Low / empty" value={String(data.lowOrEmpty)} sub="Restock candidates" />
        <Stat icon={ArrowDownUp} label="Waste rate" value={data.consumedCount + data.disposedCount === 0 ? "—" : `${Math.round((data.disposedCount / (data.consumedCount + data.disposedCount)) * 100)}%`} sub="Discarded of tracked actions" />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <section className="card p-5">
          <h2 className="font-semibold mb-1">Monthly spending</h2>
          <p className="text-sm text-[var(--fg-muted)] mb-4">Based on recorded purchase prices.</p>
          {data.monthly.length === 0 ? <Empty text="No priced purchases yet. Add prices when stocking inventory or checking off groceries." /> : (
            <div className="space-y-3">
              {data.monthly.map((m) => (
                <div key={m.month}>
                  <div className="flex items-center justify-between text-sm mb-1"><span>{m.month}</span><span className="text-[var(--fg-muted)]">{money(m.value)}</span></div>
                  <div className="h-2.5 rounded-full bg-[var(--bg-muted)]"><div className="h-2.5 rounded-full bg-[var(--sage)]" style={{ width: `${Math.max(4, (m.value / maxMonth) * 100)}%` }} /></div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="card p-5">
          <h2 className="font-semibold mb-1">Spending by category</h2>
          <p className="text-sm text-[var(--fg-muted)] mb-4">Where your grocery money goes.</p>
          {data.categories.length === 0 ? <Empty text="No category spending yet." /> : (
            <div className="space-y-3">
              {data.categories.slice(0, 8).map((c) => (
                <div key={c.name}>
                  <div className="flex items-center justify-between text-sm mb-1"><span className="capitalize">{c.name}</span><span className="text-[var(--fg-muted)]">{money(c.value)}</span></div>
                  <div className="h-2.5 rounded-full bg-[var(--bg-muted)]"><div className="h-2.5 rounded-full bg-[var(--sage)]" style={{ width: `${Math.max(4, (c.value / maxCat) * 100)}%` }} /></div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <section className="card p-5">
          <h2 className="font-semibold mb-1">Top stores</h2>
          <p className="text-sm text-[var(--fg-muted)] mb-4">By recorded spend.</p>
          {data.stores.length === 0 ? <Empty text="No store data yet." /> : (
            <div className="space-y-3">
              {data.stores.slice(0, 6).map((s) => (
                <div key={s.name}>
                  <div className="flex items-center justify-between text-sm mb-1"><span>{s.name}</span><span className="text-[var(--fg-muted)]">{money(s.value)}</span></div>
                  <div className="h-2 rounded-full bg-[var(--bg-muted)]"><div className="h-2 rounded-full bg-[var(--sage)]" style={{ width: `${Math.max(4, (s.value / maxStore) * 100)}%` }} /></div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="card p-5">
          <h2 className="font-semibold mb-1">Most purchased</h2>
          <p className="text-sm text-[var(--fg-muted)] mb-4">Frequently bought items.</p>
          {data.topPurchased.length === 0 ? <Empty text="No purchases yet." /> : (
            <ul className="space-y-2">
              {data.topPurchased.map((p) => (
                <li key={p.name} className="flex items-center justify-between gap-3 text-sm">
                  <span className="truncate">{p.name}</span>
                  <span className="text-[var(--fg-muted)] shrink-0">{p.count}× · {money(p.total)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card p-5">
          <h2 className="font-semibold mb-1">Waste hotspots</h2>
          <p className="text-sm text-[var(--fg-muted)] mb-4">Items discarded most often.</p>
          {data.topWaste.length === 0 ? <Empty text="No discard/expired actions recorded yet. Use Remove with a reason on inventory items to track waste." /> : (
            <ul className="space-y-2">
              {data.topWaste.map((w) => (
                <li key={w.name} className="flex items-center justify-between gap-3 text-sm">
                  <span className="truncate">{w.name}</span>
                  <span className="text-[var(--danger-text)] shrink-0">{w.count}×</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="card overflow-hidden">
        <div className="px-5 py-4 border-b border-[var(--border)]">
          <h2 className="font-semibold text-lg">Recent activity</h2>
          <p className="text-sm text-[var(--fg-muted)]">Latest inventory transactions (consume/dispose/adjust).</p>
        </div>
        {data.recentTransactions.length === 0 ? (
          <div className="p-8"><Empty text="No transactions yet. Removing items as consumed/discarded will appear here." /></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-[var(--fg-muted)] border-b border-[var(--border)]">
                  <th className="px-4 py-2.5 font-medium">When</th>
                  <th className="px-4 py-2.5 font-medium">Item</th>
                  <th className="px-4 py-2.5 font-medium">Type</th>
                  <th className="px-4 py-2.5 font-medium">Reason</th>
                  <th className="px-4 py-2.5 font-medium text-right">Qty delta</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {data.recentTransactions.map((t) => (
                  <tr key={t.id}>
                    <td className="px-4 py-3 text-[var(--fg-muted)] whitespace-nowrap">{new Date(t.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}</td>
                    <td className="px-4 py-3 font-medium">{t.ingredientName || "—"}</td>
                    <td className="px-4 py-3 capitalize">{t.type}</td>
                    <td className="px-4 py-3 text-[var(--fg-muted)] capitalize">{t.reason || "—"}</td>
                    <td className="px-4 py-3 text-right text-[var(--fg-muted)]">{t.quantityDelta != null ? `${t.quantityDelta} ${t.unit || ""}` : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <p className="text-xs text-[var(--fg-muted)] px-1">Analytics are based on data recorded in KitchenOS. For accurate waste/spend insights, record prices and use remove reasons (consumed/discarded/expired).</p>
    </div>
  );
}

function Stat({ icon: Icon, label, value, sub }: { icon: typeof Wallet; label: string; value: string; sub: string }) {
  return (
    <div className="card p-4">
      <div className="flex items-center gap-2 text-[13px] text-[var(--fg-muted)]"><Icon size={14}/>{label}</div>
      <div className="mt-2 text-2xl font-semibold">{value}</div>
      <div className="text-xs text-[var(--fg-muted)] mt-1">{sub}</div>
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return <p className="text-sm text-[var(--fg-muted)] py-4">{text}</p>;
}
