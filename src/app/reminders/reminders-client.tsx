"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Bell, CheckCheck, Clock, Package, ShoppingCart, UtensilsCrossed, ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";

type Reminder = {
  id: string; type: string; dedupeKey: string; title: string; message: string;
  dueAt: string | null; batchId: string | null; readAt: string | null; createdAt: string;
};

const META: Record<string, { icon: typeof Bell; label: string; href: string; cta: string }> = {
  low_stock: { icon: Package, label: "Low stock", href: "/grocery", cta: "Grocery list" },
  storage: { icon: Clock, label: "Storage", href: "/expiration", cta: "Freshness" },
  leftovers: { icon: UtensilsCrossed, label: "Leftovers", href: "/inventory?cat=leftovers", cta: "Leftovers" },
};

export function RemindersClient() {
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<"unread" | "all">("unread");

  const load = useCallback(async () => {
    const res = await fetch("/api/reminders", { cache: "no-store" });
    setReminders((await res.json()) as Reminder[]);
    setLoading(false);
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const res = await fetch("/api/reminders", { cache: "no-store" });
      const data = (await res.json()) as Reminder[];
      if (!cancelled) { setReminders(data); setLoading(false); }
    })();
    return () => { cancelled = true; };
  }, []);

  const shown = useMemo(() => (tab === "unread" ? reminders.filter((r) => !r.readAt) : reminders), [reminders, tab]);
  const unread = reminders.filter((r) => !r.readAt).length;

  const markOne = async (id: string) => {
    setBusy(true);
    await fetch("/api/reminders", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }) });
    setBusy(false); await load();
  };
  const markAll = async () => {
    setBusy(true);
    await fetch("/api/reminders", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ all: true }) });
    setBusy(false); await load();
  };

  if (loading) return <div className="card p-8 text-center text-[var(--fg-muted)]">Loading reminders…</div>;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1 p-1 rounded-xl bg-[var(--bg-muted)]">
          <button onClick={() => setTab("unread")} className={cn("px-3 py-1.5 rounded-lg text-sm font-medium", tab === "unread" ? "bg-[var(--bg-card)] shadow-sm" : "text-[var(--fg-muted)]")}>Unread {unread > 0 && <span className="ml-1 text-xs px-1.5 py-0.5 rounded-full bg-[var(--sage)] text-white">{unread}</span>}</button>
          <button onClick={() => setTab("all")} className={cn("px-3 py-1.5 rounded-lg text-sm font-medium", tab === "all" ? "bg-[var(--bg-card)] shadow-sm" : "text-[var(--fg-muted)]")}>All</button>
        </div>
        <button onClick={markAll} disabled={busy || unread === 0} className="btn btn-sm"><CheckCheck size={15}/>Mark all read</button>
      </div>

      {shown.length === 0 ? (
        <div className="card p-10 text-center">
          <Bell size={30} className="mx-auto mb-2 opacity-40" />
          <p className="font-medium text-lg">{tab === "unread" ? "You are all caught up" : "No reminders yet"}</p>
          <p className="text-[var(--fg-muted)] mt-1 max-w-md mx-auto">{tab === "unread" ? "New reminders appear when stock runs low, food needs using, or leftovers are waiting." : "Reminders are generated automatically from your inventory. Add items and mark stock levels to get started."}</p>
          <Link href="/inventory" className="btn btn-primary mt-4"><Package size={16}/>Go to inventory</Link>
        </div>
      ) : (
        <div className="space-y-2">
          {shown.map((r) => {
            const meta = META[r.type] ?? { icon: AlertTriangle, label: r.type, href: "/inventory", cta: "Inventory" };
            const Icon = meta.icon;
            return (
              <div key={r.id} className={cn("card p-4 flex items-start gap-3", !r.readAt && "border-l-4 border-l-[var(--sage)]")}>
                <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center shrink-0", r.type === "low_stock" ? "bg-[var(--warn-soft)] text-[var(--warn-text)]" : r.type === "leftovers" ? "bg-[var(--sage-soft)] text-[var(--sage-dark)]" : "bg-[var(--bg-muted)] text-[var(--fg-muted)]")}>
                  <Icon size={18} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-semibold">{r.title}</h3>
                    <span className="text-[10px] uppercase tracking-wide px-1.5 py-0.5 rounded bg-[var(--bg-muted)] text-[var(--fg-muted)]">{meta.label}</span>
                    {!r.readAt && <span className="w-1.5 h-1.5 rounded-full bg-[var(--sage)]" />}
                  </div>
                  <p className="text-sm text-[var(--fg-muted)] mt-1">{r.message}</p>
                  <div className="flex flex-wrap items-center gap-2 mt-2 text-xs text-[var(--fg-muted)]">
                    <span>{new Date(r.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</span>
                    {r.dueAt && <span>· due {new Date(r.dueAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</span>}
                    {r.type === "low_stock" && <Link href="/grocery" className="text-[var(--sage-dark)] font-medium inline-flex items-center gap-1"><ShoppingCart size={12}/>Open grocery list</Link>}
                    {r.type !== "low_stock" && <Link href={meta.href} className="text-[var(--sage-dark)] font-medium inline-flex items-center gap-1">{meta.cta}<ArrowRight size={12}/></Link>}
                  </div>
                </div>
                {!r.readAt && <button onClick={() => markOne(r.id)} disabled={busy} className="btn btn-sm shrink-0">Mark read</button>}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
