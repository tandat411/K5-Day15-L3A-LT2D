import { LoginForm } from "@/components/login-form";
import { getIdentity } from "@/lib/rbac";
import { redirect } from "next/navigation";

export default async function LoginPage() {
  if (await getIdentity()) redirect("/dashboard");
  return <main className="login-screen">
    <section className="login-brand-panel"><div className="login-wordmark">VINUNIVERSITY · CAMPUS</div><div className="login-copy"><h1>Mọi hoạt động,<br />một lịch rõ ràng.</h1><p>Lịch học, lịch dạy và các hoạt động được phân công — đồng bộ theo vai trò, luôn rõ thời gian và địa điểm.</p></div><div className="login-footer">Hệ thống lịch học và vận hành đào tạo · VinUniversity</div></section>
    <section className="login-form-panel"><div className="login-card"><p className="eyebrow">Chào mừng trở lại</p><h2>Đăng nhập</h2><p>Sử dụng email VinUniversity để tiếp tục.</p><LoginForm /></div></section>
  </main>;
}
