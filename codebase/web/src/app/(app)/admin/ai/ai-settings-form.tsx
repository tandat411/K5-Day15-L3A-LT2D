"use client";

import { useState, useTransition } from "react";
import { CloudDownload, Loader2, PlugZap, Save, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DEPRECATED_MODELS, MODEL_CHOICES, PROVIDER_LABEL, type ModelChoice } from "@/lib/ai-models";
import type { AiSettings } from "@/lib/ai-settings";
import { ROLE_KEYS } from "@/lib/permissions";
import { ROLE_LABEL } from "@/lib/role-labels";
import { loadProviderModels, saveAiSettingsAction, testAiConnection, type AiResult } from "./actions";

const selectClass = "border-input bg-background h-9 w-full rounded-lg border px-2 text-sm";
const CUSTOM = "__custom";

// Model picker: "" (fall back) · suggested models · live list from Google · free text.
function ModelPicker(props: {
  id: string;
  label: string;
  emptyLabel: string;
  value: string;
  onChange: (v: string) => void;
  choices: ModelChoice[];
  live: { id: string; label: string }[];
}) {
  const { id, value, onChange, choices, live } = props;
  const known = new Set([...choices.map((c) => c.id), ...live.map((m) => m.id)]);
  const [custom, setCustom] = useState(!!value && !known.has(value));
  const extra = live.filter((m) => !choices.some((c) => c.id === m.id));
  const note = choices.find((c) => c.id === value)?.note;
  const retired = DEPRECATED_MODELS[value];
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{props.label}</Label>
      <select
        id={id}
        className={selectClass}
        value={custom ? CUSTOM : value}
        onChange={(e) => {
          const v = e.target.value;
          setCustom(v === CUSTOM);
          if (v !== CUSTOM) onChange(v);
        }}
      >
        <option value="">{props.emptyLabel}</option>
        <optgroup label="Đề xuất">
          {choices.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label} · {c.id}
            </option>
          ))}
        </optgroup>
        {extra.length > 0 && (
          <optgroup label={`Từ Google (${extra.length})`}>
            {extra.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label ? `${m.label} · ${m.id}` : m.id}
              </option>
            ))}
          </optgroup>
        )}
        <option value={CUSTOM}>Nhập tên khác…</option>
      </select>
      {custom && (
        <Input
          aria-label={`${props.label} — tên model`}
          value={value}
          onChange={(e) => onChange(e.target.value.trim())}
          placeholder="VD gemini-3.6-flash"
          autoComplete="off"
        />
      )}
      {retired ? (
        <p className="text-brand-red flex items-center gap-1 text-xs">
          <TriangleAlert className="size-3.5" aria-hidden /> {retired} — nên đổi model.
        </p>
      ) : (
        note && <p className="text-muted-foreground text-xs">{note}</p>
      )}
    </div>
  );
}

function Toggle({
  name,
  label,
  hint,
  defaultChecked,
}: {
  name: string;
  label: string;
  hint: string;
  defaultChecked: boolean;
}) {
  return (
    <label className="hover:bg-muted/60 flex cursor-pointer items-start gap-3 rounded-lg border p-3">
      <input type="checkbox" name={name} defaultChecked={defaultChecked} className="accent-primary mt-1 size-4" />
      <span>
        <span className="block font-medium">{label}</span>
        <span className="text-muted-foreground block text-xs">{hint}</span>
      </span>
    </label>
  );
}

export function AiSettingsForm({
  settings,
  provider,
  envModel,
}: {
  settings: AiSettings;
  provider: string;
  envModel: string | null;
}) {
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<AiResult | null>(null);
  const [model, setModel] = useState(settings.model ?? "");
  const [imageModel, setImageModel] = useState(settings.imageModel ?? "");
  const [live, setLive] = useState<{ id: string; label: string }[]>([]);
  const [busy, setBusy] = useState<"test" | "list" | null>(null);
  const [check, setCheck] = useState<AiResult | null>(null);
  const choices = MODEL_CHOICES[provider] ?? [];
  const envRetired = envModel ? DEPRECATED_MODELS[envModel] : undefined;

  return (
    <form
      className="space-y-6"
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(async () => {
          const r = await saveAiSettingsAction(null, data);
          setResult(r);
          if (r.ok) toast.success(r.message);
        });
      }}
    >
      <fieldset className="space-y-2">
        <legend className="mb-2 font-semibold">Tính năng</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          <Toggle
            name="askEnabled"
            label="Hỏi lịch dùng AI"
            hint="Tắt: vẫn trả lời theo thời khoá biểu, chỉ không đọc nội dung thông báo lớp."
            defaultChecked={settings.askEnabled}
          />
          <Toggle
            name="imageEnabled"
            label="Đọc ảnh lịch khi nhập"
            hint="Admin tải ảnh thời khoá biểu / poster → bản nháp nhập liệu để duyệt."
            defaultChecked={settings.imageEnabled}
          />
          <Toggle
            name="lessonEnabled"
            label="Gợi ý cho bài học trước"
            hint="Ý chính cần nắm + cụm tìm YouTube cho mỗi bài từ Preclass (hiện ngay, ghi rõ là AI)."
            defaultChecked={settings.lessonEnabled}
          />
        </div>
      </fieldset>

      <fieldset className="space-y-3">
        <legend className="mb-1 font-semibold">Model</legend>
        <p className="text-muted-foreground text-xs">
          Nhà cung cấp: <b className="text-foreground">{PROVIDER_LABEL[provider] ?? provider}</b> (đặt trong .env). API
          key chỉ nằm trong .env trên server — trang này không đọc và không hiện key.
        </p>
        {envRetired && (
          <p className="text-brand-red flex items-center gap-1 text-xs">
            <TriangleAlert className="size-3.5" aria-hidden /> MODEL_NAME trong .env ({envModel}): {envRetired}.
          </p>
        )}
        <input type="hidden" name="model" value={model} />
        <input type="hidden" name="imageModel" value={imageModel} />
        <div className="grid gap-4 md:grid-cols-2">
          <ModelPicker
            id="model"
            label="Model cho Hỏi lịch"
            emptyLabel={envModel ? `Theo .env — ${envModel}` : "Theo .env (MODEL_NAME)"}
            value={model}
            onChange={setModel}
            choices={choices}
            live={live}
          />
          <ModelPicker
            id="imageModel"
            label="Model cho đọc ảnh lịch"
            emptyLabel="Giống model Hỏi lịch"
            value={imageModel}
            onChange={setImageModel}
            choices={choices}
            live={live}
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={busy !== null}
            onClick={() => {
              setBusy("test");
              testAiConnection(model)
                .then(setCheck)
                .finally(() => setBusy(null));
            }}
          >
            {busy === "test" ? <Loader2 className="animate-spin" /> : <PlugZap />} Kiểm tra kết nối
          </Button>
          {provider === "gemini" && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={busy !== null}
              onClick={() => {
                setBusy("list");
                loadProviderModels()
                  .then((r) => {
                    if (r.ok) {
                      setLive(r.models);
                      toast.success(`Đã tải ${r.models.length} model từ Google`);
                    } else setCheck(r);
                  })
                  .finally(() => setBusy(null));
              }}
            >
              {busy === "list" ? <Loader2 className="animate-spin" /> : <CloudDownload />} Tải danh sách từ Google
            </Button>
          )}
          {check && (
            <span className={check.ok ? "text-success-foreground text-sm" : "text-brand-red text-sm"} role="status">
              {check.ok ? "✓ " : "✗ "}
              {check.message}
            </span>
          )}
        </div>
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="mb-1 font-semibold">Số câu hỏi mỗi người mỗi ngày</legend>
        <p className="text-muted-foreground text-xs">
          Theo vai trò; người có nhiều vai trò lấy mức cao nhất. 0 = không được dùng Hỏi lịch. Tính lại lúc 0h.
        </p>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
          {ROLE_KEYS.map((r) => (
            <div key={r} className="space-y-1">
              <Label htmlFor={`limit_${r}`}>{ROLE_LABEL[r] ?? r}</Label>
              <Input
                id={`limit_${r}`}
                name={`limit_${r}`}
                type="number"
                min={0}
                max={1000}
                inputMode="numeric"
                defaultValue={settings.dailyLimits[r]}
              />
            </div>
          ))}
        </div>
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="mb-1 font-semibold">Ngân sách token mỗi tháng</legend>
        <div className="max-w-xs space-y-1">
          <Label htmlFor="monthlyTokenBudget">Token (vào + ra, mọi tính năng)</Label>
          <Input
            id="monthlyTokenBudget"
            name="monthlyTokenBudget"
            type="number"
            min={0}
            step={1000}
            inputMode="numeric"
            defaultValue={settings.monthlyTokenBudget}
          />
        </div>
        <p className="text-muted-foreground text-xs">
          0 = không giới hạn. Đạt 80% → báo admin; đạt 100% → ngừng gọi AI tới ngày 1 tháng sau (Hỏi lịch vẫn trả lời
          theo thời khoá biểu).
        </p>
      </fieldset>

      {result && !result.ok && (
        <Alert variant="destructive">
          <AlertDescription>{result.message}</AlertDescription>
        </Alert>
      )}
      <Button type="submit" disabled={pending}>
        {pending ? <Loader2 className="animate-spin" /> : <Save />} Lưu cài đặt
      </Button>
    </form>
  );
}
