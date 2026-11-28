"use client";
import { useState } from "react";
import { commitCsv, previewCsv, type PreviewResult } from "@/app/admin/import/actions";

export function CsvImportPanel() {
  const [preview, setPreview] = useState<PreviewResult | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(formData: FormData) { setBusy(true); setMessage(""); const result = await previewCsv(formData); setPreview(result); setBusy(false); }
  async function commit() { if (!preview?.importId) return; setBusy(true); const result = await commitCsv(preview.importId); setMessage(result.message); setBusy(false); setPreview(null); }
  return <div style={{ display: "grid", gap: 16 }}>
    <form action={submit} className="dropzone"><strong>Tải lên lịch từ CSV</strong><span>UTF-8 · tối đa 5 MB và 1.000 dòng. File sẽ được lưu riêng để nhập lại an toàn.</span><input className="file-input" name="file" type="file" accept=".csv,text/csv" required aria-label="Chọn tệp CSV" /><div style={{ marginTop: 14 }}><button className="btn btn-primary" disabled={busy}>{busy ? "Đang kiểm tra…" : "Xem trước và kiểm tra"}</button></div></form>
    <div className="notice">Cột yêu cầu: <code>title, type, starts_at, ends_at</code>. Cột tùy chọn: <code>timezone, location, course_code, assignee_email, visibility</code>. Ngày giờ ISO 8601 phải có múi giờ, ví dụ <code>2026-12-01T09:00:00+07:00</code>.</div>
    {preview && <section className="surface" style={{ padding: 16 }}><h2 className="surface-title">Kết quả xem trước</h2><p className="surface-note">{preview.total} dòng · {preview.valid} hợp lệ · {preview.invalid} lỗi</p>{preview.message && <p className="form-error">{preview.message}</p>}{preview.errors.length > 0 && <div className="table-wrap" style={{ marginTop: 12 }}><table className="data-table"><thead><tr><th>Dòng</th><th>Lý do</th></tr></thead><tbody>{preview.errors.map((error, i) => <tr key={`${error.rowNumber}-${i}`}><td>{error.rowNumber}</td><td>{error.message}</td></tr>)}</tbody></table></div>}<div className="form-actions"><button type="button" className="btn btn-secondary" onClick={() => setPreview(null)}>Hủy</button>{preview.importId && preview.valid > 0 && <button type="button" className="btn btn-primary" disabled={busy} onClick={commit}>Nhập {preview.valid} dòng hợp lệ</button>}</div></section>}
    {message && <div className="notice success-notice" role="status">{message}</div>}
  </div>;
}
