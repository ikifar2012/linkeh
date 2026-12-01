import type { Viewport } from "next";

export const viewport: Viewport = {
  viewportFit: "cover",
};

export default function PublicProfileLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return children;
}
