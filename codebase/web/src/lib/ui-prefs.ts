// UI preferences stored in cookies, so the server renders the right state on first paint.
// Plain module (no "use client"): constants imported by server components must not come from a client file.
export const SIDEBAR_COOKIE = "sidebar-collapsed"; // "1" = icon rail
