"use client";

import { Fragment, useEffect, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { ChevronRight, Home } from "lucide-react";
import { buildCrumbs } from "@/lib/breadcrumbs";

// Detail pages register their own title for their id segment (<CrumbLabel />), the trail in the
// layout reads it. A tiny external store keeps it free of React state plumbing.
const labels = new Map<string, string>();
const listeners = new Set<() => void>();
let version = 0;
function notify() {
  version++;
  listeners.forEach((l) => l());
}
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function CrumbLabel({ segment, label }: { segment: string; label: string }) {
  useEffect(() => {
    labels.set(segment, label);
    notify();
  }, [segment, label]);
  return null;
}

export function Breadcrumbs() {
  const pathname = usePathname();
  const from = useSearchParams().get("from");
  // While hydrating, React uses the server snapshot (0): render like the server did (no titles yet),
  // even if the page's <CrumbLabel> effect already ran — the breadcrumb sits in its own Suspense
  // boundary and can hydrate after the page. React re-renders with the titles right after.
  const v = useSyncExternalStore(
    subscribe,
    () => version,
    () => 0,
  );
  const crumbs = buildCrumbs(pathname, { labels: v ? Object.fromEntries(labels) : {}, from });
  if (crumbs.length === 0) return null;

  return (
    <nav aria-label="Vị trí trang" className="mb-4 -mt-2">
      <ol className="text-muted-foreground flex items-center gap-1 overflow-x-auto text-xs whitespace-nowrap [scrollbar-width:none] sm:text-sm">
        {crumbs.map((c, i) => (
          <Fragment key={`${c.label}-${i}`}>
            {i > 0 && <ChevronRight className="size-3.5 shrink-0 opacity-60" aria-hidden />}
            <li className="min-w-0">
              {c.href ? (
                <Link href={c.href} className="hover:text-primary flex items-center gap-1 rounded px-1 py-0.5">
                  {i === 0 && <Home className="size-3.5" aria-hidden />}
                  <span className={i === 0 ? "sr-only sm:not-sr-only" : "block max-w-[12rem] truncate"}>{c.label}</span>
                </Link>
              ) : (
                <span aria-current="page" className="text-foreground block max-w-[16rem] truncate px-1 font-medium">
                  {c.label}
                </span>
              )}
            </li>
          </Fragment>
        ))}
      </ol>
    </nav>
  );
}
