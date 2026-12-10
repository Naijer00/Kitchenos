import { NextResponse } from "next/server";
import { ensureReady, getHouseholdId, previewQuickAdd } from "@/lib/db/queries";
import { route, readJson } from "@/lib/api";
import { quickAddParseSchema } from "@/lib/validation";

/** Turn "oat milk, 10 eggs, spinach" into filled-in suggestions to review. Nothing is saved. */
export const POST = route(async (req: Request) => {
  await ensureReady();
  const { text } = await readJson(req, quickAddParseSchema);
  return NextResponse.json({ items: previewQuickAdd(getHouseholdId(), text) });
});
