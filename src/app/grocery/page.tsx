import { ensureReady, getHouseholdId, listLocations } from "@/lib/db/queries";
import { GroceryClient } from "./grocery-client";

export const dynamic = "force-dynamic";

export default async function GroceryPage() {
  await ensureReady();
  const hid = getHouseholdId();
  const locations = listLocations(hid);
  return (
    <div className="space-y-5">
      <div>
        <h1 className="page-title">Grocery List</h1>
        <p className="page-sub">Restock suggestions, manual items, store sections and totals. Checking an item off can add it straight to inventory.</p>
      </div>
      <GroceryClient locations={locations} />
    </div>
  );
}
