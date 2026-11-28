"use client";
import { useState } from "react";
import { savePushToken } from "@/app/settings/notifications/push-actions";

export function PushSetup() {
  const [message, setMessage] = useState(""); const [busy, setBusy] = useState(false);
  async function enable() {
    setBusy(true); setMessage("");
    try {
      const config = { apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY, authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN, projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID, messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_SENDER_ID, appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID };
      if (Object.values(config).some((value) => !value) || !process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY) throw new Error("FCM chưa được cấu hình cho môi trường này.");
      const [{ initializeApp, getApps }, { getMessaging, getToken, isSupported }] = await Promise.all([import("firebase/app"), import("firebase/messaging")]);
      if (!(await isSupported())) throw new Error("Trình duyệt này chưa hỗ trợ web push.");
      const permission = await Notification.requestPermission();
      if (permission !== "granted") throw new Error("Bạn chưa cấp quyền gửi thông báo.");
      const app = getApps()[0] ?? initializeApp(config);
      const messaging = getMessaging(app);
      const registration = await navigator.serviceWorker.ready;
      const token = await getToken(messaging, { vapidKey: process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY, serviceWorkerRegistration: registration });
      if (!token) throw new Error("Không tạo được token thiết bị.");
      const result = await savePushToken(token);
      if (!result.ok) throw new Error("Không lưu được đăng ký thiết bị.");
      setMessage("Thiết bị đã đăng ký nhận thông báo.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Không thể bật thông báo."); }
    setBusy(false);
  }
  return <div><h2 className="surface-title">Thông báo đẩy</h2><p className="surface-note" style={{ marginBottom: 12 }}>Thông báo chỉ được gửi sau khi bạn chủ động cấp quyền. Cần cấu hình Firebase Cloud Messaging trong môi trường triển khai.</p><button className="btn btn-secondary" onClick={enable} disabled={busy}>{busy ? "Đang cấu hình…" : "Đăng ký thiết bị này"}</button>{message && <p className="form-help" role="status" style={{ marginTop: 9 }}>{message}</p>}</div>;
}
