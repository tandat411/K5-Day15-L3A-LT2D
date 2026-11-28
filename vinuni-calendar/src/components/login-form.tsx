"use client";
import { FormEvent, useState } from "react";
import { authClient } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useRouter } from "next/navigation";

const demos = ["student@vinuni.edu.vn", "lecturer@vinuni.edu.vn", "mentor@vinuni.edu.vn", "admin@vinuni.edu.vn"];
export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault(); setError(""); setLoading(true);
    const result = await authClient.signIn.email({ email, password });
    setLoading(false);
    if (result.error) setError("Không đăng nhập được. Kiểm tra email và mật khẩu rồi thử lại.");
    else router.push("/dashboard");
  }
  return <>
    <form className="login-form" onSubmit={submit}>
      <label className="form-field"><span className="form-label">Email</span><Input type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="ten@vinuni.edu.vn" /></label>
      <label className="form-field"><span className="form-label">Mật khẩu</span><Input type="password" autoComplete="current-password" required minLength={10} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Nhập mật khẩu" /></label>
      {error && <p className="form-error" role="alert">{error}</p>}
      <Button type="submit" variant="primary" className="btn-primary" style={{ width: "100%" }} disabled={loading}>{loading ? "Đang xác thực…" : "Đăng nhập"}</Button>
    </form>
    <div className="demo-accounts"><p>Tài khoản demo local · mật khẩu `Vinuni-demo-2026`</p>{demos.map((demo) => <button key={demo} onClick={() => setEmail(demo)}>{demo}</button>)}</div>
  </>;
}
