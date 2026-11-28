import type { Metadata, Viewport } from "next";
import "./globals.css";
import "react-big-calendar/lib/css/react-big-calendar.css";

export const metadata: Metadata = {
  title: { default: "VinUni Campus | Lịch và hoạt động", template: "%s · VinUni Campus" },
  description: "Lịch học, lịch dạy và hoạt động trong khuôn viên VinUniversity.",
  applicationName: "VinUni Campus",
  manifest: "/manifest.webmanifest",
};
export const viewport: Viewport = { themeColor: "#35426E", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="vi"><body>{children}</body></html>;
}
