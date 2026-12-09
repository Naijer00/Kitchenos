import { NextResponse } from "next/server";
import { ensureReady, getHouseholdId, importHouseholdData } from "@/lib/db/queries";

export async function POST(req: Request) {
  await ensureReady();
  const body = await req.json().catch(() => null);
  if (!body || body.app !== "KitchenOS" || !body.data) {
    return NextResponse.json({ error: "Invalid KitchenOS export file" }, { status: 400 });
  }
  try {
    importHouseholdData(getHouseholdId(), body);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Import failed" }, { status: 400 });
  }
}
