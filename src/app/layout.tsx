import type { Metadata } from "next";
import { Hanken_Grotesk, Marcellus } from "next/font/google";
import { isOpenToSearch, site } from "@/content/site";
import { env } from "@/env";
import "./globals.css";

// Downloaded at build time and served from our own domain.
const marcellus = Marcellus({ weight: "400", subsets: ["latin"], variable: "--font-marcellus" });
const hanken = Hanken_Grotesk({ subsets: ["latin"], variable: "--font-hanken" });

export const metadata: Metadata = {
  metadataBase: new URL(env.SITE_URL),
  title: { default: site.name, template: `%s | ${site.name}` },
  description: site.description,
  // Keeps the unfinished site out of search results until the preview notice is removed.
  robots: { index: isOpenToSearch, follow: isOpenToSearch },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang={site.locale} className={`${marcellus.variable} ${hanken.variable}`}>
      <body>{children}</body>
    </html>
  );
}
