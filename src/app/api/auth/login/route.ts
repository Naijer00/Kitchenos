import { NextResponse } from "next/server";
import { route, readJson } from "@/lib/api";
import { pinSchema } from "@/lib/validation";

export const POST = route(async (req: Request) => {
  const pin = process.env.KITCHENOS_PIN;
  if (!pin) return NextResponse.json({ ok: true });
  const body = await readJson(req, pinSchema);
  if (body.pin !== pin) return NextResponse.json({ error: "Wrong PIN" }, { status: 401 });
  const res = NextResponse.json({ ok: true });
  res.cookies.set("kos_auth", pin, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 30 });
  return res;
});
