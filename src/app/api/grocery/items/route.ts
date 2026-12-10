import { NextResponse } from "next/server";
import { ensureReady, getHouseholdId, getActiveGroceryList, addGroceryItem } from "@/lib/db/queries";
import { route, readJson, notFound } from "@/lib/api";
import { groceryItemCreateSchema } from "@/lib/validation";

export const POST = route(async (req: Request) => {
  await ensureReady();
  const hid = getHouseholdId();
  const { listId, ...body } = await readJson(req, groceryItemCreateSchema);
  const list = getActiveGroceryList(hid, listId);
  if (!list) throw notFound("List not found");
  const id = addGroceryItem(hid, list.id, body);
  return NextResponse.json({ id, listId: list.id });
});
