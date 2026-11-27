import Image from "next/image";
import { cn } from "@/lib/utils";

// Official VinUni logo (public/brand/logo-vinuni.png, 1200×229, transparent background).
// It is blue/red, so on a dark background put it on a light surface.
export function BrandLogo({ className, priority }: { className?: string; priority?: boolean }) {
  return (
    <Image
      src="/brand/logo-vinuni.png"
      alt="VinUniversity"
      width={1200}
      height={229}
      priority={priority}
      className={cn("h-7 w-auto", className)}
    />
  );
}

// Logo + product name, used in the app header and on the login page.
export function BrandLockup({ className, priority }: { className?: string; priority?: boolean }) {
  return (
    <span className={cn("flex items-center gap-2.5", className)}>
      <BrandLogo priority={priority} />
      <span className="bg-border h-5 w-px" aria-hidden />
      <span className="text-primary text-sm font-semibold tracking-tight">Schedule</span>
    </span>
  );
}
