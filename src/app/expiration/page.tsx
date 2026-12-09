import { ensureReady, getHouseholdId, getDashboardData } from "@/lib/db/queries";
import { FreshnessPill } from "@/components/freshness-pill";
import { StockBadge } from "@/components/stock-badge";

export const dynamic = "force-dynamic";

export default async function FreshnessPage() {
  await ensureReady();
  const hid = getHouseholdId();
  const data = getDashboardData(hid);
  const items = [...data.enriched].sort((a,b) => {
    const rank = (s: string) => ({red:0,orange:1,yellow:2,green:3,gray:4}[s] ?? 5);
    const r = rank(a.freshness.status) - rank(b.freshness.status);
    if (r !== 0) return r;
    return (a.freshness.daysLeft ?? 9999) - (b.freshness.daysLeft ?? 9999);
  });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="page-title">Freshness / Use First</h1>
        <p className="page-sub">Sorted by urgency. Manufacturer use-by dates take precedence over estimates. Estimates are not a safety guarantee.</p>
      </div>
      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-[var(--fg-muted)] border-b border-[var(--border)] bg-[var(--bg-muted)]/40">
              <th className="py-3 px-4 font-medium">Item</th>
              <th className="py-3 px-4 font-medium">Location</th>
              <th className="py-3 px-4 font-medium">Stock</th>
              <th className="py-3 px-4 font-medium">Status</th>
              <th className="py-3 px-4 font-medium">Key date</th>
              <th className="py-3 px-4 font-medium">Basis</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border)]">
            {items.length === 0 ? (
              <tr><td colSpan={6} className="py-10 text-center text-[var(--fg-muted)]">No inventory items yet.</td></tr>
            ) : items.map(e => (
              <tr key={e.batch.id} className="align-top">
                <td className="py-3 px-4">
                  <div className="font-medium">{e.ingredient.name}</div>
                  <div className="text-xs text-[var(--fg-muted)]">{e.batch.quantity} {e.batch.unit} · {e.batch.state}</div>
                </td>
                <td className="py-3 px-4 text-[var(--fg-muted)]">{e.location.name}</td>
                <td className="py-3 px-4"><StockBadge level={e.batch.stockLevel} /></td>
                <td className="py-3 px-4"><FreshnessPill f={e.freshness} /></td>
                <td className="py-3 px-4 text-[var(--fg-muted)]">
                  {e.batch.useByDate ? <div><span className="text-[var(--fg)]">Use by:</span> {e.batch.useByDate}</div>
                   : e.batch.estimatedMaxDate ? <div><span className="text-[var(--fg)]">Est.:</span> {e.batch.estimatedMinDate ? `${e.batch.estimatedMinDate}–` : ""}{e.batch.estimatedMaxDate}</div>
                   : e.batch.bestBeforeDate ? <div><span className="text-[var(--fg)]">Best before:</span> {e.batch.bestBeforeDate}</div>
                   : "—"}
                </td>
                <td className="py-3 px-4 text-xs text-[var(--fg-muted)]">
                  {e.freshness.kind ? <div>{e.freshness.kind}{e.freshness.qualityOrSafety ? ` (${e.freshness.qualityOrSafety})` : ""}</div> : <div>unknown</div>}
                  {e.batch.purchaseDate && <div>purchased {e.batch.purchaseDate}</div>}
                  {e.batch.openedDate && <div>opened {e.batch.openedDate}</div>}
                  {e.batch.preparedDate && <div>prepared {e.batch.preparedDate}</div>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
