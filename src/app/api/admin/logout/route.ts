import { NextResponse } from "next/server";
import { adminSessionCookieName } from "@/lib/admin-auth";
import { isProduction } from "@/lib/env";

export async function POST(): Promise<NextResponse> {
  // A relative redirect keeps the browser on the public host behind Render's proxy.
  const response = new NextResponse(null, {
    status: 303,
    headers: { Location: "/admin", "Cache-Control": "no-store" },
  });
  response.cookies.set(adminSessionCookieName, "", {
    expires: new Date(0),
    maxAge: 0,
    httpOnly: true,
    secure: isProduction,
    sameSite: "lax",
    path: "/",
  });

  return response;
}
