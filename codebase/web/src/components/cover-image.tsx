import Image from "next/image";
import { Presentation } from "lucide-react";

// Workshop / course cover. Images are served by /api/files/[id] (permission-checked), so we
// skip the Next image optimizer (it would fetch without the user's session cookie).
export function CoverImage({
  fileId,
  alt,
  className = "",
}: {
  fileId: string | null;
  alt: string;
  className?: string;
}) {
  return (
    <div className={`bg-muted relative aspect-video overflow-hidden ${className}`}>
      {fileId ? (
        <Image
          src={`/api/files/${fileId}`}
          alt={alt}
          fill
          unoptimized
          className="object-cover"
          sizes="(max-width: 768px) 100vw, 50vw"
        />
      ) : (
        <div className="text-muted-foreground flex h-full items-center justify-center">
          <Presentation className="size-8" aria-hidden />
        </div>
      )}
    </div>
  );
}
