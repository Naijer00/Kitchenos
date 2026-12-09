import { Suspense } from "react";
import { LoginClient } from "./login-client";

export const dynamic = "force-dynamic";

export default function LoginPage() {
  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-[var(--bg)]">
      <div className="card w-full max-w-sm p-6">
        <div className="mb-5">
          <div className="text-sm text-[var(--fg-muted)]">KitchenOS</div>
          <h1 className="text-2xl font-semibold mt-1">Enter PIN</h1>
          <p className="text-sm text-[var(--fg-muted)] mt-1">This local instance is protected by a PIN.</p>
        </div>
        <Suspense fallback={<p className="text-sm text-[var(--fg-muted)]">Loading…</p>}>
          <LoginClient />
        </Suspense>
      </div>
    </div>
  );
}
