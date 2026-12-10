import { NextResponse } from "next/server";
import { ensureReady, getHouseholdId, getMealPlanData, createMealPlanItem } from "@/lib/db/queries";
import { route, readJson, badRequest } from "@/lib/api";
import { mealPlanSchema } from "@/lib/validation";

export const GET = route(async (req: Request) => {
  await ensureReady();
  const url = new URL(req.url);
  const weekStart = url.searchParams.get("weekStart") || new Date().toISOString().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(weekStart) || Number.isNaN(Date.parse(weekStart))) throw badRequest("weekStart must be a date (YYYY-MM-DD)");
  return NextResponse.json(getMealPlanData(getHouseholdId(), weekStart));
});

export const POST = route(async (req: Request) => {
  await ensureReady();
  const body = await readJson(req, mealPlanSchema);
  const id = createMealPlanItem(getHouseholdId(), body);
  return NextResponse.json({ id });
});
