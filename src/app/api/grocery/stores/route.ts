import { NextResponse } from "next/server";
import { ensureReady, getHouseholdId, createSupermarket } from "@/lib/db/queries";
import { route, readJson } from "@/lib/api";
import { nameSchema } from "@/lib/validation";

export const POST = route(async (req: Request) => {
  await ensureReady();
  const hid = getHouseholdId();
  const body = await readJson(req, nameSchema);
  const id = createSupermarket(hid, body.name);
  return NextResponse.json({ id });
});
