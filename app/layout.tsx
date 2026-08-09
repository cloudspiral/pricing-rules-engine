import type { Metadata } from "next";
import { headers } from "next/headers";
import { JetBrains_Mono, Sora } from "next/font/google";
import "./globals.css";

const sora = Sora({
  variable: "--font-sora",
  subsets: ["latin"],
  weight: ["400", "600", "700", "800"],
});

const jetBrainsMono = JetBrains_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
  weight: ["400", "500", "700"],
});

export async function generateMetadata(): Promise<Metadata> {
  const requestHeaders = await headers();
  const host = requestHeaders.get("x-forwarded-host")
    || requestHeaders.get("host")
    || "localhost:3000";
  const protocol = requestHeaders.get("x-forwarded-proto")
    || (host.startsWith("localhost") ? "http" : "https");
  const base = new URL(`${protocol}://${host}`);
  const title = "Goods & Sundry — Explainable Pricing Engine";
  const description = "A deterministic checkout pricing engine that finds the best allowed promotion combination and explains every cent.";
  const image = new URL("/og.png", base).toString();

  return {
    metadataBase: base,
    title,
    description,
    openGraph: {
      title,
      description,
      type: "website",
      url: base,
      images: [{ url: image, width: 1536, height: 1024, alt: "Goods & Sundry explainable pricing engine receipt" }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [image],
    },
  };
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className={`${sora.variable} ${jetBrainsMono.variable}`}>
        {children}
      </body>
    </html>
  );
}
