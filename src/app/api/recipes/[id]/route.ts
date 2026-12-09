import { NextResponse } from "next/server";
import { ensureReady, getHouseholdId, getRecipe, updateRecipe, deleteRecipe } from "@/lib/db/queries";

type Ctx = { params: Promise<{ id: string }> };
export async function GET(_: Request, ctx: Ctx) {
  await ensureReady();
  const { id } = await ctx.params;
  const recipe = getRecipe(getHouseholdId(), id);
  if (!recipe) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(recipe);
}
export async function PUT(req: Request, ctx: Ctx) {
  await ensureReady();
  const { id } = await ctx.params;
  try { updateRecipe(getHouseholdId(), id, await req.json()); return NextResponse.json({ ok: true }); }
  catch (e) { return NextResponse.json({ error: e instanceof Error ? e.message : "Failed" }, { status: 400 }); }
}
export async function DELETE(_: Request, ctx: Ctx) {
  await ensureReady();
  const { id } = await ctx.params;
  deleteRecipe(getHouseholdId(), id);
  return NextResponse.json({ ok: true });
}
