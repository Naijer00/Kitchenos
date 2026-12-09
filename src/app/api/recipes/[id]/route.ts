import { NextResponse } from "next/server";
import { ensureReady, getHouseholdId, getRecipe, updateRecipe, deleteRecipe } from "@/lib/db/queries";
import { route, readJson, notFound } from "@/lib/api";
import { recipeSchema } from "@/lib/validation";

type Ctx = { params: Promise<{ id: string }> };

export const GET = route(async (_: Request, ctx: Ctx) => {
  await ensureReady();
  const { id } = await ctx.params;
  const recipe = getRecipe(getHouseholdId(), id);
  if (!recipe) throw notFound();
  return NextResponse.json(recipe);
});

export const PUT = route(async (req: Request, ctx: Ctx) => {
  await ensureReady();
  const { id } = await ctx.params;
  const body = await readJson(req, recipeSchema);
  updateRecipe(getHouseholdId(), id, body);
  return NextResponse.json({ ok: true });
});

export const DELETE = route(async (_: Request, ctx: Ctx) => {
  await ensureReady();
  const { id } = await ctx.params;
  deleteRecipe(getHouseholdId(), id);
  return NextResponse.json({ ok: true });
});
