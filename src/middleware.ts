import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export function middleware(req: NextRequest) {
  const pin = process.env.KITCHENOS_PIN;
  if (!pin) return NextResponse.next();
  const { pathname } = req.nextUrl;
  if (
    pathname.startsWith("/login") ||
    pathname.startsWith("/api/auth") ||
    pathname === "/manifest.json" ||
    pathname === "/icon.svg" ||
    pathname === "/sw.js" ||
    pathname === "/offline.html"
  ) {
    return NextResponse.next();
  }
  const token = req.cookies.get("kos_auth")?.value;
  if (token && token === pin) return NextResponse.next();
  const url = req.nextUrl.clone();
  url.pathname = "/login";
  const next = pathname + (req.nextUrl.search || "");
  url.searchParams.set("next", next);
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
