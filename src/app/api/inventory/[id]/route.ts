import { NextResponse } from "next/server";
import { ensureReady, getHouseholdId, getBatch, updateBatch, updateStockLevel, deleteBatch } from "@/lib/db/queries";
import { computeFreshness, daysSince } from "@/lib/shelf-life/engine";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_: Request, ctx: Ctx) {
  await ensureReady();
  const { id } = await ctx.params;
  const hid = getHouseholdId();
  const row = getBatch(hid, id);
  if (!row) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const today = new Date();
  return NextResponse.json({
    ...row,
    freshness: computeFreshness({
      ingredientName: row.ingredient.name, locationName: row.location.name, state: row.batch.state,
      purchaseDate: row.batch.purchaseDate, openedDate: row.batch.openedDate, preparedDate: row.batch.preparedDate,
      bestBeforeDate: row.batch.bestBeforeDate, useByDate: row.batch.useByDate,
      estimatedMaxDate: row.batch.estimatedMaxDate, estimatedMinDate: row.batch.estimatedMinDate,
      estimateQualityOrSafety: row.batch.estimateQualityOrSafety,
    }, today),
    daysSincePurchase: daysSince(row.batch.purchaseDate, today),
  });
}

export async function PATCH(req: Request, ctx: Ctx) {
  await ensureReady();
  const { id } = await ctx.params;
  const hid = getHouseholdId();
  const body = await req.json();
  if (body.stockLevelOnly) {
    updateStockLevel(hid, id, body.stockLevel);
  } else {
    updateBatch(hid, id, body);
  }
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request, ctx: Ctx) {
  await ensureReady();
  const { id } = await ctx.params;
  const hid = getHouseholdId();
  const url = new URL(req.url);
  const reason = url.searchParams.get("reason") || undefined;
  deleteBatch(hid, id, reason);
  return NextResponse.json({ ok: true });
}
