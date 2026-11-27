// Workshop registration against the database. Each call locks the workshop row
// (SELECT … FOR UPDATE) for the whole transaction, so concurrent clicks cannot overbook.
// Used by the Server Actions and by the integration test (scripts/integration-check.ts).
import "server-only";
import { and, asc, count, eq, inArray, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { decideRegistration, seatsToPromote } from "@/lib/registration";

export type RegistrationOutcome = { ok: boolean; message: string; status?: "registered" | "waitlisted" | "cancelled" };

const r = schema.workshopRegistrations;

export async function registerForWorkshop(
  userId: string,
  workshopId: string,
  now = new Date(),
): Promise<RegistrationOutcome> {
  return db.transaction(async (tx) => {
    const [wk] = await tx
      .select({
        id: schema.workshops.id,
        capacity: schema.workshops.capacity,
        registrationOpen: schema.workshops.registrationOpen,
        registrationDeadline: schema.workshops.registrationDeadline,
        startsAt: schema.events.startsAt,
      })
      .from(schema.workshops)
      .innerJoin(schema.events, eq(schema.workshops.eventId, schema.events.id))
      .where(
        and(eq(schema.workshops.id, workshopId), isNull(schema.workshops.deletedAt), isNull(schema.events.deletedAt)),
      )
      .for("update", { of: schema.workshops });
    if (!wk) return { ok: false, message: "Workshop không tồn tại" };

    const [mine] = await tx
      .select()
      .from(r)
      .where(and(eq(r.workshopId, wk.id), eq(r.userId, userId)));
    if (mine && mine.status !== "cancelled") {
      return {
        ok: true,
        status: mine.status,
        message: mine.status === "registered" ? "Bạn đã đăng ký rồi" : "Bạn đang trong hàng chờ",
      };
    }

    const [{ n }] = await tx
      .select({ n: count() })
      .from(r)
      .where(and(eq(r.workshopId, wk.id), eq(r.status, "registered")));
    const decision = decideRegistration({
      registrationOpen: wk.registrationOpen,
      deadline: wk.registrationDeadline,
      eventStartsAt: wk.startsAt,
      capacity: wk.capacity,
      registeredCount: n,
      now,
    });
    if (!decision.ok) return { ok: false, message: decision.reason };

    if (mine) {
      // Re-registering after a cancel goes to the back of the queue.
      await tx.update(r).set({ status: decision.status, createdAt: now }).where(eq(r.id, mine.id));
    } else {
      await tx.insert(r).values({ workshopId: wk.id, userId, status: decision.status });
    }
    return {
      ok: true,
      status: decision.status,
      message: decision.status === "registered" ? "Đăng ký thành công" : "Đã hết chỗ — bạn được xếp vào hàng chờ",
    };
  });
}

export async function cancelWorkshopRegistration(userId: string, workshopId: string): Promise<RegistrationOutcome> {
  return db.transaction(async (tx) => {
    const [wk] = await tx
      .select({ id: schema.workshops.id, capacity: schema.workshops.capacity })
      .from(schema.workshops)
      .where(eq(schema.workshops.id, workshopId))
      .for("update");
    if (!wk) return { ok: false, message: "Workshop không tồn tại" };

    const [mine] = await tx
      .select()
      .from(r)
      .where(and(eq(r.workshopId, wk.id), eq(r.userId, userId)));
    if (!mine || mine.status === "cancelled") return { ok: false, message: "Bạn chưa đăng ký workshop này" };
    await tx.update(r).set({ status: "cancelled" }).where(eq(r.id, mine.id));

    if (mine.status === "registered") {
      const [{ n }] = await tx
        .select({ n: count() })
        .from(r)
        .where(and(eq(r.workshopId, wk.id), eq(r.status, "registered")));
      const waiting = await tx
        .select({ id: r.id })
        .from(r)
        .where(and(eq(r.workshopId, wk.id), eq(r.status, "waitlisted")))
        .orderBy(asc(r.createdAt));
      const promote = waiting.slice(0, seatsToPromote(wk.capacity, n, waiting.length));
      if (promote.length) {
        await tx
          .update(r)
          .set({ status: "registered" })
          .where(
            inArray(
              r.id,
              promote.map((p) => p.id),
            ),
          );
      }
    }
    return { ok: true, status: "cancelled", message: "Đã huỷ đăng ký" };
  });
}
