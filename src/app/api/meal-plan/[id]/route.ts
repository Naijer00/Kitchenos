import { NextResponse } from "next/server";
import { ensureReady, getHouseholdId, deleteMealPlanItem } from "@/lib/db/queries";
type Ctx = { params: Promise<{ id: string }> };
export async function DELETE(_: Request, ctx: Ctx) {
  await ensureReady();
  const { id } = await ctx.params;
  deleteMealPlanItem(getHouseholdId(), id);
  return NextResponse.json({ ok: true });
}
