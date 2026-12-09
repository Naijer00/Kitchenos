import { NextResponse } from "next/server";
import { ensureReady, getHouseholdId, toggleRecipeFavorite } from "@/lib/db/queries";
type Ctx = { params: Promise<{ id: string }> };
export async function POST(_: Request, ctx: Ctx) {
  await ensureReady();
  const { id } = await ctx.params;
  toggleRecipeFavorite(getHouseholdId(), id);
  return NextResponse.json({ ok: true });
}
