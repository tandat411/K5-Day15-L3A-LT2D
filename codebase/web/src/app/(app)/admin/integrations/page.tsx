import type { Metadata } from "next";
import { desc, eq, ne } from "drizzle-orm";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { db, schema } from "@/db";
import { formatVnDateTime } from "@/lib/datetime";
import { filterOptions } from "@/lib/events";
import { PROVIDER_LABEL, PROVIDERS, SCOPES } from "@/lib/integrations/providers";
import { providerConfigured } from "@/lib/integrations/sync";
import { requirePagePermission } from "@/lib/session";
import { ConnectDiscordButton, DisconnectButton, SettingsForm, SyncNowButton } from "./integration-controls";

export const metadata: Metadata = { title: "Tích hợp" };

const MESSAGES: Record<string, string> = {
  "connected=microsoft": "Đã kết nối Outlook và đồng bộ lần đầu.",
  "connected=google": "Đã kết nối Google Calendar và đồng bộ lần đầu.",
  "error=state": "Phiên kết nối không hợp lệ hoặc đã hết hạn (state không khớp). Thử lại.",
  "error=denied": "Bạn đã từ chối cấp quyền.",
  "error=exchange": "Không đổi được mã lấy token. Kiểm tra client id / secret / redirect URI.",
  "error=not_configured": "Chưa cấu hình biến môi trường cho nhà cung cấp này.",
};
const STATUS: Record<string, { label: string; tone: "secondary" | "destructive" | "outline" }> = {
  active: { label: "Đang hoạt động", tone: "secondary" },
  expired: { label: "Token hết hạn — kết nối lại", tone: "destructive" },
  error: { label: "Lỗi lần đồng bộ gần nhất", tone: "destructive" },
  revoked: { label: "Đã ngắt", tone: "outline" },
};
const ENV_HINT = {
  microsoft: "MICROSOFT_CLIENT_ID, MICROSOFT_CLIENT_SECRET, MICROSOFT_TENANT_ID, INTEGRATION_TOKEN_KEY",
  google: "GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, INTEGRATION_TOKEN_KEY",
  discord: "DISCORD_BOT_TOKEN, DISCORD_GUILD_ID",
};

export default async function IntegrationsPage({ searchParams }: PageProps<"/admin/integrations">) {
  await requirePagePermission("integration:manage");
  const params = await searchParams;
  const flash = Object.entries(params)
    .map(([k, v]) => MESSAGES[`${k}=${v}`])
    .find(Boolean);

  const [accounts, jobs, { types }] = await Promise.all([
    db
      .select({
        id: schema.integrationAccounts.id,
        provider: schema.integrationAccounts.provider,
        providerAccountId: schema.integrationAccounts.providerAccountId,
        status: schema.integrationAccounts.status,
        lastSyncedAt: schema.integrationAccounts.lastSyncedAt,
        defaultEventType: schema.integrationAccounts.defaultEventType,
        defaultVisibility: schema.integrationAccounts.defaultVisibility,
        connectedBy: schema.users.name,
      })
      .from(schema.integrationAccounts)
      .innerJoin(schema.users, eq(schema.integrationAccounts.userId, schema.users.id))
      .where(ne(schema.integrationAccounts.status, "revoked")),
    db.select().from(schema.syncJobs).orderBy(desc(schema.syncJobs.createdAt)).limit(20),
    filterOptions(),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-primary text-2xl font-semibold">Tích hợp</h1>
        <p className="text-muted-foreground text-sm">
          Database của app là nguồn chính. Sự kiện kéo về từ Outlook / Google / Discord chỉ đọc trong app (sửa ở nguồn).
          Đồng bộ tự động mỗi 30 phút khi worker chạy.
        </p>
      </div>
      {flash && (
        <Alert variant={flash.startsWith("Đã") ? "default" : "destructive"}>
          <AlertDescription>{flash}</AlertDescription>
        </Alert>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        {PROVIDERS.map((p) => {
          const configured = providerConfigured(p);
          const mine = accounts.filter((a) => a.provider === p);
          return (
            <Card key={p}>
              <CardHeader>
                <CardTitle className="text-base">{PROVIDER_LABEL[p]}</CardTitle>
                <CardDescription>
                  {p === "discord"
                    ? "Bot chỉ đọc scheduled events của server, không đọc tin nhắn."
                    : `Scope: ${SCOPES[p].join(", ")}`}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                {!configured && (
                  <p className="bg-warning text-warning-foreground rounded-lg px-3 py-2 text-xs">
                    Chưa cấu hình. Thêm vào .env: {ENV_HINT[p]}
                  </p>
                )}
                {mine.length === 0 && configured && <p className="text-muted-foreground">Chưa kết nối.</p>}
                {mine.map((a) => (
                  <div key={a.id} className="space-y-2 rounded-lg border p-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={STATUS[a.status].tone}>{STATUS[a.status].label}</Badge>
                      <span className="text-muted-foreground text-xs">bởi {a.connectedBy}</span>
                    </div>
                    <p className="text-muted-foreground text-xs">
                      Lần đồng bộ cuối: {a.lastSyncedAt ? formatVnDateTime(a.lastSyncedAt) : "chưa có"}
                    </p>
                    <SettingsForm
                      accountId={a.id}
                      type={a.defaultEventType}
                      visibility={a.defaultVisibility}
                      types={types}
                    />
                    <div className="flex flex-wrap gap-2">
                      {configured && <SyncNowButton accountId={a.id} />}
                      <DisconnectButton accountId={a.id} />
                    </div>
                  </div>
                ))}
                {p === "discord" ? (
                  <ConnectDiscordButton disabled={!configured} />
                ) : (
                  configured && (
                    <a href={`/api/integrations/${p}/connect`} className={buttonVariants({ size: "sm" })}>
                      {mine.length ? "Kết nối lại / thêm tài khoản" : "Kết nối qua OAuth"}
                    </a>
                  )
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      <section className="space-y-2">
        <h2 className="font-semibold">Lịch sử đồng bộ</h2>
        {jobs.length === 0 ? (
          <p className="text-muted-foreground rounded-lg border border-dashed p-8 text-center text-sm">
            Chưa có lần đồng bộ nào.
          </p>
        ) : (
          <div className="bg-card overflow-x-auto rounded-xl border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Lúc</TableHead>
                  <TableHead>Nguồn</TableHead>
                  <TableHead>Kích hoạt</TableHead>
                  <TableHead>Trạng thái</TableHead>
                  <TableHead>Tạo · Cập nhật · Bỏ qua</TableHead>
                  <TableHead>Lỗi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {jobs.map((j) => (
                  <TableRow key={j.id}>
                    <TableCell className="text-xs">{formatVnDateTime(j.createdAt)}</TableCell>
                    <TableCell>{j.provider}</TableCell>
                    <TableCell>{j.trigger === "manual" ? "Bằng tay" : "Định kỳ"}</TableCell>
                    <TableCell>
                      <Badge variant={j.status === "failed" ? "destructive" : "secondary"}>{j.status}</Badge>
                    </TableCell>
                    <TableCell className="text-xs">
                      {j.createdCount} · {j.updatedCount} · {j.skippedCount}
                    </TableCell>
                    <TableCell className="max-w-64 truncate text-xs">{j.errorMessage ?? "—"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </section>
    </div>
  );
}
