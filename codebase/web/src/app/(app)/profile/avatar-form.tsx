"use client";

import { useRef, useState, useTransition } from "react";
import { Camera, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/user-avatar";
import { removeAvatar, updateAvatar } from "./actions";

const TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_BYTES = 5 * 1024 * 1024; // the server checks again (type by magic bytes, size)

export function AvatarForm({ name, image }: { name: string; image: string | null }) {
  const [pending, startTransition] = useTransition();
  const [preview, setPreview] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // picking the same file again still triggers onChange
    if (!file) return;
    if (!TYPES.includes(file.type)) return void toast.error("Chỉ nhận ảnh JPG, PNG hoặc WebP");
    if (file.size > MAX_BYTES) return void toast.error("Ảnh lớn hơn 5 MB");

    const url = URL.createObjectURL(file);
    setPreview(url);
    const data = new FormData();
    data.set("avatar", file);
    startTransition(async () => {
      const r = await updateAvatar(data);
      if (r.ok) toast.success(r.message);
      else toast.error(r.message);
      setPreview(null);
      URL.revokeObjectURL(url);
    });
  }

  function onRemove() {
    setConfirming(false);
    startTransition(async () => {
      const r = await removeAvatar();
      if (r.ok) toast.success(r.message);
      else toast.error(r.message);
    });
  }

  return (
    <div className="flex flex-col items-center gap-3 sm:flex-row sm:items-center sm:gap-5">
      <div className="relative">
        <UserAvatar name={name} image={preview ?? image} size="xl" className="ring-card shadow-md ring-4" />
        {pending && (
          <span className="absolute inset-0 flex items-center justify-center rounded-full bg-black/40">
            <Loader2 className="size-6 animate-spin text-white" aria-label="Đang lưu" />
          </span>
        )}
        <button
          type="button"
          onClick={() => input.current?.click()}
          disabled={pending}
          aria-label="Đổi ảnh đại diện"
          className="bg-card text-primary hover:bg-muted focus-visible:ring-ring/50 absolute right-0 bottom-0 flex size-8 items-center justify-center rounded-full border shadow-sm focus-visible:ring-3 focus-visible:outline-none"
        >
          <Camera className="size-4" />
        </button>
      </div>

      <div className="space-y-2 text-center sm:text-left">
        <div className="flex flex-wrap justify-center gap-2 sm:justify-start">
          <Button size="sm" variant="outline" disabled={pending} onClick={() => input.current?.click()}>
            <Camera /> {image ? "Đổi ảnh" : "Tải ảnh lên"}
          </Button>
          {image &&
            (confirming ? (
              <span className="flex items-center gap-1">
                <Button size="sm" variant="destructive" disabled={pending} onClick={onRemove}>
                  Xoá ảnh này
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setConfirming(false)}>
                  Huỷ
                </Button>
              </span>
            ) : (
              <Button size="sm" variant="ghost" disabled={pending} onClick={() => setConfirming(true)}>
                <Trash2 /> Xoá ảnh
              </Button>
            ))}
        </div>
        <p className="text-muted-foreground text-xs">JPG, PNG hoặc WebP, tối đa 5 MB. Nên dùng ảnh vuông.</p>
      </div>

      <input ref={input} type="file" accept={TYPES.join(",")} className="hidden" onChange={onPick} />
    </div>
  );
}
