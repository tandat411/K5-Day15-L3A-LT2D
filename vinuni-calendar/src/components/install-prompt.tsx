"use client";
import { useEffect, useState } from "react";

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };
export function InstallPrompt() {
  const [event, setEvent] = useState<InstallEvent | null>(null);
  const [ios, setIos] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  useEffect(() => {
    const handler = (e: Event) => { e.preventDefault(); setEvent(e as InstallEvent); };
    window.addEventListener("beforeinstallprompt", handler);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setIos(/iPhone|iPad|iPod/.test(navigator.userAgent) && !("standalone" in navigator && (navigator as Navigator & { standalone?: boolean }).standalone));
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/service-worker.js").catch(() => undefined);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);
  if (!event && !ios || dismissed) return null;
  if (ios && !event) return <aside className="install-banner" aria-label="Cài ứng dụng"><strong>Thêm VinUni Campus vào màn hình chính</strong><p>Trong Safari, mở Chia sẻ rồi chọn “Thêm vào màn hình chính”.</p><div className="install-row"><button className="btn btn-secondary" onClick={() => setDismissed(true)}>Đã hiểu</button></div></aside>;
  const installEvent = event;
  if (!installEvent) return null;
  return <aside className="install-banner" aria-label="Cài ứng dụng"><strong>Cài VinUni Campus</strong><p>Thêm ứng dụng vào màn hình chính để mở lịch nhanh hơn.</p><div className="install-row"><button className="btn btn-secondary" onClick={() => setEvent(null)}>Để sau</button><button className="btn btn-primary" onClick={async () => { await installEvent.prompt(); await installEvent.userChoice; setEvent(null); }}>Cài đặt</button></div></aside>;
}
