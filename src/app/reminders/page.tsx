import { RemindersClient } from "./reminders-client";

export const dynamic = "force-dynamic";

export default function RemindersPage() {
  return (
    <div className="space-y-5 max-w-4xl">
      <div>
        <h1 className="page-title">Reminders</h1>
        <p className="page-sub">Low stock, storage warnings and leftovers that need using. Reminders are generated from your inventory and clear when the condition is resolved.</p>
      </div>
      <RemindersClient />
    </div>
  );
}
