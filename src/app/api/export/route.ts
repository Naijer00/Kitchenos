import { NextResponse } from "next/server";
import { ensureReady, getHouseholdId, exportHouseholdData } from "@/lib/db/queries";

export async function GET() {
  await ensureReady();
  const data = exportHouseholdData(getHouseholdId());
  return new NextResponse(JSON.stringify(data, null, 2), {
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="kitchenos-export-${new Date().toISOString().slice(0, 10)}.json"`,
    },
  });
}
