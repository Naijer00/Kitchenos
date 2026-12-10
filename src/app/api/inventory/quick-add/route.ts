import { NextResponse } from "next/server";
import { ensureReady, getHouseholdId, saveQuickAdd } from "@/lib/db/queries";
import { route, readJson } from "@/lib/api";
import { quickAddSaveSchema } from "@/lib/validation";

/** Save the reviewed quick-add items as new inventory batches, all at once. */
export const POST = route(async (req: Request) => {
  await ensureReady();
  const body = await readJson(req, quickAddSaveSchema);
  const result = saveQuickAdd(getHouseholdId(), body.items, body.purchaseDate, body.tickGroceryList);
  return NextResponse.json({ ok: true, added: result.ids.length, ticked: result.ticked });
});
