import { NextResponse } from "next/server";
import { ensureReady, getHouseholdId, listPreferences, setPreference } from "@/lib/db/queries";
import { route, readJson } from "@/lib/api";
import { preferenceSchema } from "@/lib/validation";

export const GET = route(async () => {
  await ensureReady();
  const hid = getHouseholdId();
  return NextResponse.json(listPreferences(hid));
});

export const PATCH = route(async (req: Request) => {
  await ensureReady();
  const hid = getHouseholdId();
  const body = await readJson(req, preferenceSchema);
  setPreference(hid, body.key, String(body.value));
  return NextResponse.json({ ok: true });
});
