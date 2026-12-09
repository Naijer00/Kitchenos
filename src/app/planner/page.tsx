import { PlannerClient } from "./planner-client";

export const dynamic = "force-dynamic";

export default function PlannerPage() {
  return (
    <div className="space-y-5">
      <div>
        <h1 className="page-title">Meal Planner</h1>
        <p className="page-sub">Plan the week, see what’s on hand, and send missing ingredients to your grocery list.</p>
      </div>
      <PlannerClient />
    </div>
  );
}
