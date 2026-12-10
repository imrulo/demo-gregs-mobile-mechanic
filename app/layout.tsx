import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { site } from "@/content/site";
import "./globals.css";

export const metadata: Metadata = {
  title: site.title,
  description: site.description,
  robots: {
    index: false,
    follow: false,
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f3eb" },
    { media: "(prefers-color-scheme: dark)", color: "#191917" },
  ],
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-US" id="top" data-type="service">
      <head>
        <link
          rel="preload"
          href="/photos/hero-640.webp"
          as="image"
          type="image/webp"
          media="(max-width: 640px)"
          fetchPriority="high"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
