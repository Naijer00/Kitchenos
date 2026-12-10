import { NextResponse } from "next/server";
import { ensureReady, getHouseholdId, getBatch, updateBatch, updateStockLevel, deleteBatch } from "@/lib/db/queries";
import { computeFreshness, daysSince } from "@/lib/shelf-life/engine";
import { route, readJson, notFound, badRequest } from "@/lib/api";
import { batchUpdateSchema, removalReasonSchema } from "@/lib/validation";

type Ctx = { params: Promise<{ id: string }> };

export const GET = route(async (_: Request, ctx: Ctx) => {
  await ensureReady();
  const { id } = await ctx.params;
  const hid = getHouseholdId();
  const row = getBatch(hid, id);
  if (!row) throw notFound();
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
});

export const PATCH = route(async (req: Request, ctx: Ctx) => {
  await ensureReady();
  const { id } = await ctx.params;
  const hid = getHouseholdId();
  const { stockLevelOnly, ...body } = await readJson(req, batchUpdateSchema);
  if (stockLevelOnly && body.stockLevel) {
    updateStockLevel(hid, id, body.stockLevel);
  } else {
    updateBatch(hid, id, body);
  }
  return NextResponse.json({ ok: true });
});

export const DELETE = route(async (req: Request, ctx: Ctx) => {
  await ensureReady();
  const { id } = await ctx.params;
  const hid = getHouseholdId();
  const url = new URL(req.url);
  const parsed = removalReasonSchema.safeParse(url.searchParams.get("reason") || undefined);
  if (!parsed.success) throw badRequest("reason must be consumed, discarded, expired or correction");
  if (!getBatch(hid, id)) throw notFound();
  deleteBatch(hid, id, parsed.data);
  return NextResponse.json({ ok: true });
});
