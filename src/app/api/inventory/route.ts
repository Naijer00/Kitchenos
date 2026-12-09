import { NextResponse } from "next/server";
import { ensureReady, getHouseholdId, listInventory, createBatch, deleteSampleData } from "@/lib/db/queries";
import { computeFreshness, daysSince } from "@/lib/shelf-life/engine";

export async function GET() {
  await ensureReady();
  const hid = getHouseholdId();
  const rows = listInventory(hid);
  const today = new Date();
  const data = rows.map((r) => ({
    ...r,
    freshness: computeFreshness({
      ingredientName: r.ingredient.name, locationName: r.location.name, state: r.batch.state,
      purchaseDate: r.batch.purchaseDate, openedDate: r.batch.openedDate, preparedDate: r.batch.preparedDate,
      bestBeforeDate: r.batch.bestBeforeDate, useByDate: r.batch.useByDate,
      estimatedMaxDate: r.batch.estimatedMaxDate, estimatedMinDate: r.batch.estimatedMinDate,
      estimateQualityOrSafety: r.batch.estimateQualityOrSafety,
    }, today),
    daysSincePurchase: daysSince(r.batch.purchaseDate, today),
  }));
  return NextResponse.json(data);
}

export async function POST(req: Request) {
  await ensureReady();
  const hid = getHouseholdId();
  const body = await req.json();
  const id = createBatch(hid, body);
  return NextResponse.json({ id });
}

export async function DELETE() {
  await ensureReady();
  const hid = getHouseholdId();
  deleteSampleData(hid);
  return NextResponse.json({ ok: true });
}
