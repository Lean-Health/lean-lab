import type { Metadata } from "next";
import { Suspense } from "react";
import { Geist, Geist_Mono } from "next/font/google";
import { BottomDock } from "@/components/BottomDock";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "LeanLab — Digital Pathology Workflow",
  description: "Digital Pathology Workflow System (SaaS)",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} flex h-screen flex-col overflow-hidden bg-zinc-950 text-zinc-100 antialiased`}
      >
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">{children}</div>
        <Suspense fallback={null}>
          <BottomDock />
        </Suspense>
      </body>
    </html>
  );
}
