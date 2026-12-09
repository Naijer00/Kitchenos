import { NextResponse } from "next/server";
import { ensureReady, getHouseholdId, importHouseholdData } from "@/lib/db/queries";
import { route, readJson, badRequest } from "@/lib/api";
import { importSchema } from "@/lib/validation";

export const POST = route(async (req: Request) => {
  await ensureReady();
  const body = await readJson(req, importSchema);
  try {
    // Runs in a single transaction: on any error nothing is changed.
    importHouseholdData(getHouseholdId(), body as { data: Record<string, unknown[]> });
  } catch (e) {
    throw badRequest(e instanceof Error ? e.message : "Import failed. Nothing was changed.");
  }
  return NextResponse.json({ ok: true });
});
