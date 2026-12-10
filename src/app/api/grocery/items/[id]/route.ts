import { NextResponse } from "next/server";
import { ensureReady, getHouseholdId, updateGroceryItem, deleteGroceryItem } from "@/lib/db/queries";
import { route, readJson } from "@/lib/api";
import { groceryItemUpdateSchema } from "@/lib/validation";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = route(async (req: Request, ctx: Ctx) => {
  await ensureReady();
  const { id } = await ctx.params;
  const hid = getHouseholdId();
  const body = await readJson(req, groceryItemUpdateSchema);
  updateGroceryItem(hid, id, body);
  return NextResponse.json({ ok: true });
});

export const DELETE = route(async (_: Request, ctx: Ctx) => {
  await ensureReady();
  const { id } = await ctx.params;
  const hid = getHouseholdId();
  deleteGroceryItem(hid, id);
  return NextResponse.json({ ok: true });
});
