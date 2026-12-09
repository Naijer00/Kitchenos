import { ensureReady, getHouseholdId, listPreferences } from "@/lib/db/queries";
import { SettingsClient } from "./settings-client";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  await ensureReady();
  const hid = getHouseholdId();
  const preferences = listPreferences(hid);
  return (
    <div className="space-y-5 max-w-3xl">
      <div>
        <h1 className="page-title">Settings</h1>
        <p className="page-sub">Household preferences, reminder rules and data management. Everything stays local.</p>
      </div>
      <SettingsClient preferences={preferences} />
    </div>
  );
}
