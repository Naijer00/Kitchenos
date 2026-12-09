import { NextResponse } from "next/server";
import { ensureReady, getHouseholdId, listSupermarkets, getActiveGroceryList, listGroceryItems, getGrocerySuggestions, listGroceryLists } from "@/lib/db/queries";

export async function GET(req: Request) {
  await ensureReady();
  const hid = getHouseholdId();
  const url = new URL(req.url);
  const listId = url.searchParams.get("listId") || undefined;
  const list = getActiveGroceryList(hid, listId);
  if (!list) return NextResponse.json({ error: "No list" }, { status: 404 });
  const items = listGroceryItems(hid, list.id);
  const suggestions = getGrocerySuggestions(hid, list.id);
  const unchecked = items.filter((i) => !i.checked);
  const estimatedTotal = Math.round(unchecked.reduce((sum, i) => sum + (i.estimatedPrice ?? 0), 0) * 100) / 100;
  return NextResponse.json({
    list,
    lists: listGroceryLists(hid),
    supermarkets: listSupermarkets(hid),
    items,
    suggestions,
    total: items.length,
    unchecked: unchecked.length,
    checked: items.length - unchecked.length,
    estimatedTotal,
  });
}
