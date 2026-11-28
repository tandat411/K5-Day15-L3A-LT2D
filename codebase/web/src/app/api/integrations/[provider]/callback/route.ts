// OAuth callback: verify state, exchange code on the server, store tokens encrypted, then sync once.
import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { connectOAuthAccount, runSync } from "@/lib/integrations/sync";
import { can } from "@/lib/permissions";
import { getCurrentUser } from "@/lib/session";

export const dynamic = "force-dynamic";

function sameState(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export async function GET(request: NextRequest, ctx: RouteContext<"/api/integrations/[provider]/callback">) {
  const back = (q: string) => {
    const res = NextResponse.redirect(new URL(`/admin/integrations?${q}`, request.url));
    res.cookies.delete({ name: "oauth_state", path: "/api/integrations" });
    return res;
  };
  const user = await getCurrentUser();
  if (!user || !can(user.roles, "integration:manage")) return NextResponse.redirect(new URL("/forbidden", request.url));

  const { provider } = await ctx.params;
  if (provider !== "microsoft" && provider !== "google") return back("error=provider");
  const params = request.nextUrl.searchParams;
  if (params.get("error")) return back("error=denied");
  const code = params.get("code");
  const state = params.get("state") ?? "";
  const cookie = request.cookies.get("oauth_state")?.value ?? "";
  if (!code || !cookie || !sameState(cookie, `${provider}.${state}`)) return back("error=state");

  try {
    const account = await connectOAuthAccount(provider, code, user.id);
    await runSync(account.id, "manual", user.id).catch(() => undefined); // logged in sync_jobs
    return back(`connected=${provider}`);
  } catch (error) {
    console.error("[integrations] callback failed", error);
    return back("error=exchange");
  }
}
