"use client";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { Plus, Search, X, Pencil, Trash2, UtensilsCrossed, Mic } from "lucide-react";
import { CATEGORIES, STOCK_LEVELS, STATES, UNITS } from "@/lib/types";
import { FreshnessPill } from "@/components/freshness-pill";
import { StockBadge } from "@/components/stock-badge";
import { cn } from "@/lib/utils";
import type { FreshnessResult } from "@/lib/shelf-life/engine";

type Location = { id: string; name: string };
type Batch = {
  id: string; ingredientId: string; locationId: string; quantity: number; unit: string;
  stockLevel: string; state: string; purchaseDate: string | null; openedDate: string | null;
  preparedDate: string | null; bestBeforeDate: string | null; useByDate: string | null;
  estimatedMinDate: string | null; estimatedMaxDate: string | null; estimateQualityOrSafety: string | null;
  notes: string | null; price: number | null; supermarket: string | null; isSample: boolean;
  createdAt: string; updatedAt: string;
};
type Ingredient = { id: string; name: string; category: string; defaultUnit: string; isSample: boolean };
type Row = { batch: Batch; ingredient: Ingredient; location: Location; freshness: FreshnessResult; daysSincePurchase?: number };
type FormState = {
  name: string; category: string; locationId: string; quantity: number | string; unit: string;
  stockLevel: string; state: string; purchaseDate: string; openedDate: string; preparedDate: string;
  bestBeforeDate: string; useByDate: string; notes: string; price: number | string; supermarket: string;
};

function todayLocal() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
}

const emptyForm = (locations: Location[]): FormState => ({
  name: "", category: "other", locationId: locations[0]?.id || "", quantity: 1, unit: "pcs",
  stockLevel: "full", state: "unopened", purchaseDate: todayLocal(),
  openedDate: "", preparedDate: "", bestBeforeDate: "", useByDate: "", notes: "", price: "", supermarket: "",
});

export function InventoryClient({ locations }: { locations: Location[] }) {
  const sp = useSearchParams();
  const router = useRouter();
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [locFilter, setLocFilter] = useState("all");
  const [catFilter, setCatFilter] = useState(sp.get("cat") || "all");
  const [stockFilter, setStockFilter] = useState("all");
  const [sort, setSort] = useState("updated");
  const [showForm, setShowForm] = useState(sp.get("add") === "1");
  const [editing, setEditing] = useState<Row | null>(null);
  const [form, setForm] = useState<FormState>(() => ({
    ...emptyForm(locations),
    category: sp.get("category") || "other",
    state: sp.get("state") || "unopened",
  }));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Row | null>(null);
  const [deleteReason, setDeleteReason] = useState("consumed");

  const load = async () => {
    const res = await fetch("/api/inventory", { cache: "no-store" });
    const data = (await res.json()) as Row[];
    setRows(data);
    setLoading(false);
  };
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const res = await fetch("/api/inventory", { cache: "no-store" });
      const data = (await res.json()) as Row[];
      if (!cancelled) { setRows(data); setLoading(false); }
    })();
    return () => { cancelled = true; };
  }, []);

  const filtered = useMemo(() => {
    let r = [...rows];
    if (q.trim()) { const s = q.toLowerCase(); r = r.filter(x => x.ingredient.name.toLowerCase().includes(s) || x.ingredient.category.toLowerCase().includes(s)); }
    if (locFilter !== "all") r = r.filter(x => x.batch.locationId === locFilter);
    if (catFilter !== "all") r = r.filter(x => x.ingredient.category === catFilter);
    if (stockFilter !== "all") r = r.filter(x => x.batch.stockLevel === stockFilter);
    r.sort((a,b) => {
      if (sort === "name") return a.ingredient.name.localeCompare(b.ingredient.name);
      if (sort === "stock") return ["empty","low","half","full"].indexOf(a.batch.stockLevel) - ["empty","low","half","full"].indexOf(b.batch.stockLevel);
      if (sort === "freshness") return (a.freshness.daysLeft ?? 9999) - (b.freshness.daysLeft ?? 9999);
      return (b.batch.updatedAt || "").localeCompare(a.batch.updatedAt || "");
    });
    return r;
  }, [rows, q, locFilter, catFilter, stockFilter, sort]);

  const openAdd = () => { setEditing(null); setForm(emptyForm(locations)); setError(null); setShowForm(true); };
  const openLeftovers = () => { setEditing(null); setForm({ ...emptyForm(locations), category: "leftovers", state: "cooked" }); setError(null); setShowForm(true); };
  const openEdit = (r: Row) => {
    setEditing(r);
    setForm({
      name: r.ingredient.name, category: r.ingredient.category, locationId: r.batch.locationId,
      quantity: r.batch.quantity, unit: r.batch.unit, stockLevel: r.batch.stockLevel, state: r.batch.state,
      purchaseDate: r.batch.purchaseDate || "", openedDate: r.batch.openedDate || "", preparedDate: r.batch.preparedDate || "",
      bestBeforeDate: r.batch.bestBeforeDate || "", useByDate: r.batch.useByDate || "", notes: r.batch.notes || "",
      price: r.batch.price ?? "", supermarket: r.batch.supermarket || "",
    });
    setError(null); setShowForm(true);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) { setError("Name is required."); return; }
    if (!form.locationId) { setError("Location is required."); return; }
    setSaving(true); setError(null);
    const payload = { ...form, quantity: Number(form.quantity) || 0, price: form.price === "" ? undefined : Number(form.price) };
    const res = await fetch(editing ? `/api/inventory/${editing.batch.id}` : "/api/inventory", {
      method: editing ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
    });
    setSaving(false);
    if (!res.ok) { setError("Save failed."); return; }
    setShowForm(false); setEditing(null);
    if (sp.get("add") === "1") router.replace("/inventory");
    await load();
  };

  const quickStock = async (r: Row, level: string) => {
    await fetch(`/api/inventory/${r.batch.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ stockLevelOnly: true, stockLevel: level }) });
    await load();
  };

  const doDelete = async () => {
    if (!confirmDelete) return;
    await fetch(`/api/inventory/${confirmDelete.batch.id}?reason=${encodeURIComponent(deleteReason)}`, { method: "DELETE" });
    setConfirmDelete(null);
    await load();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-wrap gap-2">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--fg-muted)]" />
            <input className="w-full pl-9" placeholder="Search ingredients..." value={q} onChange={e=>setQ(e.target.value)} />
          </div>
          <select value={locFilter} onChange={e=>setLocFilter(e.target.value)}>
            <option value="all">All locations</option>
            {locations.map(l=><option key={l.id} value={l.id}>{l.name}</option>)}
          </select>
          <select value={catFilter} onChange={e=>setCatFilter(e.target.value)}>
            <option value="all">All categories</option>
            {CATEGORIES.map(c=><option key={c} value={c}>{c}</option>)}
          </select>
          <select value={stockFilter} onChange={e=>setStockFilter(e.target.value)}>
            <option value="all">All stock levels</option>
            {STOCK_LEVELS.map(s=><option key={s} value={s}>{s}</option>)}
          </select>
          <select value={sort} onChange={e=>setSort(e.target.value)}>
            <option value="updated">Sort: recently updated</option>
            <option value="name">Sort: name</option>
            <option value="stock">Sort: stock urgency</option>
            <option value="freshness">Sort: freshness</option>
          </select>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={openLeftovers} className="btn"><UtensilsCrossed size={16}/>Add leftovers</button>
          <Link href="/add" className="btn"><Mic size={16}/>Add what I bought</Link>
          <button onClick={openAdd} className="btn btn-primary"><Plus size={16}/>Add ingredient</button>
        </div>
      </div>

      <div className="text-sm text-[var(--fg-muted)]">{filtered.length} item{filtered.length === 1 ? "" : "s"}{rows.some(r=>r.batch.isSample) && <span className="ml-2">(includes labeled sample data)</span>}</div>

      {loading ? (
        <div className="card p-8 text-center text-[var(--fg-muted)]">Loading...</div>
      ) : filtered.length === 0 ? (
        <div className="card p-10 text-center">
          <p className="font-medium text-lg">No items found</p>
          <p className="text-[var(--fg-muted)] mt-1 mb-4">{rows.length === 0 ? "Your inventory is empty. Add your first ingredient to get started." : "Try adjusting your filters."}</p>
          {rows.length === 0 && <button onClick={openAdd} className="btn btn-primary"><Plus size={16}/>Add ingredient</button>}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {filtered.map(r => (
            <div key={r.batch.id} className="card p-4 flex flex-col gap-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold truncate">{r.ingredient.name}</h3>
                    {r.batch.isSample && <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--bg-muted)] text-[var(--fg-muted)]">Sample</span>}
                  </div>
                  <div className="text-xs text-[var(--fg-muted)] mt-0.5">{r.ingredient.category} · {r.location.name}</div>
                </div>
                <div className="flex gap-1">
                  <button onClick={()=>openEdit(r)} className="p-2 rounded-lg hover:bg-[var(--bg-muted)] text-[var(--fg-muted)]" aria-label="Edit"><Pencil size={15}/></button>
                  <button onClick={()=>{setConfirmDelete(r); setDeleteReason("consumed");}} className="p-2 rounded-lg hover:bg-[var(--bg-muted)] text-[var(--fg-muted)]" aria-label="Remove"><Trash2 size={15}/></button>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span className="font-medium">{r.batch.quantity} {r.batch.unit}</span>
                <span className="text-[var(--fg-muted)]">·</span>
                <span className="text-[var(--fg-muted)]">{r.batch.state}</span>
              </div>
              <div className="flex flex-wrap gap-2">
                <StockBadge level={r.batch.stockLevel} />
                <FreshnessPill f={r.freshness} />
              </div>
              <div className="text-xs text-[var(--fg-muted)] space-y-0.5">
                {r.batch.purchaseDate && <div>Purchased: {r.batch.purchaseDate}{typeof r.daysSincePurchase === "number" ? ` (${r.daysSincePurchase}d ago)` : ""}</div>}
                {r.batch.openedDate && <div>Opened: {r.batch.openedDate}</div>}
                {r.batch.preparedDate && <div>Prepared: {r.batch.preparedDate}</div>}
                {r.batch.useByDate && <div>Use by: {r.batch.useByDate} <span className="text-[var(--danger)]">(manufacturer/safety)</span></div>}
                {r.batch.bestBeforeDate && <div>Best before: {r.batch.bestBeforeDate} <span>(quality)</span></div>}
                {r.batch.estimatedMaxDate && <div>Estimate: {r.batch.estimatedMinDate ? `${r.batch.estimatedMinDate} – ` : ""}{r.batch.estimatedMaxDate} <span className="opacity-80">({r.batch.estimateQualityOrSafety || "quality"})</span></div>}
                {!r.batch.useByDate && !r.batch.bestBeforeDate && !r.batch.estimatedMaxDate && <div>Estimate: Unknown (no verified rule / missing date)</div>}
              </div>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {(["full","half","low","empty"] as const).map(s => (
                  <button key={s} onClick={()=>quickStock(r,s)}
                    className={cn("px-2.5 py-1.5 rounded-lg text-[11px] font-medium border transition-colors",
                      r.batch.stockLevel === s ? "bg-[var(--sage-soft)] border-[var(--sage)] text-[var(--sage-dark)]" : "border-[var(--border)] text-[var(--fg-muted)] hover:bg-[var(--bg-muted)]")}>
                    {s === "half" ? "Half" : s === "low" ? "Low" : s.charAt(0).toUpperCase()+s.slice(1)}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* add/edit modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 bg-black/30 flex items-end md:items-center justify-center p-0 md:p-6" onClick={(e)=>{ if(e.target===e.currentTarget) setShowForm(false); }}>
          <div className="card w-full md:max-w-2xl max-h-[92vh] overflow-y-auto rounded-b-none md:rounded-b-[14px]">
            <div className="flex items-center justify-between p-5 border-b border-[var(--border)] sticky top-0 bg-[var(--bg-card)] rounded-t-[14px]">
              <div>
                <h2 className="font-semibold text-lg">{editing ? "Edit ingredient batch" : "Add ingredient"}</h2>
                <p className="text-sm text-[var(--fg-muted)]">Only name and location are required. Dates help auto-estimate storage life.</p>
              </div>
              <button onClick={()=>setShowForm(false)} className="p-2 rounded-lg hover:bg-[var(--bg-muted)]"><X size={18}/></button>
            </div>
            <form onSubmit={save} className="p-5 space-y-4">
              {error && <div className="p-3 rounded-lg bg-[var(--danger-soft)] text-[var(--danger)] text-sm">{error}</div>}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <label className="block text-sm">
                  <span className="font-medium">Name *</span>
                  <input className="mt-1 w-full" value={form.name} onChange={e=>setForm({...form, name:e.target.value})} placeholder="e.g. Milk" required />
                </label>
                <label className="block text-sm">
                  <span className="font-medium">Category</span>
                  <select className="mt-1 w-full" value={form.category} onChange={e=>setForm({...form, category:e.target.value})}>
                    {CATEGORIES.map(c=><option key={c} value={c}>{c}</option>)}
                  </select>
                </label>
                <label className="block text-sm">
                  <span className="font-medium">Location *</span>
                  <select className="mt-1 w-full" value={form.locationId} onChange={e=>setForm({...form, locationId:e.target.value})}>
                    {locations.map(l=><option key={l.id} value={l.id}>{l.name}</option>)}
                  </select>
                </label>
                <label className="block text-sm">
                  <span className="font-medium">State</span>
                  <select className="mt-1 w-full" value={form.state} onChange={e=>setForm({...form, state:e.target.value})}>
                    {STATES.map(s=><option key={s} value={s}>{s}</option>)}
                  </select>
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <label className="block text-sm">
                    <span className="font-medium">Quantity</span>
                    <input className="mt-1 w-full" type="number" step="any" min="0" value={form.quantity} onChange={e=>setForm({...form, quantity:e.target.value})} />
                  </label>
                  <label className="block text-sm">
                    <span className="font-medium">Unit</span>
                    <select className="mt-1 w-full" value={form.unit} onChange={e=>setForm({...form, unit:e.target.value})}>
                      {UNITS.map(u=><option key={u} value={u}>{u}</option>)}
                    </select>
                  </label>
                </div>
                <label className="block text-sm">
                  <span className="font-medium">Stock level</span>
                  <select className="mt-1 w-full" value={form.stockLevel} onChange={e=>setForm({...form, stockLevel:e.target.value})}>
                    {STOCK_LEVELS.map(s=><option key={s} value={s}>{s === "half" ? "Half full" : s === "low" ? "Running low" : s.charAt(0).toUpperCase()+s.slice(1)}</option>)}
                  </select>
                </label>
              </div>

              <div className="border-t border-[var(--border)] pt-4">
                <p className="font-medium text-sm mb-2">Dates <span className="text-[var(--fg-muted)] font-normal">(used for automatic storage estimate)</span></p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <label className="block text-sm"><span className="text-[var(--fg-muted)]">Purchase date</span><input className="mt-1 w-full" type="date" value={form.purchaseDate} onChange={e=>setForm({...form, purchaseDate:e.target.value})} /></label>
                  <label className="block text-sm"><span className="text-[var(--fg-muted)]">Opened date</span><input className="mt-1 w-full" type="date" value={form.openedDate} onChange={e=>setForm({...form, openedDate:e.target.value})} /></label>
                  <label className="block text-sm"><span className="text-[var(--fg-muted)]">Prepared date</span><input className="mt-1 w-full" type="date" value={form.preparedDate} onChange={e=>setForm({...form, preparedDate:e.target.value})} /></label>
                  <label className="block text-sm"><span className="text-[var(--fg-muted)]">Best before (quality)</span><input className="mt-1 w-full" type="date" value={form.bestBeforeDate} onChange={e=>setForm({...form, bestBeforeDate:e.target.value})} /></label>
                  <label className="block text-sm"><span className="text-[var(--fg-muted)]">Use by (safety)</span><input className="mt-1 w-full" type="date" value={form.useByDate} onChange={e=>setForm({...form, useByDate:e.target.value})} /></label>
                </div>
              </div>

              <div className="border-t border-[var(--border)] pt-4">
                <p className="font-medium text-sm mb-2">Optional details</p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <label className="block text-sm"><span className="text-[var(--fg-muted)]">Price (EUR)</span><input className="mt-1 w-full" type="number" step="0.01" min="0" value={form.price} onChange={e=>setForm({...form, price:e.target.value})} /></label>
                  <label className="block text-sm"><span className="text-[var(--fg-muted)]">Supermarket</span><input className="mt-1 w-full" value={form.supermarket} onChange={e=>setForm({...form, supermarket:e.target.value})} placeholder="e.g. REWE" /></label>
                </div>
                <label className="block text-sm mt-4"><span className="text-[var(--fg-muted)]">Notes</span><textarea className="mt-1 w-full" rows={2} value={form.notes} onChange={e=>setForm({...form, notes:e.target.value})} /></label>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button type="button" onClick={()=>setShowForm(false)} className="btn">Cancel</button>
                <button type="submit" disabled={saving} className="btn btn-primary">{saving ? "Saving..." : (editing ? "Save changes" : "Add to inventory")}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* delete confirm */}
      {confirmDelete && (
        <div className="fixed inset-0 z-50 bg-black/30 flex items-center justify-center p-4" onClick={(e)=>{ if(e.target===e.currentTarget) setConfirmDelete(null); }}>
          <div className="card w-full max-w-md p-5">
            <h3 className="font-semibold text-lg">Remove batch</h3>
            <p className="text-sm text-[var(--fg-muted)] mt-1">Remove <span className="font-medium text-[var(--fg)]">{confirmDelete.ingredient.name}</span> ({confirmDelete.batch.quantity} {confirmDelete.batch.unit}) from inventory?</p>
            <label className="block text-sm mt-4">
              <span className="font-medium">Reason</span>
              <select className="mt-1 w-full" value={deleteReason} onChange={e=>setDeleteReason(e.target.value)}>
                <option value="consumed">Consumed</option>
                <option value="discarded">Discarded</option>
                <option value="expired">Expired</option>
                <option value="correction">Correction</option>
              </select>
            </label>
            <div className="flex justify-end gap-2 mt-5">
              <button onClick={()=>setConfirmDelete(null)} className="btn">Cancel</button>
              <button onClick={doDelete} className="btn" style={{background:"var(--danger)", color:"#fff", borderColor:"var(--danger)"}}>Remove</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
