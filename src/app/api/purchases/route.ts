import { NextResponse } from "next/server";
import { ensureReady, getHouseholdId, getPurchasesData } from "@/lib/db/queries";

export async function GET() {
  await ensureReady();
  const hid = getHouseholdId();
  return NextResponse.json(getPurchasesData(hid));
}
