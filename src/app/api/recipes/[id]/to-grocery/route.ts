import { NextResponse } from "next/server";
import { ensureReady, getHouseholdId, addRecipeMissingToGrocery } from "@/lib/db/queries";
type Ctx = { params: Promise<{ id: string }> };
export async function POST(_: Request, ctx: Ctx) {
  await ensureReady();
  const { id } = await ctx.params;
  try { return NextResponse.json(addRecipeMissingToGrocery(getHouseholdId(), id)); }
  catch (e) { return NextResponse.json({ error: e instanceof Error ? e.message : "Failed" }, { status: 400 }); }
}
