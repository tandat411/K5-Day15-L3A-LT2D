// Start OAuth (admin only). A random `state` is kept in an httpOnly cookie and checked on callback (CSRF).
import { randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { env } from "@/lib/env";
import { authorizeUrl } from "@/lib/integrations/providers";
import { providerConfigured, redirectUri } from "@/lib/integrations/sync";
import { can } from "@/lib/permissions";
import { getCurrentUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest, ctx: RouteContext<"/api/integrations/[provider]/connect">) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.redirect(new URL("/login", request.url));
  if (!can(user.roles, "integration:manage")) return NextResponse.redirect(new URL("/forbidden", request.url));

  const { provider } = await ctx.params;
  if (provider !== "microsoft" && provider !== "google") {
    return NextResponse.redirect(new URL("/admin/integrations?error=provider", request.url));
  }
  if (!providerConfigured(provider))
    return NextResponse.redirect(new URL("/admin/integrations?error=not_configured", request.url));

  const state = randomBytes(24).toString("base64url");
  const e = env();
  const url = authorizeUrl(provider, {
    clientId: provider === "microsoft" ? e.MICROSOFT_CLIENT_ID! : e.GOOGLE_CLIENT_ID!,
    redirectUri: redirectUri(provider),
    state,
    tenant: e.MICROSOFT_TENANT_ID,
  });
  const res = NextResponse.redirect(url);
  res.cookies.set("oauth_state", `${provider}.${state}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: e.NODE_ENV === "production",
    path: "/api/integrations",
    maxAge: 600,
  });
  return res;
}
