"use client";

import { useEffect, useState } from "react";
import { Download, Share } from "lucide-react";
import { Button } from "@/components/ui/button";

// Not in the TS DOM lib yet.
type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

// Chrome / Android: real "Install" button. iOS Safari has no install API, so we show
// the manual "Share → Add to Home Screen" hint instead.
export function InstallPrompt() {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [isIos, setIsIos] = useState(false);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    // Reading browser-only APIs after mount; one batch of state updates.
    const standalone = window.matchMedia("(display-mode: standalone)").matches;
    const ios = /iPad|iPhone|iPod/.test(navigator.userAgent);
    /* eslint-disable react-hooks/set-state-in-effect */
    setInstalled(standalone);
    setIsIos(ios);
    /* eslint-enable react-hooks/set-state-in-effect */
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  if (installed) return null;

  if (deferred) {
    return (
      <Button
        variant="outline"
        onClick={async () => {
          await deferred.prompt();
          await deferred.userChoice;
          setDeferred(null);
        }}
      >
        <Download /> Cài đặt ứng dụng
      </Button>
    );
  }

  if (isIos) {
    return (
      <p className="text-muted-foreground flex items-center gap-1 text-sm">
        Cài lên iPhone: bấm <Share className="size-4" aria-label="Chia sẻ" /> rồi chọn “Thêm vào MH chính”.
      </p>
    );
  }

  return null;
}
