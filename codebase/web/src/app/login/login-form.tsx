"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Eye, EyeOff, Loader2, Lock, Mail } from "lucide-react";
import { z } from "zod";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authClient } from "@/lib/auth-client";

const loginSchema = z.object({
  email: z.string().trim().min(1, "Nhập email").pipe(z.email("Email chưa đúng định dạng")),
  password: z.string().min(1, "Nhập mật khẩu"),
});
type FieldErrors = Partial<Record<"email" | "password", string>>;

export function LoginForm({ next }: { next: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [pending, setPending] = useState(false);
  const [redirecting, setRedirecting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [capsLock, setCapsLock] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const form = new FormData(event.currentTarget);
    const parsed = loginSchema.safeParse({ email: form.get("email"), password: form.get("password") });
    if (!parsed.success) {
      const errs: FieldErrors = {};
      for (const issue of parsed.error.issues) errs[issue.path[0] as keyof FieldErrors] ??= issue.message;
      setFieldErrors(errs);
      return;
    }
    setFieldErrors({});

    setPending(true);
    const { error: signInError } = await authClient.signIn.email({
      ...parsed.data,
      rememberMe: form.get("remember") === "on", // off → session ends when the browser closes
    });
    if (signInError) {
      setPending(false);
      // Same message for wrong email or wrong password: do not reveal which accounts exist.
      setError(
        signInError.status === 429
          ? "Bạn đã thử quá nhiều lần. Đợi khoảng một phút rồi thử lại."
          : "Email hoặc mật khẩu không đúng. Kiểm tra lại, chú ý chữ hoa / chữ thường.",
      );
      return;
    }
    setRedirecting(true);
    router.replace(next);
    router.refresh();
  }

  const busy = pending || redirecting;
  const trackCaps = (e: React.KeyboardEvent<HTMLInputElement>) => setCapsLock(e.getModifierState("CapsLock"));

  return (
    <form onSubmit={onSubmit} className="space-y-5" noValidate>
      <div className="space-y-1.5">
        <Label htmlFor="email">Email</Label>
        <div className="relative">
          <Mail
            className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
            aria-hidden
          />
          <Input
            id="email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            autoFocus
            placeholder="ten@vinuni.edu.vn"
            required
            disabled={busy}
            aria-invalid={!!fieldErrors.email}
            aria-describedby={fieldErrors.email ? "email-error" : undefined}
            className="h-10 pl-9"
          />
        </div>
        {fieldErrors.email && (
          <p id="email-error" className="text-destructive text-xs">
            {fieldErrors.email}
          </p>
        )}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="password">Mật khẩu</Label>
        <div className="relative">
          <Lock
            className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
            aria-hidden
          />
          <Input
            id="password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            placeholder="Mã số sinh viên"
            required
            disabled={busy}
            onKeyUp={trackCaps}
            onKeyDown={trackCaps}
            onBlur={() => setCapsLock(false)}
            aria-invalid={!!fieldErrors.password}
            aria-describedby={
              [fieldErrors.password && "password-error", capsLock && "caps-warning"].filter(Boolean).join(" ") ||
              undefined
            }
            className="h-10 pr-10 pl-9"
          />
          <button
            type="button"
            onClick={() => setShowPassword((v) => !v)}
            aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
            aria-pressed={showPassword}
            className="text-muted-foreground hover:text-foreground focus-visible:ring-ring/50 absolute top-1/2 right-1.5 flex size-8 -translate-y-1/2 items-center justify-center rounded-md focus-visible:ring-3 focus-visible:outline-none"
          >
            {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        </div>
        {fieldErrors.password && (
          <p id="password-error" className="text-destructive text-xs">
            {fieldErrors.password}
          </p>
        )}
        {capsLock && (
          <p id="caps-warning" className="text-warning-foreground text-xs" aria-live="polite">
            Caps Lock đang bật.
          </p>
        )}
      </div>

      <label className="flex w-fit cursor-pointer items-center gap-2 text-sm select-none">
        <input type="checkbox" name="remember" defaultChecked className="accent-primary size-4" disabled={busy} />
        Ghi nhớ đăng nhập trên thiết bị này
      </label>

      {error && (
        <Alert variant="destructive" aria-live="assertive">
          <AlertCircle aria-hidden />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <Button type="submit" className="h-10 w-full text-sm" disabled={busy}>
        {busy && <Loader2 className="animate-spin" />}
        {redirecting ? "Đang vào hệ thống…" : pending ? "Đang kiểm tra…" : "Đăng nhập"}
      </Button>
    </form>
  );
}
