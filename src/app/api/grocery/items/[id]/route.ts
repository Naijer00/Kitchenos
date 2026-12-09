import { NextResponse } from "next/server";
import { ensureReady, getHouseholdId, updateGroceryItem, deleteGroceryItem } from "@/lib/db/queries";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, ctx: Ctx) {
  await ensureReady();
  const { id } = await ctx.params;
  const hid = getHouseholdId();
  const body = await req.json();
  updateGroceryItem(hid, id, body);
  return NextResponse.json({ ok: true });
}

export async function DELETE(_: Request, ctx: Ctx) {
  await ensureReady();
  const { id } = await ctx.params;
  const hid = getHouseholdId();
  deleteGroceryItem(hid, id);
  return NextResponse.json({ ok: true });
}
