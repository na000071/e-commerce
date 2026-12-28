import type { Metadata } from "next";
import { Hanken_Grotesk, Marcellus } from "next/font/google";
import { site } from "@/content/site";
import "./globals.css";

// Downloaded at build time and served from our own domain.
const marcellus = Marcellus({ weight: "400", subsets: ["latin"], variable: "--font-marcellus" });
const hanken = Hanken_Grotesk({ subsets: ["latin"], variable: "--font-hanken" });

export const metadata: Metadata = {
  title: { default: site.name, template: `%s | ${site.name}` },
  description: site.description,
  // Keep the unfinished site out of search results. Removed in Milestone 10.
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang={site.locale} className={`${marcellus.variable} ${hanken.variable}`}>
      <body>{children}</body>
    </html>
  );
}
