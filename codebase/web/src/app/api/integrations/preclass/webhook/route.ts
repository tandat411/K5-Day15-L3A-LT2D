// Gateway for pre-class lessons. preclass-online.com has no public API we know of, so anything that can
// send an HTTP POST (Make, Zapier, Google Apps Script, or preclass itself later) pushes lessons here.
//   POST /api/integrations/preclass/webhook
//   Auth: X-Preclass-Signature: sha256=<HMAC-SHA256(raw body, PRECLASS_WEBHOOK_SECRET)>
//         or Authorization: Bearer <PRECLASS_WEBHOOK_SECRET>
//   Body: { id, title, url?, content?, cohort? | cohorts?, levels?, available_at?, due_at? }  (see lesson-rules.ts)
// Same id again = update (only when something changed). Responds fast; AI notes run after the response.
import { after, NextResponse, type NextRequest } from "next/server";
import { writeAudit } from "@/lib/audit";
import { env } from "@/lib/env";
import { lessonPayload, verifyGateway } from "@/lib/lesson-rules";
import { enrichLesson, upsertLesson } from "@/lib/lessons";

export const dynamic = "force-dynamic";
const MAX_BYTES = 256 * 1024;

export async function POST(request: NextRequest) {
  const secret = env().PRECLASS_WEBHOOK_SECRET;
  if (!secret)
    return NextResponse.json({ ok: false, error: "Cổng chưa bật (PRECLASS_WEBHOOK_SECRET)" }, { status: 503 });
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BYTES)
    return NextResponse.json({ ok: false, error: "Nội dung quá lớn (tối đa 256 KB)" }, { status: 413 });
  const raw = await request.text();
  if (raw.length > MAX_BYTES)
    return NextResponse.json({ ok: false, error: "Nội dung quá lớn (tối đa 256 KB)" }, { status: 413 });
  const authed = verifyGateway(secret, raw, {
    signature: request.headers.get("x-preclass-signature"),
    authorization: request.headers.get("authorization"),
  });
  if (!authed) return NextResponse.json({ ok: false, error: "Sai chữ ký / mã bí mật" }, { status: 401 });

  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ ok: false, error: "Body phải là JSON" }, { status: 400 });
  }
  // One lesson or a list ({ lessons: [...] }) per call.
  const items = Array.isArray((body as { lessons?: unknown })?.lessons)
    ? (body as { lessons: unknown[] }).lessons
    : [body];
  if (items.length > 50) return NextResponse.json({ ok: false, error: "Tối đa 50 bài mỗi lần" }, { status: 400 });

  const results = [];
  for (const item of items) {
    const parsed = lessonPayload.safeParse(item);
    if (!parsed.success) {
      results.push({
        ok: false,
        id: (item as { id?: unknown })?.id ?? null,
        errors: parsed.error.issues.map((i) => `${i.path.join(".") || "body"}: ${i.message}`),
      });
      continue;
    }
    const r = await upsertLesson(parsed.data, "preclass", null);
    if (r.status !== "unchanged") after(() => enrichLesson(r.id).catch(() => undefined));
    results.push({ ok: true, id: parsed.data.externalId, lessonId: r.id, status: r.status });
  }
  await writeAudit({
    actorUserId: null,
    action: "lesson.webhook",
    entityType: "lesson",
    metadata: { results: results.map((r) => ({ id: r.id, ok: r.ok, status: "status" in r ? r.status : "error" })) },
    ipAddress: request.headers.get("x-forwarded-for"),
  });
  const failed = results.filter((r) => !r.ok).length;
  return NextResponse.json({ ok: failed === 0, results }, { status: failed === results.length ? 400 : 200 });
}
