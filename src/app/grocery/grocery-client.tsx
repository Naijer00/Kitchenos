"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Plus, Trash2, ShoppingCart, Check, Store, Sparkles, X, ListPlus } from "lucide-react";
import { CATEGORIES, UNITS, PRIORITIES, STORE_SECTIONS } from "@/lib/types";
import { cn } from "@/lib/utils";

type Location = { id: string; name: string };
type Supermarket = { id: string; name: string };
type GroceryList = { id: string; name: string; supermarketId: string | null; status: string };
type GroceryItem = {
  id: string; name: string; category: string; quantity: number; unit: string; priority: string;
  storeSection: string; estimatedPrice: number | null; actualPrice: number | null; checked: boolean;
  source: string; ingredientId: string | null; notes: string | null;
};
type Suggestion = { name: string; category: string; quantity: number; unit: string; stockLevel: string; reason: string; storeSection: string; ingredientId: string; defaultLocationId: string | null };
type Data = {
  list: GroceryList; lists: GroceryList[]; supermarkets: Supermarket[]; items: GroceryItem[];
  suggestions: Suggestion[]; total: number; unchecked: number; checked: number; estimatedTotal: number;
};

type AddForm = { name: string; category: string; quantity: string; unit: string; priority: string; storeSection: string; estimatedPrice: string };
const emptyAdd: AddForm = { name: "", category: "other", quantity: "1", unit: "pcs", priority: "normal", storeSection: "Other", estimatedPrice: "" };

export function GroceryClient({ locations }: { locations: Location[] }) {
  const [data, setData] = useState<Data | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [add, setAdd] = useState<AddForm>(emptyAdd);
  const [showAdd, setShowAdd] = useState(false);
  const [shoppingMode, setShoppingMode] = useState(false);
  const [checking, setChecking] = useState<GroceryItem | null>(null);
  const [invForm, setInvForm] = useState({ locationId: locations[0]?.id || "", quantity: "", price: "", purchaseDate: "", supermarket: "" });
  const [showNewList, setShowNewList] = useState(false);
  const [newList, setNewList] = useState({ name: "", supermarketId: "" });
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (listId?: string) => {
    setLoading(true);
    const qs = listId ? `?listId=${encodeURIComponent(listId)}` : "";
    const res = await fetch(`/api/grocery${qs}`, { cache: "no-store" });
    const d = (await res.json()) as Data;
    setData(d);
    setLoading(false);
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const res = await fetch("/api/grocery", { cache: "no-store" });
      const d = (await res.json()) as Data;
      if (!cancelled) { setData(d); setLoading(false); }
    })();
    return () => { cancelled = true; };
  }, []);

  const items = useMemo(() => data?.items ?? [], [data]);
  const sections = useMemo(() => {
    const order = [...STORE_SECTIONS];
    const present = [...new Set(items.map((i) => i.storeSection))];
    return present.sort((a, b) => {
      const ia = order.indexOf(a as typeof STORE_SECTIONS[number]);
      const ib = order.indexOf(b as typeof STORE_SECTIONS[number]);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });
  }, [items]);

  const submitAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data) return;
    if (!add.name.trim()) { setError("Name is required."); return; }
    setBusy(true); setError(null);
    const res = await fetch("/api/grocery/items", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        listId: data.list.id, name: add.name, category: add.category,
        quantity: Number(add.quantity) || 1, unit: add.unit, priority: add.priority,
        storeSection: add.storeSection, estimatedPrice: add.estimatedPrice === "" ? null : Number(add.estimatedPrice),
      }),
    });
    setBusy(false);
    if (!res.ok) { setError("Could not add item."); return; }
    setAdd(emptyAdd); setShowAdd(false); await load(data.list.id);
  };

  const addSuggestion = async (s: Suggestion) => {
    if (!data) return;
    setBusy(true);
    await fetch("/api/grocery/items", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        listId: data.list.id, name: s.name, category: s.category, quantity: s.quantity, unit: s.unit,
        storeSection: s.storeSection, source: "low_stock", ingredientId: s.ingredientId, priority: "high",
      }),
    });
    setBusy(false); await load(data.list.id);
  };

  const addAllSuggestions = async () => {
    if (!data) return;
    setBusy(true);
    for (const s of data.suggestions) {
      await fetch("/api/grocery/items", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          listId: data.list.id, name: s.name, category: s.category, quantity: s.quantity, unit: s.unit,
          storeSection: s.storeSection, source: "low_stock", ingredientId: s.ingredientId, priority: "high",
        }),
      });
    }
    setBusy(false); await load(data.list.id);
  };

  const toggleItem = async (item: GroceryItem) => {
    if (!item.checked) {
      setChecking(item);
      setInvForm({
        locationId: locations[0]?.id || "",
        quantity: String(item.quantity),
        price: item.actualPrice != null ? String(item.actualPrice) : item.estimatedPrice != null ? String(item.estimatedPrice) : "",
        purchaseDate: new Date().toISOString().slice(0, 10),
        supermarket: data?.list.supermarketId ? (data.supermarkets.find((s) => s.id === data.list.supermarketId)?.name || "") : "",
      });
      return;
    }
    if (!data) return;
    await fetch(`/api/grocery/items/${item.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ checked: false }) });
    await load(data.list.id);
  };

  const justCheck = async () => {
    if (!checking || !data) return;
    setBusy(true);
    await fetch(`/api/grocery/items/${checking.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ checked: true }) });
    setBusy(false); setChecking(null); await load(data.list.id);
  };

  const addToInventory = async () => {
    if (!checking || !data) return;
    if (!invForm.locationId) { setError("Choose a storage location."); return; }
    setBusy(true); setError(null);
    const res = await fetch(`/api/grocery/items/${checking.id}/inventory`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        locationId: invForm.locationId,
        quantity: Number(invForm.quantity) || checking.quantity,
        price: invForm.price === "" ? null : Number(invForm.price),
        purchaseDate: invForm.purchaseDate || undefined,
        supermarket: invForm.supermarket || undefined,
      }),
    });
    setBusy(false);
    if (!res.ok) { setError("Could not add to inventory."); return; }
    setChecking(null); await load(data.list.id);
  };

  const removeItem = async (item: GroceryItem) => {
    if (!data) return;
    await fetch(`/api/grocery/items/${item.id}`, { method: "DELETE" });
    await load(data.list.id);
  };

  const addStore = async () => {
    const name = window.prompt("New store name");
    if (!name?.trim()) return;
    await fetch("/api/grocery/stores", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name }) });
    if (data) await load(data.list.id);
  };

  const createList = async () => {
    if (!newList.name.trim()) return;
    setBusy(true);
    const res = await fetch("/api/grocery/lists", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: newList.name, supermarketId: newList.supermarketId || null }) });
    const out = (await res.json()) as { id?: string };
    setBusy(false);
    setShowNewList(false); setNewList({ name: "", supermarketId: "" });
    if (out.id) await load(out.id);
  };

  if (loading && !data) return <div className="card p-8 text-center text-[var(--fg-muted)]">Loading grocery list…</div>;
  if (!data) return <div className="card p-8 text-center text-[var(--fg-muted)]">Could not load grocery list.</div>;

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <select value={data.list.id} onChange={(e) => load(e.target.value)} className="min-w-[180px]">
            {data.lists.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select>
          <button onClick={() => setShowNewList(true)} className="btn btn-sm"><ListPlus size={14}/>New list</button>
          <button onClick={addStore} className="btn btn-sm"><Store size={14}/>Add store</button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="text-sm text-[var(--fg-muted)]">
            <span className="font-semibold text-[var(--fg)]">{data.unchecked}</span> to buy · est. <span className="font-semibold text-[var(--fg)]">€{data.estimatedTotal.toFixed(2)}</span>
          </div>
          <button onClick={() => setShoppingMode(!shoppingMode)} className={cn("btn btn-sm", shoppingMode && "btn-primary")}>
            <ShoppingCart size={14}/>{shoppingMode ? "Exit shopping mode" : "Shopping mode"}
          </button>
          <button onClick={() => setShowAdd(true)} className="btn btn-primary"><Plus size={16}/>Add item</button>
        </div>
      </div>

      {error && <div className="p-3 rounded-lg bg-[var(--danger-soft)] text-[var(--danger-text)] text-sm">{error}</div>}

      {!shoppingMode && data.suggestions.length > 0 && (
        <section className="card p-4">
          <div className="flex items-center justify-between gap-3 mb-3">
            <div>
              <h2 className="font-semibold flex items-center gap-2"><Sparkles size={16}/>Restock suggestions</h2>
              <p className="text-sm text-[var(--fg-muted)]">Low or empty inventory, not already on this list.</p>
            </div>
            <button onClick={addAllSuggestions} disabled={busy} className="btn btn-sm">Add all</button>
          </div>
          <div className="flex flex-wrap gap-2">
            {data.suggestions.map((s) => (
              <div key={s.ingredientId} className="flex items-center gap-2 rounded-xl border border-[var(--border)] px-3 py-2">
                <div className="text-sm">
                  <div className="font-medium">{s.name}</div>
                  <div className="text-xs text-[var(--fg-muted)]">{s.reason} · {s.quantity} {s.unit}</div>
                </div>
                <button onClick={() => addSuggestion(s)} disabled={busy} className="btn btn-sm"><Plus size={13}/>Add</button>
              </div>
            ))}
          </div>
        </section>
      )}

      {showAdd && !shoppingMode && (
        <form onSubmit={submitAdd} className="card p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">Add grocery item</h2>
            <button type="button" onClick={() => setShowAdd(false)} className="p-1.5 rounded-lg hover:bg-[var(--bg-muted)]"><X size={16}/></button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <label className="block text-sm md:col-span-2"><span className="font-medium">Name *</span><input className="mt-1 w-full" value={add.name} onChange={(e) => setAdd({ ...add, name: e.target.value })} placeholder="e.g. Oat milk" required /></label>
            <label className="block text-sm"><span className="font-medium">Category</span><select className="mt-1 w-full" value={add.category} onChange={(e) => { const category = e.target.value; const section = category === "fruit" || category === "vegetables" ? "Produce" : category.includes("dairy") || category === "eggs" ? "Dairy & chilled" : category === "frozen food" ? "Frozen" : add.storeSection; setAdd({ ...add, category, storeSection: section }); }}>{CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}</select></label>
            <label className="block text-sm"><span className="font-medium">Priority</span><select className="mt-1 w-full" value={add.priority} onChange={(e) => setAdd({ ...add, priority: e.target.value })}>{PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}</select></label>
            <label className="block text-sm"><span className="font-medium">Quantity</span><input className="mt-1 w-full" type="number" step="any" min="0" value={add.quantity} onChange={(e) => setAdd({ ...add, quantity: e.target.value })} /></label>
            <label className="block text-sm"><span className="font-medium">Unit</span><select className="mt-1 w-full" value={add.unit} onChange={(e) => setAdd({ ...add, unit: e.target.value })}>{UNITS.map((u) => <option key={u} value={u}>{u}</option>)}</select></label>
            <label className="block text-sm"><span className="font-medium">Store section</span><select className="mt-1 w-full" value={add.storeSection} onChange={(e) => setAdd({ ...add, storeSection: e.target.value })}>{STORE_SECTIONS.map((s) => <option key={s} value={s}>{s}</option>)}</select></label>
            <label className="block text-sm"><span className="font-medium">Est. price (EUR)</span><input className="mt-1 w-full" type="number" step="0.01" min="0" value={add.estimatedPrice} onChange={(e) => setAdd({ ...add, estimatedPrice: e.target.value })} /></label>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowAdd(false)} className="btn">Cancel</button>
            <button type="submit" disabled={busy} className="btn btn-primary">{busy ? "Adding..." : "Add item"}</button>
          </div>
        </form>
      )}

      <div className="space-y-4">
        {sections.length === 0 ? (
          <div className="card p-10 text-center">
            <ShoppingCart size={28} className="mx-auto mb-2 opacity-40" />
            <p className="font-medium text-lg">Your list is empty</p>
            <p className="text-[var(--fg-muted)] mt-1">Add items manually or pull in restock suggestions.</p>
          </div>
        ) : sections.map((section) => {
          const sectionItems = items.filter((i) => i.storeSection === section);
          const remaining = sectionItems.filter((i) => !i.checked).length;
          return (
            <section key={section} className="card overflow-hidden">
              <div className="px-4 py-3 border-b border-[var(--border)] bg-[var(--bg-muted)]/40 flex items-center justify-between">
                <h2 className="font-semibold text-sm">{section}</h2>
                <span className="text-xs text-[var(--fg-muted)]">{remaining} to buy</span>
              </div>
              <ul className="divide-y divide-[var(--border)]">
                {sectionItems.map((item) => (
                  <li key={item.id} className={cn("flex items-center gap-3 px-4", shoppingMode ? "py-4" : "py-3", item.checked && "opacity-55")}>
                    <button onClick={() => toggleItem(item)} className={cn("shrink-0 rounded-lg border flex items-center justify-center", shoppingMode ? "w-9 h-9" : "w-7 h-7", item.checked ? "bg-[var(--sage)] border-[var(--sage)] text-white" : "border-[var(--border)] hover:bg-[var(--bg-muted)]")} aria-label={item.checked ? "Uncheck" : "Check off"}>
                      {item.checked && <Check size={shoppingMode ? 20 : 16} />}
                    </button>
                    <div className="flex-1 min-w-0">
                      <div className={cn("font-medium truncate", item.checked && "line-through")}>{item.name}</div>
                      <div className="text-xs text-[var(--fg-muted)]">{item.quantity} {item.unit}{item.estimatedPrice != null ? ` · €${item.estimatedPrice.toFixed(2)}` : ""}{item.actualPrice != null ? ` · paid €${item.actualPrice.toFixed(2)}` : ""}{item.source === "low_stock" ? " · restock" : ""}</div>
                    </div>
                    {item.priority === "high" && !item.checked && <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--warn-soft)] text-[var(--warn-text)] font-semibold">High</span>}
                    <button onClick={() => removeItem(item)} className="p-2 rounded-lg hover:bg-[var(--bg-muted)] text-[var(--fg-muted)]" aria-label="Remove"><Trash2 size={15}/></button>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>

      {data.checked > 0 && !shoppingMode && (
        <div className="text-xs text-[var(--fg-muted)] px-1">{data.checked} checked off item{data.checked === 1 ? "" : "s"} kept for this list.</div>
      )}

      {checking && (
        <div className="fixed inset-0 z-50 bg-black/30 flex items-end md:items-center justify-center p-0 md:p-6" onClick={(e) => { if (e.target === e.currentTarget) setChecking(null); }}>
          <div className="card w-full md:max-w-lg max-h-[92vh] overflow-y-auto rounded-b-none md:rounded-b-[14px]">
            <div className="flex items-center justify-between p-5 border-b border-[var(--border)]">
              <div>
                <h3 className="font-semibold text-lg">Add to inventory?</h3>
                <p className="text-sm text-[var(--fg-muted)]">{checking.name} · {checking.quantity} {checking.unit}</p>
              </div>
              <button onClick={() => setChecking(null)} className="p-2 rounded-lg hover:bg-[var(--bg-muted)]"><X size={18}/></button>
            </div>
            <div className="p-5 space-y-3">
              <label className="block text-sm"><span className="font-medium">Storage location</span><select className="mt-1 w-full" value={invForm.locationId} onChange={(e) => setInvForm({ ...invForm, locationId: e.target.value })}>{locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select></label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-sm"><span className="font-medium">Quantity</span><input className="mt-1 w-full" type="number" step="any" min="0" value={invForm.quantity} onChange={(e) => setInvForm({ ...invForm, quantity: e.target.value })} /></label>
                <label className="block text-sm"><span className="font-medium">Price paid (EUR)</span><input className="mt-1 w-full" type="number" step="0.01" min="0" value={invForm.price} onChange={(e) => setInvForm({ ...invForm, price: e.target.value })} /></label>
                <label className="block text-sm"><span className="font-medium">Purchase date</span><input className="mt-1 w-full" type="date" value={invForm.purchaseDate} onChange={(e) => setInvForm({ ...invForm, purchaseDate: e.target.value })} /></label>
                <label className="block text-sm"><span className="font-medium">Supermarket</span><input className="mt-1 w-full" value={invForm.supermarket} onChange={(e) => setInvForm({ ...invForm, supermarket: e.target.value })} placeholder="e.g. REWE" /></label>
              </div>
              <p className="text-xs text-[var(--fg-muted)]">This creates a new inventory batch and records the purchase. Nothing is duplicated silently.</p>
              <div className="flex flex-col sm:flex-row justify-end gap-2 pt-1">
                <button onClick={justCheck} disabled={busy} className="btn">Just check off</button>
                <button onClick={addToInventory} disabled={busy} className="btn btn-primary">{busy ? "Adding..." : "Add to inventory"}</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showNewList && (
        <div className="fixed inset-0 z-50 bg-black/30 flex items-center justify-center p-4" onClick={(e) => { if (e.target === e.currentTarget) setShowNewList(false); }}>
          <div className="card w-full max-w-md p-5">
            <h3 className="font-semibold text-lg">New grocery list</h3>
            <label className="block text-sm mt-3"><span className="font-medium">List name</span><input className="mt-1 w-full" value={newList.name} onChange={(e) => setNewList({ ...newList, name: e.target.value })} placeholder="e.g. REWE trip" /></label>
            <label className="block text-sm mt-3"><span className="font-medium">Store (optional)</span><select className="mt-1 w-full" value={newList.supermarketId} onChange={(e) => setNewList({ ...newList, supermarketId: e.target.value })}><option value="">No specific store</option>{data.supermarkets.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
            <div className="flex justify-end gap-2 mt-5">
              <button onClick={() => setShowNewList(false)} className="btn">Cancel</button>
              <button onClick={createList} disabled={busy} className="btn btn-primary">Create list</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
