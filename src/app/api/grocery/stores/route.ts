import { NextResponse } from "next/server";
import { ensureReady, getHouseholdId, createSupermarket } from "@/lib/db/queries";

export async function POST(req: Request) {
  await ensureReady();
  const hid = getHouseholdId();
  const body = await req.json();
  if (!body.name?.trim()) return NextResponse.json({ error: "Name required" }, { status: 400 });
  const id = createSupermarket(hid, body.name);
  return NextResponse.json({ id });
}
