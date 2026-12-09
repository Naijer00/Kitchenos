"use client";
import { useState } from "react";
import { Bell, Package, Clock, UtensilsCrossed, Database, Info, Download, Upload, Smartphone, Shield } from "lucide-react";

type PrefKey = "reminders.lowStock" | "reminders.storage" | "reminders.leftovers";

const TOGGLES: { key: PrefKey; label: string; description: string; icon: typeof Bell }[] = [
  { key: "reminders.lowStock", label: "Low stock alerts", description: "Create a reminder when an item is marked low or empty.", icon: Package },
  { key: "reminders.storage", label: "Storage warnings", description: "Remind you when food approaches a known storage limit.", icon: Clock },
  { key: "reminders.leftovers", label: "Leftover reminders", description: "Surface cooked and homemade food so it gets used in time.", icon: UtensilsCrossed },
];

export function SettingsClient({ preferences }: { preferences: Record<string, string> }) {
  const [prefs, setPrefs] = useState(preferences);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const toggle = async (key: PrefKey) => {
    const next = prefs[key] === "true" ? "false" : "true";
    setPrefs((p) => ({ ...p, [key]: next }));
    const res = await fetch("/api/preferences", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ key, value: next }) });
    if (!res.ok) {
      setPrefs((p) => ({ ...p, [key]: next === "true" ? "false" : "true" }));
      setMsg("Could not save preference.");
    }
  };

  const clearSamples = async () => {
    setBusy(true); setMsg(null);
    const res = await fetch("/api/inventory", { method: "DELETE" });
    setBusy(false);
    setMsg(res.ok ? "Sample inventory and purchase data removed. Your own items were not affected." : "Failed to remove sample data.");
  };

  const exportData = () => {
    const a = document.createElement("a");
    a.href = "/api/export";
    a.download = "";
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const importData = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!window.confirm("Import will replace current household data (inventory, lists, recipes, etc.). Continue?")) return;
    setBusy(true); setMsg(null);
    try {
      const payload = JSON.parse(await file.text());
      const res = await fetch("/api/import", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const d = await res.json().catch(() => ({}));
      setMsg(res.ok ? "Import complete. Reload pages to see the restored data." : ((d as {error?:string}).error || "Import failed."));
    } catch {
      setMsg("Could not read that file.");
    }
    setBusy(false);
  };

  return (
    <div className="space-y-4">
      <section className="card p-5">
        <h2 className="font-semibold flex items-center gap-2"><Bell size={17}/>Reminders</h2>
        <p className="text-sm text-[var(--fg-muted)] mt-1">Choose which automatic reminders appear on the dashboard and reminders page. Reminders clear when the condition is resolved.</p>
        <div className="mt-4 divide-y divide-[var(--border)]">
          {TOGGLES.map((t) => {
            const Icon = t.icon;
            const on = prefs[t.key] !== "false";
            return (
              <div key={t.key} className="flex items-center gap-3 py-3">
                <div className="w-9 h-9 rounded-lg bg-[var(--bg-muted)] flex items-center justify-center text-[var(--fg-muted)]"><Icon size={16}/></div>
                <div className="flex-1 min-w-0">
                  <div className="font-medium text-sm">{t.label}</div>
                  <div className="text-xs text-[var(--fg-muted)]">{t.description}</div>
                </div>
                <button onClick={() => toggle(t.key)} aria-pressed={on} className={`relative w-11 h-6 rounded-full transition-colors ${on ? "bg-[var(--sage)]" : "bg-[var(--border)]"}`}>
                  <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-all ${on ? "left-[22px]" : "left-0.5"}`} />
                </button>
              </div>
            );
          })}
        </div>
      </section>

      <section className="card p-5">
        <h2 className="font-semibold flex items-center gap-2"><Smartphone size={17}/>Install / PWA</h2>
        <p className="text-sm text-[var(--fg-muted)] mt-1">KitchenOS includes a web manifest and service worker for basic install/offline shell support. For best results run it locally and use your browser’s “Install app” / “Add to Dock”.</p>
        <p className="text-xs text-[var(--fg-muted)] mt-2">Offline mode is limited: the UI shell can load from cache, but inventory changes still need the local app server and SQLite database.</p>
      </section>

      <section className="card p-5">
        <h2 className="font-semibold flex items-center gap-2"><Database size={17}/>Data & backups</h2>
        <p className="text-sm text-[var(--fg-muted)] mt-1">Data is stored locally in <code className="px-1.5 py-0.5 rounded bg-[var(--bg-muted)]">data/kitchenos.db</code> (SQLite). Export a JSON snapshot before major changes. Import replaces current household data.</p>
        <div className="flex flex-wrap gap-2 mt-4">
          <button onClick={exportData} className="btn"><Download size={16}/>Export JSON backup</button>
          <label className="btn cursor-pointer">
            <Upload size={16}/>Import JSON
            <input type="file" accept="application/json,.json" className="hidden" onChange={importData} />
          </label>
        </div>
      </section>

      <section className="card p-5">
        <h2 className="font-semibold">Sample data</h2>
        <p className="text-sm text-[var(--fg-muted)] mt-1">A small labeled sample inventory and purchase history is seeded so the dashboard is not empty. Remove it at any time without touching your own data.</p>
        <button onClick={clearSamples} disabled={busy} className="btn mt-4">{busy ? "Removing..." : "Remove sample data"}</button>
        {msg && <p className="text-sm mt-3 text-[var(--fg-muted)]">{msg}</p>}
      </section>

      <section className="card p-5">
        <h2 className="font-semibold flex items-center gap-2"><Shield size={17}/>Privacy & security</h2>
        <p className="text-sm text-[var(--fg-muted)] mt-1">No cloud account, no telemetry, no external recipe API. Data stays on this machine. Don’t expose the dev server to the public internet; run on localhost or behind your own trusted network/auth if you deploy.</p>
      </section>

      <section className="card p-5">
        <h2 className="font-semibold flex items-center gap-2"><Info size={17}/>Storage guidance</h2>
        <p className="text-sm text-[var(--fg-muted)] mt-1">Shelf-life estimates come from a local verified rule subset seeded from USDA FoodKeeper / FoodSafety.gov (recorded 2026-12-05). Manufacturer use-by dates and after-opening instructions take precedence. Estimates are not a guarantee of food safety.</p>
      </section>

      <section className="card p-5">
        <h2 className="font-semibold">Status</h2>
        <ul className="text-sm text-[var(--fg-muted)] mt-2 space-y-1 list-disc pl-5">
          <li>Working: inventory, shelf-life estimates, grocery lists, reminders, purchases, recipes, meal planner, analytics, JSON export/import, local PWA shell, optional PIN.</li>
          <li>Planned/later: real multi-user auth, push notifications, barcode/OCR/voice, cloud sync, automated backups.</li>
        </ul>
      </section>
    </div>
  );
}
