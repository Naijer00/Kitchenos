import { NextResponse } from "next/server";
import { ensureReady, getHouseholdId, getMealPlanData, createMealPlanItem } from "@/lib/db/queries";

export async function GET(req: Request) {
  await ensureReady();
  const url = new URL(req.url);
  const weekStart = url.searchParams.get("weekStart") || new Date().toISOString().slice(0, 10);
  return NextResponse.json(getMealPlanData(getHouseholdId(), weekStart));
}

export async function POST(req: Request) {
  await ensureReady();
  try { const id = createMealPlanItem(getHouseholdId(), await req.json()); return NextResponse.json({ id }); }
  catch (e) { return NextResponse.json({ error: e instanceof Error ? e.message : "Failed" }, { status: 400 }); }
}
