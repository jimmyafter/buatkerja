import type { Metadata, Viewport } from "next";
import { colors } from "@buatkerja/tokens";
import "./globals.css";
import { LangProvider } from "@/lib/i18n/context";
import { getLang } from "@/lib/i18n/server";
import { ms } from "@/lib/i18n/ms";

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

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const lang = await getLang();
  return (
    <html lang={lang}>
      <body className="min-h-dvh antialiased">
        <LangProvider lang={lang} dict={lang === "ms" ? ms : {}}>{children}</LangProvider>
      </body>
    </html>
  );
}
