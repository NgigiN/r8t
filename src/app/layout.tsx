import type { Metadata, Viewport } from "next";
import { connection } from "next/server";
import "./globals.css";

export const metadata: Metadata = {
  title: "r8t",
  description: "Rate your days and the things you experience.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  // Every page renders per request, so Next can tag its scripts with the
  // nonce the proxy put in this request's Content-Security-Policy.
  await connection();
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
