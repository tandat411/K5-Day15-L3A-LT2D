"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";

export function SignOutButton() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  return (
    <Button
      variant="ghost"
      size="sm"
      disabled={pending}
      onClick={async () => {
        setPending(true);
        const { error } = await authClient.signOut();
        setPending(false);
        if (error) {
          toast.error("Không đăng xuất được, thử lại.");
          return;
        }
        router.replace("/login");
        router.refresh();
      }}
    >
      <LogOut /> Đăng xuất
    </Button>
  );
}
