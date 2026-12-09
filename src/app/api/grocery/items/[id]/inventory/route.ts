import { NextResponse } from "next/server";
import { ensureReady, getHouseholdId, getGroceryItem, createBatch, updateGroceryItem } from "@/lib/db/queries";
import { toLocalDateString } from "@/lib/date";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(req: Request, ctx: Ctx) {
  await ensureReady();
  const { id } = await ctx.params;
  const hid = getHouseholdId();
  const item = getGroceryItem(hid, id);
  if (!item) return NextResponse.json({ error: "Item not found" }, { status: 404 });
  const body = await req.json();
  if (!body.locationId) return NextResponse.json({ error: "Location required" }, { status: 400 });

  const quantity = Number(body.quantity ?? item.quantity) || item.quantity;
  const price = body.price !== undefined && body.price !== null && body.price !== "" ? Number(body.price) : (item.actualPrice ?? item.estimatedPrice ?? undefined);
  const purchaseDate = body.purchaseDate || toLocalDateString();

  const batchId = createBatch(hid, {
    name: item.name,
    category: item.category,
    locationId: body.locationId,
    quantity,
    unit: body.unit || item.unit,
    stockLevel: body.stockLevel || "full",
    state: body.state || "unopened",
    purchaseDate,
    price: price ?? undefined,
    supermarket: body.supermarket || undefined,
    notes: item.notes || undefined,
  });

  updateGroceryItem(hid, id, { checked: true, actualPrice: price ?? item.actualPrice ?? null });
  return NextResponse.json({ ok: true, batchId });
}
