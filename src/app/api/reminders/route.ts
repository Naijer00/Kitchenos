import { NextResponse } from "next/server";
import { ensureReady, getHouseholdId, listReminders, markReminderRead, markAllRemindersRead } from "@/lib/db/queries";
import { route, readJson } from "@/lib/api";
import { reminderUpdateSchema } from "@/lib/validation";

export const GET = route(async () => {
  await ensureReady();
  const hid = getHouseholdId();
  return NextResponse.json(listReminders(hid));
});

export const PATCH = route(async (req: Request) => {
  await ensureReady();
  const hid = getHouseholdId();
  const body = await readJson(req, reminderUpdateSchema);
  if (body.all) markAllRemindersRead(hid);
  else if (body.id) markReminderRead(hid, body.id);
  return NextResponse.json({ ok: true });
});
