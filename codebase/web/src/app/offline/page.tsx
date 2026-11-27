import type { Metadata } from "next";
import { WifiOff } from "lucide-react";

export const metadata: Metadata = { title: "Mất kết nối" };

// Cached by the service worker; shown when a page navigation fails offline.
export default function OfflinePage() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
      <WifiOff className="text-muted-foreground size-10" aria-hidden />
      <h1 className="text-primary text-xl font-semibold">Bạn đang offline</h1>
      <p className="text-muted-foreground max-w-sm">
        Lịch cá nhân không được lưu trên máy để bảo vệ dữ liệu. Kết nối mạng rồi tải lại trang.
      </p>
    </main>
  );
}
