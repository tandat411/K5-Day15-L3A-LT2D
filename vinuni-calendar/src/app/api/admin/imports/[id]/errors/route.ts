import { NextResponse } from "next/server";
import { requireRole } from "@/lib/rbac";
import { db } from "@/lib/db";

function cell(value: string) {
  const safe = /^[=+@\-]/.test(value) ? `'${value}` : value;
  return `"${safe.replaceAll('"', '""')}"`;
}

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  await requireRole("staff");
  const { id } = await context.params;
  const run = await db.csvImport.findUnique({ where: { id }, include: { errors: { orderBy: { rowNumber: "asc" } } } });
  if (!run) return NextResponse.json({ error: "Không tìm thấy lượt nhập." }, { status: 404 });
  const csv = ["row,field,error", ...run.errors.map((error) => [error.rowNumber, error.field ?? "", error.message].map((part) => cell(String(part))).join(","))].join("\r\n");
  return new Response(`\uFEFF${csv}`, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="import-errors-${id}.csv"`, "Cache-Control": "no-store" } });
}
