import { NextResponse } from "next/server";
import { ensureReady, getHouseholdId, getRecipesData, createRecipe } from "@/lib/db/queries";

export async function GET() {
  await ensureReady();
  return NextResponse.json(getRecipesData(getHouseholdId()));
}

export async function POST(req: Request) {
  await ensureReady();
  const body = await req.json();
  try {
    const id = createRecipe(getHouseholdId(), body);
    return NextResponse.json({ id });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Failed" }, { status: 400 });
  }
}
