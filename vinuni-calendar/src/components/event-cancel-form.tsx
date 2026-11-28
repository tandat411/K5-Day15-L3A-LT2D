"use client";
import { cancelEvent } from "@/app/events/actions";

export function EventCancelForm({ eventId }: { eventId: string }) {
  return <form action={cancelEvent} onSubmit={(event) => { if (!window.confirm("Hủy hoạt động này? Lịch sẽ được đánh dấu đã hủy và ghi vào nhật ký.")) event.preventDefault(); }} style={{ marginTop: 22, paddingTop: 18, borderTop: "1px solid var(--line)" }}><input type="hidden" name="eventId" value={eventId} /><button className="btn btn-danger">Hủy hoạt động</button><p className="form-help" style={{ marginTop: 7 }}>Thao tác được ghi vào nhật ký quản trị.</p></form>;
}
