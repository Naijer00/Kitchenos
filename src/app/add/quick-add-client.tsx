"use client";
import { useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { Mic, MicOff, Sparkles, X, Check, Plus } from "lucide-react";
import { UNITS } from "@/lib/types";
import { cn } from "@/lib/utils";

type Location = { id: string; name: string };
type Suggestion = {
  raw: string; name: string; category: string; locationId: string; state: string;
  quantity: number; unit: string; known: "catalog" | "rule" | "guess";
  estimate: { minDate?: string; maxDate?: string; qualityOrSafety?: string; label: string };
};

// Minimal typing for the browser speech API (not in TypeScript's DOM lib everywhere).
type SpeechRec = {
  lang: string; continuous: boolean; interimResults: boolean;
  onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onend: (() => void) | null; onerror: ((e: { error: string }) => void) | null;
  start: () => void; stop: () => void;
};
type SpeechCtor = new () => SpeechRec;

function getSpeechCtor(): SpeechCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: SpeechCtor; webkitSpeechRecognition?: SpeechCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

const noSubscribe = () => () => {};

function todayLocal() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function formatDate(iso?: string) {
  if (!iso) return "";
  const d = new Date(iso + "T00:00:00");
  const sameYear = d.getFullYear() === new Date().getFullYear();
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", ...(sameYear ? {} : { year: "numeric" }) });
}

function estimateText(s: Suggestion) {
  if (!s.estimate.maxDate) return "No expiry estimate";
  const range = s.estimate.minDate && s.estimate.minDate !== s.estimate.maxDate
    ? `${formatDate(s.estimate.minDate)} – ${formatDate(s.estimate.maxDate)}` : formatDate(s.estimate.maxDate);
  return `Good until about ${range}`;
}

export function QuickAddClient({ locations }: { locations: Location[] }) {
  const [text, setText] = useState("");
  const [items, setItems] = useState<Suggestion[] | null>(null);
  const [purchaseDate, setPurchaseDate] = useState(todayLocal);
  const [tick, setTick] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ added: number; ticked: number } | null>(null);
  const [listening, setListening] = useState(false);
  const speechSupported = useSyncExternalStore(noSubscribe, () => !!getSpeechCtor(), () => false);
  const recRef = useRef<SpeechRec | null>(null);

  const toggleMic = () => {
    if (listening) { recRef.current?.stop(); return; }
    const Ctor = getSpeechCtor();
    if (!Ctor) return;
    const rec = new Ctor();
    rec.lang = navigator.language || "en-GB";
    rec.continuous = true;
    rec.interimResults = false;
    rec.onresult = (e) => {
      let heard = "";
      for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) heard += e.results[i][0].transcript;
      if (heard.trim()) setText((t) => (t.trim() ? `${t.trim()}, ${heard.trim()}` : heard.trim()));
    };
    rec.onerror = (e) => { setError(e.error === "not-allowed" ? "Microphone access was blocked. Allow it in the browser, or type instead." : "Couldn't hear that. Try again or type it."); };
    rec.onend = () => setListening(false);
    recRef.current = rec;
    setError(null);
    setListening(true);
    rec.start();
  };

  const check = async () => {
    if (!text.trim()) return;
    recRef.current?.stop();
    setBusy(true); setError(null); setDone(null);
    const res = await fetch("/api/inventory/quick-add/preview", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text }) });
    const d = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) { setError(d.error || "Couldn't read that list."); return; }
    setItems(d.items);
  };

  const update = (idx: number, patch: Partial<Suggestion>) =>
    setItems((list) => list && list.map((it, i) => (i === idx ? { ...it, ...patch } : it)));

  const save = async () => {
    if (!items || items.length === 0) return;
    setBusy(true); setError(null);
    const res = await fetch("/api/inventory/quick-add", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        purchaseDate, tickGroceryList: tick,
        items: items.map(({ name, category, locationId, state, quantity, unit }) => ({ name, category, locationId, state, quantity, unit })),
      }),
    });
    const d = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) { setError(d.error || "Couldn't save. Nothing was added."); return; }
    setDone({ added: d.added, ticked: d.ticked });
    setItems(null); setText("");
  };

  return (
    <div className="space-y-5">
      {done && (
        <div className="rounded-[18px] bg-[var(--sage-soft)] px-5 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 text-[var(--fg)]">
            <Check size={20} className="text-[var(--sage)]" />
            <span>Added {done.added} item{done.added === 1 ? "" : "s"} to your inventory{done.ticked ? ` and ticked ${done.ticked} off your grocery list` : ""}.</span>
          </div>
          <Link href="/inventory" className="text-[var(--sage)] font-medium shrink-0">View inventory</Link>
        </div>
      )}

      <div className="card p-4 md:p-5">
        <label htmlFor="bought" className="sr-only">What did you buy?</label>
        <textarea id="bought" value={text} onChange={(e) => setText(e.target.value)} rows={4}
          placeholder="oat milk, 10 eggs, 2 bags of spinach and some bananas"
          className="w-full text-[18px] leading-relaxed resize-y min-h-[120px] border-0 !p-1 focus:!outline-none bg-transparent"
          onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) check(); }} />
        <div className="flex flex-wrap items-center justify-between gap-3 mt-3">
          {speechSupported ? (
            <button type="button" onClick={toggleMic}
              className={cn("btn min-h-[52px] px-5 text-[16px]", listening && "!bg-[var(--danger-soft)] !border-[var(--danger)] text-[var(--danger-text)]")}
              aria-pressed={listening}>
              {listening ? <MicOff size={20} /> : <Mic size={20} />}
              {listening ? "Stop listening" : "Speak"}
            </button>
          ) : (
            <p className="text-[14px] text-[var(--fg-muted)] max-w-[420px]">Tip: use the microphone key on your phone&apos;s keyboard to dictate.</p>
          )}
          <button type="button" onClick={check} disabled={busy || !text.trim()} className="btn btn-primary min-h-[52px] px-6 text-[16px] disabled:opacity-50">
            <Sparkles size={18} /> {busy && !items ? "Reading…" : "Fill in the details"}
          </button>
        </div>
        {listening && <p className="mt-3 text-[14px] text-[var(--fg-muted)]">Listening… say what you bought, then tap Stop.</p>}
      </div>

      {error && <div className="rounded-[14px] bg-[var(--danger-soft)] text-[var(--danger-text)] px-4 py-3 text-[15px]">{error}</div>}

      {items && (
        <div className="card p-4 md:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="section-title">Check and save</h2>
            <label className="flex items-center gap-2 text-[15px] text-[var(--fg-muted)]">
              Bought on
              <input type="date" value={purchaseDate} max={todayLocal()} onChange={(e) => setPurchaseDate(e.target.value)} className="!py-1.5" />
            </label>
          </div>

          {items.length === 0 ? (
            <p className="text-[var(--fg-muted)]">I couldn&apos;t find any items in that. Try separating them with commas.</p>
          ) : (
            <ul className="divide-y divide-[var(--border)]">
              {items.map((it, idx) => (
                <li key={idx} className="py-3 grid grid-cols-[1fr_auto] gap-x-3 gap-y-2">
                  <input value={it.name} onChange={(e) => update(idx, { name: e.target.value })}
                    className="text-[17px] font-medium !px-2 !py-1.5 border-transparent hover:border-[var(--border)] bg-transparent" aria-label="Name" />
                  <button onClick={() => setItems(items.filter((_, i) => i !== idx))} className="w-10 h-10 rounded-full flex items-center justify-center text-[var(--fg-muted)] hover:bg-[var(--bg-muted)]" aria-label={`Remove ${it.name}`}>
                    <X size={18} />
                  </button>
                  <div className="col-span-2 flex flex-wrap items-center gap-2">
                    <input type="number" min={0} step="any" value={it.quantity} onChange={(e) => update(idx, { quantity: Number(e.target.value) || 0 })} className="w-20 !py-1.5" aria-label="Quantity" />
                    <select value={it.unit} onChange={(e) => update(idx, { unit: e.target.value })} className="!py-1.5" aria-label="Unit">
                      {[...new Set([it.unit, ...UNITS])].map((u) => <option key={u} value={u}>{u}</option>)}
                    </select>
                    <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Storage place">
                      {locations.map((l) => (
                        <button key={l.id} role="radio" aria-checked={it.locationId === l.id} onClick={() => update(idx, { locationId: l.id })}
                          className={cn("px-3 py-1.5 text-[14px] min-h-[38px] rounded-full border", it.locationId === l.id ? "bg-[var(--sage)] border-[var(--sage)] text-white" : "bg-[var(--bg-card)] border-[var(--border)] text-[var(--fg-muted)] hover:bg-[var(--bg-muted)]")}>
                          {l.name}
                        </button>
                      ))}
                    </div>
                    <span className={cn("text-[14px] basis-full sm:basis-auto ml-1", it.estimate.maxDate ? "text-[var(--fg-muted)]" : "text-[var(--warn-text)]")}
                      title={it.estimate.maxDate ? `${it.estimate.label}. Estimate only; the date on the package wins.` : "No verified rule for this food in this place. You can add a date in the inventory later."}>
                      {estimateText(it)}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--border)]">
            <label className="flex items-center gap-2 text-[15px] text-[var(--fg)]">
              <input type="checkbox" checked={tick} onChange={(e) => setTick(e.target.checked)} className="w-5 h-5 accent-[var(--sage)]" />
              Tick these off my grocery list
            </label>
            <div className="flex gap-2">
              <button onClick={() => setItems(null)} className="btn min-h-[52px]">Back</button>
              <button onClick={save} disabled={busy || items.length === 0 || items.some((i) => !i.name.trim() || !i.locationId)} className="btn btn-primary min-h-[52px] px-6 text-[16px] disabled:opacity-50">
                <Plus size={18} /> Add {items.length} item{items.length === 1 ? "" : "s"}
              </button>
            </div>
          </div>
          <p className="text-[13px] text-[var(--fg-muted)]">Expiry dates are estimates from food-safety guidance. A use-by date on the package always wins; you can add it in the inventory.</p>
        </div>
      )}
    </div>
  );
}
