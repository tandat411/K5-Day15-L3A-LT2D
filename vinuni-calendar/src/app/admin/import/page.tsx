import { AppShell } from "@/components/app-shell";
import { CsvImportPanel } from "@/components/csv-import-panel";
import { requireRole } from "@/lib/rbac";
import { db } from "@/lib/db";

export default async function ImportPage() {
  await requireRole("staff");
  const imports = await db.csvImport.findMany({ orderBy: { createdAt: "desc" }, take: 12, include: { uploadedBy: true } });
  return <AppShell current="/admin/import"><div className="page-heading"><div><div className="eyebrow">Quản trị dữ liệu</div><h1 className="page-title">Nhập lịch từ CSV</h1><p className="page-subtitle">Kiểm tra từng dòng trước khi thêm sự kiện vào lịch chung.</p></div></div><section className="surface" style={{ padding: 18, maxWidth: 850 }}><CsvImportPanel /></section>
    <section style={{ marginTop: 20 }}><div className="surface-head" style={{ padding: "8px 0 12px", border: 0 }}><div><h2 className="surface-title">Lịch sử nhập</h2><p className="surface-note">Các lần xem trước và nhập gần đây</p></div></div><div className="surface table-wrap"><table className="data-table"><thead><tr><th>File</th><th>Người nhập</th><th>Ngày</th><th>Dòng</th><th>Thành công</th><th>Lỗi</th><th>Trạng thái</th><th></th></tr></thead><tbody>{imports.map((run) => <tr key={run.id}><td>{run.originalName}</td><td>{run.uploadedBy.name}</td><td>{new Intl.DateTimeFormat("vi-VN", { dateStyle: "medium", timeStyle: "short" }).format(run.createdAt)}</td><td>{run.totalRows}</td><td>{run.successRows}</td><td>{run.errorRows}</td><td><span className={`status-badge ${run.status.startsWith("completed") ? "ready" : "pending"}`}>{run.status}</span></td><td>{run.errorRows > 0 && <a className="btn-text" href={`/api/admin/imports/${run.id}/errors`}>Tải CSV lỗi</a>}</td></tr>)}</tbody></table>{imports.length === 0 && <div className="empty-state">Chưa có lần nhập dữ liệu nào.</div>}</div></section>
  </AppShell>;
}
