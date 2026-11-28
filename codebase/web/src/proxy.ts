// Proxy (Next.js 16 name for middleware): an OPTIMISTIC check only — if there is no
// session cookie, send the visitor to /login early. Real authorization happens on the
// server next to the data (src/lib/session.ts), because a cookie can be forged.
import { NextResponse, type NextRequest } from "next/server";
import { getSessionCookie } from "better-auth/cookies";

export function proxy(request: NextRequest) {
  if (!getSessionCookie(request)) {
    const url = new URL("/login", request.url);
    url.searchParams.set("next", request.nextUrl.pathname);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/calendar/:path*",
    "/workshops/:path*",
    "/admin/:path*",
    "/profile/:path*",
    "/duties/:path*",
    "/office-hours/:path*",
    "/hoi/:path*",
    "/viec/:path*",
    "/thong-bao/:path*",
    "/hoc-truoc/:path*",
  ],
};
