import type { Metadata, Viewport } from "next";
import { JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { SiteHeader } from "@/components/site-header";
import { LowGpuMode } from "@/components/low-gpu-mode";

const mono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-mono",
  display: "swap",
});

const shareTitle = "the shady corner of the internet";
const description = "Anime and manga sites, ranked, on a retro desktop.";

export const metadata: Metadata = {
  metadataBase: new URL("https://nothingmoe.com"),
  title: {
    default: "NothingMoe",
    template: "%s · NothingMoe",
  },
  description,
  applicationName: "NothingMoe",
  appleWebApp: { capable: true, title: "NothingMoe", statusBarStyle: "black-translucent" },
  icons: {
    icon: [
      { url: "/mark-64.png", type: "image/png", sizes: "64x64" },
      { url: "/mark.png", type: "image/png", sizes: "512x512" },
      { url: "/favicon.ico", sizes: "32x32" },
    ],
    apple: [{ url: "/mark-256.png", sizes: "256x256", type: "image/png" }],
    shortcut: ["/mark-64.png"],
  },
  keywords: [
    "nothingmoe",
    "nothing moe",
    "anime",
    "ani.pm",
    "animex",
    "anilight",
    "anikura",
    "nekomiru",
    "yumezone",
    "nekowatch",
    "anigato",
    "index",
  ],
  authors: [{ name: "NothingMoe", url: "https://nothingmoe.com" }],
  openGraph: {
    title: shareTitle,
    description,
    url: "https://nothingmoe.com",
    siteName: "NothingMoe",
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: shareTitle,
    description,
  },
  robots: { index: true, follow: true },
  alternates: { canonical: "/" },
};

export const viewport: Viewport = {
  themeColor: "#050505",
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="dark" className={mono.variable}>
      <body>
        <LowGpuMode />
        <SiteHeader />
        {children}
      </body>
    </html>
  );
}
