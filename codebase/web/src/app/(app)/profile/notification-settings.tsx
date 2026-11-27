"use client";

import { useEffect, useState, useTransition } from "react";
import { BellOff, BellRing, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { REMINDER_OFFSETS, offsetLabel, type Prefs } from "@/lib/reminders";
import { removeSubscription, savePreferences, saveSubscription, sendTestToMe } from "./actions";

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};
const VAPID_KEY = process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY;
const TOKEN_KEY = "vinuni-fcm-token";

type State = "loading" | "unsupported" | "not-configured" | "default" | "denied" | "on" | "off";

async function firebaseMessaging() {
  const { getApps, initializeApp } = await import("firebase/app");
  const { getMessaging, isSupported } = await import("firebase/messaging");
  if (!(await isSupported())) return null;
  const app = getApps()[0] ?? initializeApp(firebaseConfig);
  return getMessaging(app);
}

export function NotificationToggle() {
  const [state, setState] = useState<State>("loading");
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    const supported = "Notification" in window && "serviceWorker" in navigator && "PushManager" in window;
    const configured = !!(firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.appId && VAPID_KEY);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reading browser-only state after mount
    setState(
      !supported
        ? "unsupported"
        : !configured
          ? "not-configured"
          : Notification.permission === "denied"
            ? "denied"
            : Notification.permission === "default"
              ? "default"
              : localStorage.getItem(TOKEN_KEY)
                ? "on"
                : "off",
    );
  }, []);

  const enable = () =>
    startTransition(async () => {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setState(permission === "denied" ? "denied" : "default");
        return;
      }
      try {
        const registration = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
        const messaging = await firebaseMessaging();
        if (!messaging) return setState("unsupported");
        const { getToken } = await import("firebase/messaging");
        const token = await getToken(messaging, { vapidKey: VAPID_KEY, serviceWorkerRegistration: registration });
        const r = await saveSubscription(token);
        if (!r.ok) throw new Error(r.message);
        localStorage.setItem(TOKEN_KEY, token);
        setState("on");
        toast.success(r.message);
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Không bật được thông báo");
      }
    });

  const disable = () =>
    startTransition(async () => {
      const token = localStorage.getItem(TOKEN_KEY);
      try {
        const messaging = await firebaseMessaging();
        if (messaging) await (await import("firebase/messaging")).deleteToken(messaging);
      } catch {
        // the token may already be gone at FCM; still remove it on our side
      }
      if (token) await removeSubscription(token);
      localStorage.removeItem(TOKEN_KEY);
      setState("off");
      toast.success("Đã tắt thông báo trên thiết bị này");
    });

  if (state === "loading") return <p className="text-muted-foreground text-sm">Đang kiểm tra trình duyệt…</p>;
  if (state === "unsupported")
    return (
      <p className="bg-warning text-warning-foreground rounded-lg px-3 py-2 text-sm">
        Trình duyệt này chưa hỗ trợ thông báo đẩy. Trên iPhone: dùng iOS 16.4 trở lên, “Thêm vào MH chính” rồi mở app từ
        màn hình chính.
      </p>
    );
  if (state === "not-configured")
    return (
      <p className="text-muted-foreground text-sm">Admin chưa cấu hình Firebase nên chưa bật được thông báo đẩy.</p>
    );
  if (state === "denied")
    return (
      <p className="bg-warning text-warning-foreground rounded-lg px-3 py-2 text-sm">
        Bạn đã chặn thông báo. Bật lại: bấm biểu tượng ổ khoá cạnh địa chỉ trang → Thông báo → Cho phép, rồi tải lại
        trang.
      </p>
    );
  return (
    <div className="flex flex-wrap items-center gap-2">
      {state === "on" ? (
        <>
          <span className="text-success-foreground flex items-center gap-1 text-sm">
            <BellRing className="size-4" /> Đang bật trên thiết bị này
          </span>
          <Button size="sm" variant="outline" disabled={pending} onClick={disable}>
            <BellOff /> Tắt
          </Button>
          <Button
            size="sm"
            variant="ghost"
            disabled={pending}
            onClick={() =>
              startTransition(async () => {
                const r = await sendTestToMe();
                if (r.ok) toast.success(r.message);
                else toast.error(r.message);
              })
            }
          >
            Gửi thử
          </Button>
        </>
      ) : (
        <Button size="sm" disabled={pending} onClick={enable}>
          {pending ? <Loader2 className="animate-spin" /> : <BellRing />} Bật thông báo trên thiết bị này
        </Button>
      )}
    </div>
  );
}

export function PreferencesForm({ prefs }: { prefs: Prefs }) {
  const [pending, startTransition] = useTransition();
  const types = [
    ["classReminder", "Lớp học & lịch dạy"],
    ["mentorDuty", "Mentor duty"],
    ["workshop", "Workshop đã đăng ký"],
    ["officeHour", "Office hour"],
  ] as const;
  return (
    <form
      className="space-y-3 text-sm"
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(async () => {
          const r = await savePreferences(null, data);
          if (r.ok) toast.success(r.message);
          else toast.error(r.message);
        });
      }}
    >
      <fieldset className="space-y-1">
        <legend className="font-medium">Nhắc cho</legend>
        {types.map(([key, label]) => (
          <label key={key} className="flex items-center gap-2">
            <input type="checkbox" name={key} defaultChecked={prefs[key]} /> {label}
          </label>
        ))}
      </fieldset>
      <fieldset className="space-y-1">
        <legend className="font-medium">Nhắc trước</legend>
        <div className="flex flex-wrap gap-3">
          {REMINDER_OFFSETS.map((m) => (
            <label key={m} className="flex items-center gap-2">
              <input
                type="checkbox"
                name="remindBeforeMinutes"
                value={m}
                defaultChecked={prefs.remindBeforeMinutes.includes(m)}
              />
              {offsetLabel(m)}
            </label>
          ))}
        </div>
      </fieldset>
      <Button type="submit" size="sm" variant="outline" disabled={pending}>
        {pending && <Loader2 className="animate-spin" />} Lưu
      </Button>
    </form>
  );
}
