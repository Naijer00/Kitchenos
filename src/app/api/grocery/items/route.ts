import { NextResponse } from "next/server";
import { ensureReady, getHouseholdId, addGroceryItem, getActiveGroceryList } from "@/lib/db/queries";

export async function POST(req: Request) {
  await ensureReady();
  const hid = getHouseholdId();
  const body = await req.json();
  if (!body.name?.trim()) return NextResponse.json({ error: "Name required" }, { status: 400 });
  const list = getActiveGroceryList(hid, body.listId);
  if (!list) return NextResponse.json({ error: "List not found" }, { status: 404 });
  const id = addGroceryItem(hid, list.id, body);
  return NextResponse.json({ id, listId: list.id });
}
