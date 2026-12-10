import { NextResponse } from "next/server";
import { ensureReady, getHouseholdId, getGroceryItem, createBatch, updateGroceryItem } from "@/lib/db/queries";
import { toLocalDateString } from "@/lib/date";
import { route, readJson, notFound } from "@/lib/api";
import { groceryToInventorySchema } from "@/lib/validation";

type Ctx = { params: Promise<{ id: string }> };

export const POST = route(async (req: Request, ctx: Ctx) => {
  await ensureReady();
  const { id } = await ctx.params;
  const hid = getHouseholdId();
  const item = getGroceryItem(hid, id);
  if (!item) throw notFound("Item not found");
  const body = await readJson(req, groceryToInventorySchema);

  const quantity = body.quantity || item.quantity;
  const price = body.price ?? item.actualPrice ?? item.estimatedPrice ?? undefined;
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
});
