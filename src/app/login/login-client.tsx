"use client";
import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

export function LoginClient() {
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const sp = useSearchParams();
  const next = sp.get("next") || "/";

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setError(null);
    const res = await fetch("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ pin }) });
    setBusy(false);
    if (!res.ok) { setError("Wrong PIN."); return; }
    router.push(next);
    router.refresh();
  };

  return (
    <form onSubmit={submit} className="space-y-3">
      <label className="block text-sm">
        <span className="font-medium">PIN</span>
        <input className="mt-1 w-full" type="password" inputMode="numeric" autoComplete="current-password" value={pin} onChange={(e) => setPin(e.target.value)} />
      </label>
      {error && <p className="text-sm text-[var(--danger-text)]">{error}</p>}
      <button type="submit" disabled={busy} className="btn btn-primary w-full justify-center">{busy ? "Checking..." : "Unlock"}</button>
    </form>
  );
}
