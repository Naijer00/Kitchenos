import { Suspense } from "react";
import { InventoryClient } from "./inventory-client";
import { ensureReady, getHouseholdId, listLocations } from "@/lib/db/queries";

export const dynamic = "force-dynamic";

export default async function InventoryPage() {
  await ensureReady();
  const hid = getHouseholdId();
  const locations = listLocations(hid);
  return (
    <div className="space-y-5">
      <div>
        <h1 className="page-title">Inventory</h1>
        <p className="page-sub">Track ingredients by location, batch, and storage state. Estimates use verified guidance when available.</p>
      </div>
      <Suspense fallback={<div className="card p-6 text-[var(--fg-muted)]">Loading inventory…</div>}>
        <InventoryClient locations={locations} />
      </Suspense>
    </div>
  );
}
