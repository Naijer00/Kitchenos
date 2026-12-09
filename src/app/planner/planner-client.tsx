"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Plus, X, ShoppingCart, Trash2 } from "lucide-react";

type Recipe = { id: string; title: string };
type PlanItem = { id: string; date: string; slot: string; recipeId: string | null; customTitle: string | null; notes: string | null; recipe: Recipe | null };
type Data = { from: string; to: string; items: PlanItem[]; recipes: Recipe[] };
const SLOTS = ["breakfast", "lunch", "dinner", "snack"] as const;

function startOfWeek(d: Date) {
  const x = new Date(d); const day = x.getDay(); const diff = (day === 0 ? -6 : 1) - day; x.setDate(x.getDate() + diff); x.setHours(0,0,0,0); return x;
}
function iso(d: Date) { return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`; }
function addDays(s: string, n: number) { const d = new Date(s + "T00:00:00"); d.setDate(d.getDate() + n); return iso(d); }
function pretty(s: string) { return new Date(s + "T00:00:00").toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" }); }

export function PlannerClient() {
  const sp = useSearchParams();
  const preRecipe = sp.get("recipeId") || "";
  const [weekStart, setWeekStart] = useState(() => iso(startOfWeek(new Date())));
  const [data, setData] = useState<Data | null>(null);
  const [loading, setLoading] = useState(true);
  const [show, setShow] = useState<{date:string;slot:string} | null>(() => preRecipe ? { date: iso(new Date()), slot: "dinner" } : null);
  const [form, setForm] = useState({ recipeId: preRecipe, customTitle: "", notes: "" });
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (ws: string) => {
    setLoading(true);
    const res = await fetch(`/api/meal-plan?weekStart=${ws}`, { cache: "no-store" });
    setData((await res.json()) as Data);
    setLoading(false);
  }, []);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      const res = await fetch(`/api/meal-plan?weekStart=${weekStart}`, { cache: "no-store" });
      const d = (await res.json()) as Data;
      if (!cancelled) { setData(d); setLoading(false); }
    })();
    return () => { cancelled = true; };
  }, [weekStart]);

  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)), [weekStart]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!show) return;
    if (!form.recipeId && !form.customTitle.trim()) { setMsg("Pick a recipe or enter a title."); return; }
    setBusy(true);
    const res = await fetch("/api/meal-plan", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ date: show.date, slot: show.slot, recipeId: form.recipeId || null, customTitle: form.customTitle || null, notes: form.notes || null }) });
    setBusy(false);
    if (!res.ok) { const d = await res.json().catch(()=>({})); setMsg((d as {error?:string}).error || "Could not add meal."); return; }
    setShow(null); setForm({ recipeId: "", customTitle: "", notes: "" }); await load(weekStart);
  };
  const remove = async (id: string) => { await fetch(`/api/meal-plan/${id}`, { method: "DELETE" }); await load(weekStart); };
  const pushMissing = async () => {
    if (!data) return;
    setBusy(true);
    const res = await fetch("/api/meal-plan/to-grocery", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ from: data.from, to: data.to }) });
    const d = (await res.json()) as { added?: number; error?: string };
    setBusy(false);
    setMsg(d.error ? d.error : d.added ? `Added ${d.added} missing ingredient${d.added === 1 ? "" : "s"} to grocery list.` : "No missing ingredients to add.");
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-2">
          <button onClick={() => setWeekStart(addDays(weekStart, -7))} className="btn btn-sm"><ChevronLeft size={16}/></button>
          <div className="px-3 py-2 rounded-lg bg-[var(--bg-muted)] text-sm font-medium min-w-[220px] text-center">
            {data ? `${pretty(data.from)} – ${pretty(data.to)}` : "Week"}
          </div>
          <button onClick={() => setWeekStart(addDays(weekStart, 7))} className="btn btn-sm"><ChevronRight size={16}/></button>
          <button onClick={() => setWeekStart(iso(startOfWeek(new Date())))} className="btn btn-sm">This week</button>
        </div>
        <div className="flex gap-2">
          <button onClick={pushMissing} disabled={busy} className="btn"><ShoppingCart size={16}/>Add missing to grocery</button>
          <Link href="/recipes" className="btn">Recipes</Link>
        </div>
      </div>

      {msg && <div className="p-3 rounded-lg bg-[var(--sage-soft)] text-[var(--sage-dark)] text-sm flex items-center justify-between gap-3"><span>{msg}</span><button onClick={() => setMsg(null)} className="p-1"><X size={14}/></button></div>}

      {loading && !data ? <div className="card p-8 text-center text-[var(--fg-muted)]">Loading planner…</div> : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-7 gap-3">
          {days.map((day) => {
            const dayItems = (data?.items || []).filter((i) => i.date === day);
            const isToday = day === iso(new Date());
            return (
              <section key={day} className={`card p-3 min-h-[180px] ${isToday ? "ring-2 ring-[var(--sage)]" : ""}`}>
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <div className="text-xs text-[var(--fg-muted)]">{new Date(day+"T00:00:00").toLocaleDateString("en-GB",{weekday:"long"})}</div>
                    <div className="font-semibold">{new Date(day+"T00:00:00").toLocaleDateString("en-GB",{day:"numeric", month:"short"})}</div>
                  </div>
                  {isToday && <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--sage-soft)] text-[var(--sage-dark)] font-semibold">Today</span>}
                </div>
                <div className="space-y-2">
                  {SLOTS.map((slot) => {
                    const slotItems = dayItems.filter((i) => i.slot === slot);
                    return (
                      <div key={slot}>
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-[10px] uppercase tracking-wide text-[var(--fg-muted)]">{slot}</span>
                          <button onClick={() => { setShow({date: day, slot}); setForm({ recipeId: "", customTitle: "", notes: "" }); }} className="text-[var(--fg-muted)] hover:text-[var(--fg)] p-0.5"><Plus size={13}/></button>
                        </div>
                        {slotItems.map((item) => (
                          <div key={item.id} className="group rounded-lg bg-[var(--bg-muted)] px-2 py-1.5 text-sm mb-1 flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="truncate font-medium">{item.recipe?.title || item.customTitle || "Meal"}</div>
                              {item.notes && <div className="text-xs text-[var(--fg-muted)] truncate">{item.notes}</div>}
                            </div>
                            <button onClick={() => remove(item.id)} className="opacity-40 group-hover:opacity-100 p-0.5 text-[var(--fg-muted)]"><Trash2 size={13}/></button>
                          </div>
                        ))}
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {show && (
        <div className="fixed inset-0 z-50 bg-black/30 flex items-center justify-center p-4" onClick={(e) => { if (e.target === e.currentTarget) setShow(null); }}>
          <div className="card w-full max-w-md p-5">
            <div className="flex items-center justify-between mb-4">
              <div><h3 className="font-semibold text-lg">Add meal</h3><p className="text-sm text-[var(--fg-muted)]">{pretty(show.date)} · {show.slot}</p></div>
              <button onClick={() => setShow(null)} className="p-2 rounded-lg hover:bg-[var(--bg-muted)]"><X size={18}/></button>
            </div>
            <form onSubmit={save} className="space-y-3">
              <label className="block text-sm"><span className="font-medium">Recipe</span>
                <select className="mt-1 w-full" value={form.recipeId} onChange={(e) => setForm({ ...form, recipeId: e.target.value })}>
                  <option value="">Custom meal (no recipe)</option>
                  {(data?.recipes || []).map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}
                </select>
              </label>
              {!form.recipeId && <label className="block text-sm"><span className="font-medium">Custom title</span><input className="mt-1 w-full" value={form.customTitle} onChange={(e) => setForm({ ...form, customTitle: e.target.value })} placeholder="e.g. Leftovers" /></label>}
              <label className="block text-sm"><span className="font-medium">Notes</span><input className="mt-1 w-full" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Optional" /></label>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShow(null)} className="btn">Cancel</button>
                <button type="submit" disabled={busy} className="btn btn-primary">{busy ? "Adding..." : "Add to plan"}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
