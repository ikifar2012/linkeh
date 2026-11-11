import { NextRequest, NextResponse } from "next/server";

/** Keep every www route and query on the canonical marketing hostname. */
export function proxy(request: NextRequest) {
  const hostname = request.nextUrl.hostname.toLowerCase().replace(/\.$/, "");
  const path = request.nextUrl.pathname;
  if (hostname === "media.linkeh.ca") {
    const destination = request.nextUrl.clone();
    destination.pathname = `/api/media/${path.replace(/^\//, "")}`;
    return NextResponse.rewrite(destination);
  }
  const authOrDashboardRoute =
    path === "/login" ||
    path === "/signup" ||
    path === "/dashboard" ||
    path.startsWith("/dashboard/") ||
    path === "/api/auth" ||
    path.startsWith("/api/auth/");

  if (hostname === "app.linkeh.ca") return NextResponse.next();

  if (authOrDashboardRoute) {
    // Passkeys and their cookies belong to one origin. Local creator hosts
    // must return to the same localhost origin used by Better Auth.
    if (hostname === "localhost") return NextResponse.next();
    const destination = request.nextUrl.clone();
    if (hostname === "127.0.0.1" || hostname.endsWith(".localhost")) {
      destination.hostname = "localhost";
      return NextResponse.redirect(destination, 308);
    }
    // Deployed auth and dashboard routes are canonical on app.linkeh.ca.
    destination.hostname = "app.linkeh.ca";
    destination.protocol = "https:";
    destination.port = "";
    return NextResponse.redirect(destination, 308);
  }

  if (hostname !== "www.linkeh.ca") return NextResponse.next();

  const destination = request.nextUrl.clone();
  destination.hostname = "linkeh.ca";
  destination.protocol = "https:";
  destination.port = "";
  return NextResponse.redirect(destination, 308);
}

export const config = { matcher: "/:path*" };
