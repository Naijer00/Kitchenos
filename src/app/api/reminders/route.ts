import { NextResponse } from "next/server";
import { ensureReady, getHouseholdId, listReminders, markReminderRead, markAllRemindersRead } from "@/lib/db/queries";

export async function GET() {
  await ensureReady();
  const hid = getHouseholdId();
  return NextResponse.json(listReminders(hid));
}

export async function PATCH(req: Request) {
  await ensureReady();
  const hid = getHouseholdId();
  const body = await req.json();
  if (body.all) markAllRemindersRead(hid);
  else if (body.id) markReminderRead(hid, body.id);
  return NextResponse.json({ ok: true });
}
