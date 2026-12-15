import { cache } from "react";
import { headers } from "next/headers";
import { auth } from "@/lib/server/auth";

// React shares this promise only within the current server render.
export const requestSession = cache(async () => auth.api.getSession({ headers: await headers() }));
