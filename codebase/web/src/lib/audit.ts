// Audit log writer. Failures are logged but never break the user's action.
import "server-only";
import { db, schema } from "@/db";

export type AuditEntry = {
  actorUserId: string | null;
  action: string; // "auth.login" | "role.grant" | "role.revoke" | "event.create" | "csv.import" | "file.upload" ...
  entityType?: string;
  entityId?: string;
  metadata?: Record<string, unknown>;
  ipAddress?: string | null;
};

export async function writeAudit(entry: AuditEntry): Promise<void> {
  try {
    await db.insert(schema.auditLogs).values({
      actorUserId: entry.actorUserId,
      action: entry.action,
      entityType: entry.entityType,
      entityId: entry.entityId,
      metadata: entry.metadata,
      ipAddress: entry.ipAddress ?? null,
    });
  } catch (error) {
    console.error("[audit] could not write audit log", entry.action, error);
  }
}
