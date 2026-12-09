import { NextResponse } from "next/server";
import { ensureReady, getHouseholdId, createGroceryList } from "@/lib/db/queries";
import { route, readJson } from "@/lib/api";
import { groceryListSchema } from "@/lib/validation";

export const POST = route(async (req: Request) => {
  await ensureReady();
  const hid = getHouseholdId();
  const body = await readJson(req, groceryListSchema);
  const id = createGroceryList(hid, body.name, body.supermarketId);
  return NextResponse.json({ id });
});
