import { NextResponse } from "next/server";
import { ensureReady, getHouseholdId, listPreferences, setPreference } from "@/lib/db/queries";

export async function GET() {
  await ensureReady();
  const hid = getHouseholdId();
  return NextResponse.json(listPreferences(hid));
}

export async function PATCH(req: Request) {
  await ensureReady();
  const hid = getHouseholdId();
  const body = await req.json();
  if (!body.key) return NextResponse.json({ error: "Key required" }, { status: 400 });
  setPreference(hid, body.key, String(body.value));
  return NextResponse.json({ ok: true });
}
