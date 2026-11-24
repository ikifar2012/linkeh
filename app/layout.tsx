import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Linkeh — A little space to call your own",
  icons: { icon: [{ url: "/linkeh-icon.svg", type: "image/svg+xml" }] },
  description:
    "Everything you create, share, and love — gathered into one beautiful page. Make your free creator page with Linkeh.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
