import { NextResponse } from "next/server";
import { ensureReady, getHouseholdId, addMealPlanMissingToGrocery } from "@/lib/db/queries";
export async function POST(req: Request) {
  await ensureReady();
  const body = await req.json();
  try { return NextResponse.json(addMealPlanMissingToGrocery(getHouseholdId(), body.from, body.to)); }
  catch (e) { return NextResponse.json({ error: e instanceof Error ? e.message : "Failed" }, { status: 400 }); }
}
