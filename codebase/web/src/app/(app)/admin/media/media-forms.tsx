"use client";

import { useRef, useState, useTransition } from "react";
import { Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { deleteMedia, uploadMedia } from "./actions";

const selectClass = "border-input bg-background h-8 w-full rounded-lg border px-2 text-sm";

export function UploadMediaForm({
  kind,
  label,
  targets,
}: {
  kind: "course_image" | "mentor_avatar";
  label: string;
  targets: { id: string; label: string }[];
}) {
  const [pending, startTransition] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);
  return (
    <form
      ref={formRef}
      className="space-y-2"
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(async () => {
          const r = await uploadMedia(null, data);
          if (r.ok) {
            toast.success(r.message);
            formRef.current?.reset();
          } else toast.error(r.message);
        });
      }}
    >
      <input type="hidden" name="kind" value={kind} />
      <Label htmlFor={`${kind}-target`}>{label}</Label>
      {targets.length === 0 ? (
        <p className="text-muted-foreground text-sm">Chưa có dữ liệu để gắn ảnh.</p>
      ) : (
        <>
          <select id={`${kind}-target`} name="targetId" className={selectClass} required>
            {targets.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
          <Input name="image" type="file" accept="image/jpeg,image/png,image/webp" required aria-label="Chọn ảnh" />
          <Button type="submit" size="sm" disabled={pending}>
            {pending && <Loader2 className="animate-spin" />} Tải lên
          </Button>
        </>
      )}
    </form>
  );
}

export function DeleteMediaButton({ id }: { id: string }) {
  const [pending, startTransition] = useTransition();
  const [confirming, setConfirming] = useState(false);
  if (!confirming) {
    return (
      <Button variant="ghost" size="icon-xs" aria-label="Xoá file" onClick={() => setConfirming(true)}>
        <Trash2 />
      </Button>
    );
  }
  return (
    <span className="flex gap-1">
      <Button
        variant="destructive"
        size="xs"
        disabled={pending}
        onClick={() => {
          const data = new FormData();
          data.set("id", id);
          startTransition(async () => {
            const r = await deleteMedia(null, data);
            if (r.ok) toast.success(r.message);
            else toast.error(r.message);
          });
        }}
      >
        Xoá?
      </Button>
      <Button variant="ghost" size="xs" onClick={() => setConfirming(false)}>
        Huỷ
      </Button>
    </span>
  );
}
