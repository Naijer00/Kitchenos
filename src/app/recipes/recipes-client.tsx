"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Plus, Search, X, Heart, Clock, ChefHat, ShoppingCart, Trash2, Pencil, Sparkles, CheckCircle2, AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";

type Ing = { id?: string; name: string; quantity: number | null; unit: string; optional: boolean; note?: string | null; sortOrder?: number };
type Recipe = {
  id: string; title: string; description: string | null; servings: number; prepMinutes: number | null; cookMinutes: number | null;
  tags: string[]; instructions: string; notes: string | null; isFavorite: boolean; isSample: boolean; ingredients: Ing[];
  matchScore: number; haveCount: number; missingCount: number; missing: string[]; usesExpiring: boolean;
};
type Form = { title: string; description: string; servings: string; prepMinutes: string; cookMinutes: string; tags: string; instructions: string; notes: string; isFavorite: boolean; ingredients: Ing[] };
const emptyIng = (): Ing => ({ name: "", quantity: null, unit: "", optional: false, note: "" });
const emptyForm = (): Form => ({ title: "", description: "", servings: "2", prepMinutes: "", cookMinutes: "", tags: "", instructions: "", notes: "", isFavorite: false, ingredients: [emptyIng(), emptyIng(), emptyIng()] });

export function RecipesClient() {
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<"all" | "can_cook" | "favorites">("all");
  const [show, setShow] = useState(false);
  const [editing, setEditing] = useState<Recipe | null>(null);
  const [form, setForm] = useState<Form>(emptyForm());
  const [openId, setOpenId] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch("/api/recipes", { cache: "no-store" });
    const d = (await res.json()) as { recipes: Recipe[] };
    setRecipes(d.recipes || []);
    setLoading(false);
  }, []);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const res = await fetch("/api/recipes", { cache: "no-store" });
      const d = (await res.json()) as { recipes: Recipe[] };
      if (!cancelled) { setRecipes(d.recipes || []); setLoading(false); }
    })();
    return () => { cancelled = true; };
  }, []);

  const filtered = recipes.filter((r) => {
    const hay = `${r.title} ${r.description || ""} ${r.tags.join(" ")} ${r.ingredients.map((i) => i.name).join(" ")}`.toLowerCase();
    if (q && !hay.includes(q.toLowerCase())) return false;
    if (filter === "can_cook" && r.missingCount > 0) return false;
    if (filter === "favorites" && !r.isFavorite) return false;
    return true;
  });

  const openNew = () => { setEditing(null); setForm(emptyForm()); setShow(true); };
  const openEdit = (r: Recipe) => {
    setEditing(r);
    setForm({ title: r.title, description: r.description || "", servings: String(r.servings), prepMinutes: r.prepMinutes?.toString() || "", cookMinutes: r.cookMinutes?.toString() || "", tags: r.tags.join(", "), instructions: r.instructions || "", notes: r.notes || "", isFavorite: r.isFavorite, ingredients: r.ingredients.length ? r.ingredients.map((i) => ({ ...i })) : [emptyIng()] });
    setShow(true);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setMsg(null);
    const payload = {
      title: form.title, description: form.description || null, servings: Number(form.servings) || 2,
      prepMinutes: form.prepMinutes === "" ? null : Number(form.prepMinutes), cookMinutes: form.cookMinutes === "" ? null : Number(form.cookMinutes),
      tags: form.tags.split(",").map((t) => t.trim()).filter(Boolean), instructions: form.instructions, notes: form.notes || null, isFavorite: form.isFavorite,
      ingredients: form.ingredients.filter((i) => i.name.trim()).map((i) => ({ name: i.name, quantity: i.quantity == null || String(i.quantity) === "" ? null : Number(i.quantity), unit: i.unit, optional: !!i.optional, note: i.note || null })),
    };
    const res = await fetch(editing ? `/api/recipes/${editing.id}` : "/api/recipes", { method: editing ? "PUT" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    setBusy(false);
    if (!res.ok) { const d = await res.json().catch(() => ({})); setMsg((d as { error?: string }).error || "Could not save recipe."); return; }
    setShow(false); await load();
  };

  const remove = async (id: string) => {
    if (!window.confirm("Delete this recipe?")) return;
    await fetch(`/api/recipes/${id}`, { method: "DELETE" }); await load();
  };
  const fav = async (id: string) => { await fetch(`/api/recipes/${id}/favorite`, { method: "POST" }); await load(); };
  const toGrocery = async (id: string) => {
    const res = await fetch(`/api/recipes/${id}/to-grocery`, { method: "POST" });
    const d = (await res.json()) as { added?: number; error?: string };
    setMsg(d.error ? d.error : d.added ? `Added ${d.added} missing ingredient${d.added === 1 ? "" : "s"} to grocery list.` : "Nothing to add — you already have everything (or it’s on the list).");
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-1 gap-2 max-w-2xl flex-wrap">
          <div className="relative flex-1 min-w-[180px]">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--fg-muted)]" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search recipes or ingredients..." className="w-full pl-9" />
          </div>
          <select value={filter} onChange={(e) => setFilter(e.target.value as typeof filter)}>
            <option value="all">All recipes</option>
            <option value="can_cook">Can cook now</option>
            <option value="favorites">Favorites</option>
          </select>
        </div>
        <button onClick={openNew} className="btn btn-primary"><Plus size={16}/>New recipe</button>
      </div>

      {msg && <div className="p-3 rounded-lg bg-[var(--sage-soft)] text-[var(--sage-dark)] text-sm flex items-center justify-between gap-3"><span>{msg}</span><button onClick={() => setMsg(null)} className="p-1"><X size={14}/></button></div>}

      {loading ? <div className="card p-8 text-center text-[var(--fg-muted)]">Loading recipes…</div> : filtered.length === 0 ? (
        <div className="card p-10 text-center">
          <ChefHat size={30} className="mx-auto mb-2 opacity-40" />
          <p className="font-medium text-lg">{recipes.length === 0 ? "No recipes yet" : "No matching recipes"}</p>
          <p className="text-[var(--fg-muted)] mt-1">{recipes.length === 0 ? "Add a recipe and KitchenOS will show what you can cook from your inventory." : "Try a different search or filter."}</p>
          {recipes.length === 0 && <button onClick={openNew} className="btn btn-primary mt-4"><Plus size={16}/>Add your first recipe</button>}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {filtered.map((r) => {
            const open = openId === r.id;
            const pct = Math.round(r.matchScore * 100);
            return (
              <article key={r.id} className="card p-4 flex flex-col gap-3">
                <div className="flex items-start justify-between gap-3">
                  <button onClick={() => setOpenId(open ? null : r.id)} className="text-left min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-semibold truncate">{r.title}</h3>
                      {r.isSample && <span className="text-[10px] uppercase tracking-wide px-1.5 py-0.5 rounded bg-[var(--bg-muted)] text-[var(--fg-muted)]">Sample</span>}
                      {r.usesExpiring && <span className="text-[10px] uppercase tracking-wide px-1.5 py-0.5 rounded bg-[var(--warn-soft)] text-[var(--warn-text)]">Uses expiring</span>}
                    </div>
                    {r.description && <p className="text-sm text-[var(--fg-muted)] mt-0.5 line-clamp-2">{r.description}</p>}
                  </button>
                  <button onClick={() => fav(r.id)} className={cn("p-2 rounded-lg hover:bg-[var(--bg-muted)]", r.isFavorite ? "text-[var(--danger)]" : "text-[var(--fg-muted)]")} aria-label="Favorite"><Heart size={17} fill={r.isFavorite ? "currentColor" : "none"} /></button>
                </div>
                <div className="flex flex-wrap gap-2 text-xs text-[var(--fg-muted)]">
                  <span className="inline-flex items-center gap-1"><ChefHat size={13}/>{r.servings} servings</span>
                  {(r.prepMinutes || r.cookMinutes) && <span className="inline-flex items-center gap-1"><Clock size={13}/>{(r.prepMinutes || 0) + (r.cookMinutes || 0)} min</span>}
                  {r.tags.slice(0,3).map((t) => <span key={t} className="px-1.5 py-0.5 rounded bg-[var(--bg-muted)]">{t}</span>)}
                </div>
                <div>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className={cn("font-medium", r.missingCount === 0 ? "text-[var(--sage-dark)]" : "text-[var(--fg-muted)]")}>{r.missingCount === 0 ? "Can cook now" : `${r.haveCount}/${r.haveCount + r.missingCount} ingredients in stock`}</span>
                    <span className="text-[var(--fg-muted)]">{pct}%</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[var(--bg-muted)]"><div className={cn("h-1.5 rounded-full", r.missingCount === 0 ? "bg-[var(--sage)]" : "bg-[var(--warn)]")} style={{ width: `${Math.max(4, pct)}%` }} /></div>
                  {r.missing.length > 0 && <p className="text-xs text-[var(--fg-muted)] mt-1.5">Missing: {r.missing.slice(0,4).join(", ")}{r.missing.length > 4 ? ` +${r.missing.length - 4}` : ""}</p>}
                </div>
                {open && (
                  <div className="border-t border-[var(--border)] pt-3 space-y-3">
                    <div>
                      <div className="text-xs font-semibold uppercase tracking-wide text-[var(--fg-muted)] mb-2">Ingredients</div>
                      <ul className="space-y-1">
                        {r.ingredients.map((i, idx) => {
                          const have = !r.missing.includes(i.name);
                          return <li key={i.id || idx} className="flex items-center gap-2 text-sm"><span className={have ? "text-[var(--sage-dark)]" : "text-[var(--warn-text)]"}>{have ? <CheckCircle2 size={14}/> : <AlertCircle size={14}/>}</span><span className={i.optional ? "text-[var(--fg-muted)]" : ""}>{i.quantity != null ? `${i.quantity} ` : ""}{i.unit ? `${i.unit} ` : ""}{i.name}{i.optional ? " (optional)" : ""}</span></li>;
                        })}
                      </ul>
                    </div>
                    {r.instructions && <div><div className="text-xs font-semibold uppercase tracking-wide text-[var(--fg-muted)] mb-2">Instructions</div><ol className="list-decimal pl-5 space-y-1 text-sm text-[var(--fg-muted)]">{r.instructions.split(/\n+/).filter(Boolean).map((step, i) => <li key={i}>{step}</li>)}</ol></div>}
                  </div>
                )}
                <div className="flex flex-wrap gap-2 pt-1">
                  <button onClick={() => toGrocery(r.id)} className="btn btn-sm"><ShoppingCart size={14}/>Add missing</button>
                  <Link href={`/planner?recipeId=${r.id}`} className="btn btn-sm"><Sparkles size={14}/>Plan</Link>
                  <button onClick={() => openEdit(r)} className="btn btn-sm"><Pencil size={14}/>Edit</button>
                  <button onClick={() => remove(r.id)} className="btn btn-sm btn-danger ml-auto"><Trash2 size={14}/></button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {show && (
        <div className="fixed inset-0 z-50 bg-black/30 flex items-end md:items-center justify-center p-0 md:p-6" onClick={(e) => { if (e.target === e.currentTarget) setShow(false); }}>
          <div className="card w-full md:max-w-3xl max-h-[92vh] overflow-y-auto rounded-b-none md:rounded-b-[14px]">
            <div className="flex items-center justify-between p-5 border-b border-[var(--border)]">
              <div><h2 className="font-semibold text-lg">{editing ? "Edit recipe" : "New recipe"}</h2><p className="text-sm text-[var(--fg-muted)]">Ingredients power “can cook now” and grocery suggestions.</p></div>
              <button onClick={() => setShow(false)} className="p-2 rounded-lg hover:bg-[var(--bg-muted)]"><X size={18}/></button>
            </div>
            <form onSubmit={save} className="p-5 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <label className="block text-sm md:col-span-2"><span className="font-medium">Title *</span><input className="mt-1 w-full" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required /></label>
                <label className="block text-sm md:col-span-2"><span className="font-medium">Description</span><input className="mt-1 w-full" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></label>
                <label className="block text-sm"><span className="font-medium">Servings</span><input className="mt-1 w-full" type="number" min="1" value={form.servings} onChange={(e) => setForm({ ...form, servings: e.target.value })} /></label>
                <label className="block text-sm"><span className="font-medium">Tags (comma separated)</span><input className="mt-1 w-full" value={form.tags} onChange={(e) => setForm({ ...form, tags: e.target.value })} placeholder="quick, vegan, dinner" /></label>
                <label className="block text-sm"><span className="font-medium">Prep minutes</span><input className="mt-1 w-full" type="number" min="0" value={form.prepMinutes} onChange={(e) => setForm({ ...form, prepMinutes: e.target.value })} /></label>
                <label className="block text-sm"><span className="font-medium">Cook minutes</span><input className="mt-1 w-full" type="number" min="0" value={form.cookMinutes} onChange={(e) => setForm({ ...form, cookMinutes: e.target.value })} /></label>
              </div>
              <div>
                <div className="flex items-center justify-between mb-2"><span className="font-medium text-sm">Ingredients</span><button type="button" onClick={() => setForm({ ...form, ingredients: [...form.ingredients, emptyIng()] })} className="btn btn-sm"><Plus size={14}/>Add</button></div>
                <div className="space-y-2">
                  {form.ingredients.map((ing, idx) => (
                    <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                      <input className="col-span-5" placeholder="Name" value={ing.name} onChange={(e) => { const next=[...form.ingredients]; next[idx]={...ing,name:e.target.value}; setForm({ ...form, ingredients: next }); }} />
                      <input className="col-span-2" placeholder="Qty" type="number" step="any" value={ing.quantity ?? ""} onChange={(e) => { const next=[...form.ingredients]; next[idx]={...ing,quantity: e.target.value===""?null:Number(e.target.value)}; setForm({ ...form, ingredients: next }); }} />
                      <input className="col-span-2" placeholder="Unit" value={ing.unit} onChange={(e) => { const next=[...form.ingredients]; next[idx]={...ing,unit:e.target.value}; setForm({ ...form, ingredients: next }); }} />
                      <label className="col-span-2 text-xs flex items-center gap-1 text-[var(--fg-muted)]"><input type="checkbox" checked={!!ing.optional} onChange={(e)=>{ const next=[...form.ingredients]; next[idx]={...ing,optional:e.target.checked}; setForm({ ...form, ingredients: next }); }} /> optional</label>
                      <button type="button" onClick={() => setForm({ ...form, ingredients: form.ingredients.filter((_, i) => i !== idx) })} className="col-span-1 p-2 rounded-lg hover:bg-[var(--bg-muted)] text-[var(--fg-muted)]"><X size={15}/></button>
                    </div>
                  ))}
                </div>
              </div>
              <label className="block text-sm"><span className="font-medium">Instructions (one step per line)</span><textarea className="mt-1 w-full min-h-[120px]" value={form.instructions} onChange={(e) => setForm({ ...form, instructions: e.target.value })} /></label>
              <label className="block text-sm"><span className="font-medium">Notes</span><textarea className="mt-1 w-full" rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></label>
              <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border)]">
                <button type="button" onClick={() => setShow(false)} className="btn">Cancel</button>
                <button type="submit" disabled={busy} className="btn btn-primary">{busy ? "Saving..." : "Save recipe"}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
