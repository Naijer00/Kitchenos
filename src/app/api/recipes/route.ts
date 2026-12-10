import { NextResponse } from "next/server";
import { ensureReady, getHouseholdId, getRecipesData, createRecipe } from "@/lib/db/queries";
import { route, readJson } from "@/lib/api";
import { recipeSchema } from "@/lib/validation";

export const GET = route(async () => {
  await ensureReady();
  return NextResponse.json(getRecipesData(getHouseholdId()));
});

export const POST = route(async (req: Request) => {
  await ensureReady();
  const body = await readJson(req, recipeSchema);
  const id = createRecipe(getHouseholdId(), body);
  return NextResponse.json({ id });
});
