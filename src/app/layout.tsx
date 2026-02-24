import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Gratis Marketing Audit | Nodefy",
  description:
    "Krijg een instant AI-powered marketing audit van je website. Gratis SEO, social media, tech stack en ads analyse in 30 seconden.",
  openGraph: {
    title: "Gratis Marketing Audit | Nodefy",
    description: "Instant AI-powered website audit. SEO, social, tech & ads analyse in 30 seconden.",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="nl" className="dark">
      <body className={`${inter.className} bg-[#0a0a0a] text-white antialiased`}>
        {children}
      </body>
    </html>
  );
}
