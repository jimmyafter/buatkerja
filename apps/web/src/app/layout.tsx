import type { Metadata, Viewport } from "next";
import { colors } from "@buatkerja/tokens";
import "./globals.css";

// Render every page per request. Prerendered pages are sent with a one-year public cache header, which the web server in
// front of the app (LiteSpeed) stores and keeps serving after a deploy, so visitors would see the previous version.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { default: "buatkerja.my", template: "%s | buatkerja.my" },
  description:
    "Home repair and improvement, managed end to end by one trusted company.",
  applicationName: "buatkerja.my",
  appleWebApp: {
    capable: true,
    title: "buatkerja.my",
    statusBarStyle: "default",
  },
};

export const viewport: Viewport = {
  themeColor: colors.brand.yellow,
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  );
}
