import type { Metadata } from "next";
import "@fontsource-variable/inter";
import "@fontsource-variable/dm-sans";
import "@fontsource-variable/space-grotesk";
import "@fontsource-variable/lora";
import "@fontsource-variable/playfair-display";
import "./globals.css";
import { SiteStructuredData } from "@/components/site-structured-data";

export const metadata: Metadata = {
  metadataBase: new URL("https://linkeh.ca"),
  title: "Linkeh — A little space to call your own",
  icons: { icon: [{ url: "/linkeh-icon.svg", type: "image/svg+xml" }] },
  description:
    "Everything you create, share, and love — gathered into one beautiful page. Make your free creator page with Linkeh.",
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    siteName: "Linkeh",
    title: "Linkeh — A little space to call your own",
    description:
      "Everything you create, share, and love — gathered into one beautiful page. Make your free creator page with Linkeh.",
    url: "https://linkeh.ca/",
    images: [{ url: "https://linkeh.ca/linkeh-icon.png", width: 512, height: 512 }],
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <SiteStructuredData />
        {children}
      </body>
    </html>
  );
}
