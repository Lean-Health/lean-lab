import type { Metadata, Viewport } from "next";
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

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} flex h-dvh max-h-dvh w-full max-w-full flex-col overflow-hidden bg-zinc-950 text-zinc-100 antialiased`}
      >
        <div className="flex min-h-0 w-full min-w-0 flex-1 flex-col overflow-hidden">{children}</div>
        <Suspense fallback={null}>
          <BottomDock />
        </Suspense>
      </body>
    </html>
  );
}
