import type { Metadata } from "next";
import React from "react";
import { Instrument_Serif, Inter } from "next/font/google";
import "./globals.css";
import { AdminShell } from "@/components/AdminShell";

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-inter",
});

const instrumentSerif = Instrument_Serif({
  subsets: ["latin"],
  weight: ["400"],
  variable: "--font-instrument-serif",
});

export const metadata: Metadata = {
  title: "DR. DIET · Admin Panel",
  description: "Operations, kitchen, pricing, cancellations, and support portal for Dr. Diet.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} ${instrumentSerif.variable}`}>
      <body className="min-h-screen antialiased">
        <AdminShell>{children}</AdminShell>
      </body>
    </html>
  );
}
