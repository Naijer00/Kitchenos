import { ensureReady, getHouseholdId, listLocations } from "@/lib/db/queries";
import { QuickAddClient } from "./quick-add-client";

export const dynamic = "force-dynamic";

export default async function QuickAddPage() {
  await ensureReady();
  const locations = listLocations(getHouseholdId()).map((l) => ({ id: l.id, name: l.name }));
  return (
    <div className="space-y-6 max-w-[860px]">
      <div>
        <h1 className="page-title">Add what you bought</h1>
        <p className="page-sub">Say or type it the way you&apos;d tell someone, for example &ldquo;oat milk, 10 eggs, 2 bags of spinach and some bananas&rdquo;. Dates, storage place and expiry estimates are filled in for you.</p>
      </div>
      <QuickAddClient locations={locations} />
    </div>
  );
}
