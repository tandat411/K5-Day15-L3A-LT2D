import Link from "next/link";
import { FileSpreadsheet } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import type { CsvTemplate } from "@/lib/csv-import";

// "Nhập từ Excel" next to the place where that data shows up. Opens the shared import page with the
// right template already picked (or auto-detection when no template is given).
export function ImportLink({ template, label = "Nhập từ Excel" }: { template?: CsvTemplate; label?: string }) {
  return (
    <Link
      href={`/admin/import${template ? `?template=${template}` : ""}#upload`}
      className={buttonVariants({ variant: "outline" })}
    >
      <FileSpreadsheet /> {label}
    </Link>
  );
}
