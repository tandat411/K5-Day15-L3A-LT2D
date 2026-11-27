"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { commitCsv, previewCsv, uploadCsv, type ImportResult } from "./actions";

const selectClass = "border-input bg-background h-8 w-full rounded-lg border px-2 text-sm";

function useSubmit(action: (p: ImportResult | null, f: FormData) => Promise<ImportResult>) {
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<ImportResult | null>(null);
  const submit = (data: FormData) =>
    startTransition(async () => {
      const r = await action(null, data);
      setResult(r);
      if (r?.ok) toast.success(r.message);
    });
  return { pending, result, submit };
}

export function UploadForm({
  templates,
  defaultTemplate = "class_schedule",
}: {
  templates: { key: string; label: string }[];
  defaultTemplate?: string;
}) {
  const { pending, result, submit } = useSubmit(uploadCsv);
  return (
    <form
      className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
      onSubmit={(e) => {
        e.preventDefault();
        submit(new FormData(e.currentTarget));
      }}
    >
      <div className="space-y-1">
        <Label htmlFor="template">Loại dữ liệu</Label>
        <select id="template" name="template" className={selectClass} defaultValue={defaultTemplate}>
          {templates.map((t) => (
            <option key={t.key} value={t.key}>
              {t.label}
            </option>
          ))}
        </select>
      </div>
      <div className="space-y-1">
        <Label htmlFor="file">File Excel (.xlsx) hoặc CSV UTF-8, ≤ 10 MB</Label>
        <Input
          id="file"
          name="file"
          type="file"
          accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          required
        />
      </div>
      <Button type="submit" disabled={pending}>
        {pending && <Loader2 className="animate-spin" />} Tải lên
      </Button>
      {result && !result.ok && (
        <Alert variant="destructive" className="sm:col-span-3">
          <AlertDescription>{result.message}</AlertDescription>
        </Alert>
      )}
    </form>
  );
}

export function MappingForm(props: {
  id: string;
  headers: string[];
  fields: { key: string; label: string; required: boolean; current: string }[];
}) {
  const { pending, result, submit } = useSubmit(previewCsv);
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        submit(new FormData(e.currentTarget));
      }}
    >
      <input type="hidden" name="id" value={props.id} />
      <div className="grid gap-3 sm:grid-cols-2">
        {props.fields.map((f) => (
          <div key={f.key} className="space-y-1">
            <Label htmlFor={`map_${f.key}`}>
              {f.label} {f.required && <span className="text-brand-red">*</span>}
            </Label>
            <select id={`map_${f.key}`} name={`map_${f.key}`} defaultValue={f.current} className={selectClass}>
              <option value="">— không dùng —</option>
              {props.headers.map((h) => (
                <option key={h} value={h}>
                  {h}
                </option>
              ))}
            </select>
          </div>
        ))}
      </div>
      {result && !result.ok && (
        <Alert variant="destructive">
          <AlertDescription>{result.message}</AlertDescription>
        </Alert>
      )}
      <Button type="submit" variant="outline" disabled={pending}>
        {pending && <Loader2 className="animate-spin" />} Kiểm tra & xem trước
      </Button>
    </form>
  );
}

export function CommitButton({ id, validCount }: { id: string; validCount: number }) {
  const { pending, result, submit } = useSubmit(commitCsv);
  return (
    <div className="space-y-2">
      <Button
        disabled={pending || validCount === 0}
        onClick={() => {
          const data = new FormData();
          data.set("id", id);
          submit(data);
        }}
      >
        {pending && <Loader2 className="animate-spin" />} Nhập {validCount} dòng hợp lệ
      </Button>
      {result && !result.ok && <p className="text-destructive text-sm">{result.message}</p>}
    </div>
  );
}

// While a background import runs, refresh the page every 2 s to show progress.
export function AutoRefresh({ active }: { active: boolean }) {
  const router = useRouter();
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => router.refresh(), 2000);
    return () => clearInterval(t);
  }, [active, router]);
  return active ? (
    <p className="text-muted-foreground flex items-center gap-2 text-sm" aria-live="polite">
      <Loader2 className="size-4 animate-spin" /> Đang nhập ở chế độ nền…
    </p>
  ) : null;
}
