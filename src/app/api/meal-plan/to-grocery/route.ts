import { NextResponse } from "next/server";
import { ensureReady, getHouseholdId, addMealPlanMissingToGrocery } from "@/lib/db/queries";
import { route, readJson } from "@/lib/api";
import { dateRangeSchema } from "@/lib/validation";

export const POST = route(async (req: Request) => {
  await ensureReady();
  const body = await readJson(req, dateRangeSchema);
  return NextResponse.json(addMealPlanMissingToGrocery(getHouseholdId(), body.from, body.to));
});
