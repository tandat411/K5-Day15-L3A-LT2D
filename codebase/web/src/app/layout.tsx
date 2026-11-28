import type { Metadata, Viewport } from "next";
import { Be_Vietnam_Pro } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import { ServiceWorkerRegister } from "@/components/service-worker-register";
import "./globals.css";

const font = Be_Vietnam_Pro({
  variable: "--font-sans",
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  // Absolute base for the link-preview image (src/app/opengraph-image.png).
  metadataBase: new URL(process.env.BETTER_AUTH_URL ?? "http://localhost:3000"),
  title: { default: "VinUni Schedule", template: "%s · VinUni Schedule" },
  description: "Lịch học, lịch dạy, mentor duty, workshop và office hour ở một nơi.",
  applicationName: "VinUni Schedule",
  appleWebApp: { capable: true, title: "VinUni Schedule", statusBarStyle: "default" },
  icons: { apple: "/icons/apple-touch-icon.png" }, // favicon + icon.png come from src/app (npm run brand:icons)
  openGraph: {
    title: "VinUni Schedule",
    description: "Lịch học, lịch dạy, workshop, office hour và nhắc lịch.",
    locale: "vi_VN",
  },
};

export const viewport: Viewport = {
  themeColor: "#35426E",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="vi" className={`${font.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        {children}
        <Toaster position="top-center" />
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
