"use client";
import { useState, useTransition } from "react";
import { registerWorkshop } from "@/app/workshops/actions";

export function WorkshopRegisterButton({ workshopId }: { workshopId: string }) {
  const [message, setMessage] = useState(""); const [registered, setRegistered] = useState(false); const [pending, startTransition] = useTransition();
  return <div style={{ marginTop: 15 }}><button className="btn btn-primary" disabled={pending || registered} onClick={() => startTransition(async () => { const result = await registerWorkshop(workshopId); setMessage(result.message); setRegistered(result.ok); })}>{pending ? "Đang đăng ký…" : registered ? "Đã đăng ký" : "Đăng ký tham gia"}</button>{message && <p className={registered ? "form-help" : "form-error"} role="status" style={{ marginTop: 7 }}>{message}</p>}</div>;
}
