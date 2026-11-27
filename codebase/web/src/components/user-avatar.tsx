import { cn } from "@/lib/utils";

const SIZES = {
  sm: "size-8 text-sm",
  md: "size-12 text-lg",
  xl: "size-24 text-3xl",
};

// Vietnamese names put the given name last: "Nguyễn Văn An" → "A".
export function initialOf(name: string) {
  return (name.trim().split(/\s+/).at(-1)?.[0] ?? "?").toUpperCase();
}

// Only our own file route (or a local preview) is rendered — never an arbitrary external URL.
const isSafeSrc = (src: string) => src.startsWith("/api/files/") || src.startsWith("blob:");

export function UserAvatar({
  name,
  image,
  size = "sm",
  className,
}: {
  name: string;
  image?: string | null;
  size?: keyof typeof SIZES;
  className?: string;
}) {
  const src = image && isSafeSrc(image) ? image : null;
  return (
    <span
      className={cn(
        "bg-primary text-primary-foreground relative flex shrink-0 items-center justify-center overflow-hidden rounded-full font-semibold select-none",
        SIZES[size],
        className,
      )}
    >
      {src ? (
        // Plain <img>: avatars are small, private (/api/files checks the session) and may be blob: previews.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" className="size-full object-cover" />
      ) : (
        initialOf(name)
      )}
    </span>
  );
}
