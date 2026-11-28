"use client";
import { authClient } from "@/lib/auth-client";
import { useRouter } from "next/navigation";

export function SignOutButton() {
  const router = useRouter();
  return <button className="btn-text" style={{ color: "#d4d9e7", marginTop: 8 }} onClick={() => authClient.signOut({ fetchOptions: { onSuccess: () => router.push("/login") } })}>Đăng xuất</button>;
}
