import { NextRequest, NextResponse } from "next/server";

/** Keep every www route and query on the canonical marketing hostname. */
export function proxy(request: NextRequest) {
  const hostname = request.nextUrl.hostname.toLowerCase().replace(/\.$/, "");
  const path = request.nextUrl.pathname;
  const forward = () => {
    const requestHeaders = new Headers(request.headers);
    // Never trust a client-supplied copy of this internal routing hint.
    requestHeaders.set("x-linkeh-request-path", `${path}${request.nextUrl.search}`);
    return NextResponse.next({ request: { headers: requestHeaders } });
  };
  if (hostname === "media.linkeh.ca") {
    const destination = request.nextUrl.clone();
    destination.pathname = `/api/media/${path.replace(/^\//, "")}`;
    return NextResponse.rewrite(destination);
  }
  const authOrDashboardRoute =
    path === "/login" ||
    path === "/signup" ||
    path === "/account/consent" ||
    path === "/account/setup" ||
    path === "/recovery" ||
    path.startsWith("/recovery/") ||
    path.startsWith("/api/recovery/") ||
    path === "/dashboard" ||
    path.startsWith("/dashboard/") ||
    path === "/api/auth" ||
    path.startsWith("/api/auth/");

  if (hostname === "app.linkeh.ca") return forward();

  if (authOrDashboardRoute) {
    // Passkeys and their cookies belong to one origin. Local creator hosts
    // must return to the same localhost origin used by Better Auth.
    if (hostname === "localhost") return forward();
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

  // Custom-domain root paths are short links. The destination route verifies
  // that the hostname is connected and active before resolving the slug.
  const customHost =
    hostname !== "localhost" &&
    hostname !== "127.0.0.1" &&
    !hostname.endsWith(".localhost") &&
    hostname !== "linkeh.ca" &&
    !hostname.endsWith(".linkeh.ca");
  if (customHost && path.startsWith("/s/")) return new NextResponse("Not found", { status: 404 });
  if (
    customHost &&
    /^\/[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$/.test(path) &&
    !["forgot-password", "reset-password"].includes(path.slice(1))
  ) {
    const destination = request.nextUrl.clone();
    destination.pathname = `/s${path}`;
    return NextResponse.rewrite(destination);
  }

  if (hostname !== "www.linkeh.ca") return forward();

  const destination = request.nextUrl.clone();
  destination.hostname = "linkeh.ca";
  destination.protocol = "https:";
  destination.port = "";
  return NextResponse.redirect(destination, 308);
}

export const config = { matcher: "/:path*" };
