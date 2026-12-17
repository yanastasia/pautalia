import { NextRequest } from "next/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/admin-auth", () => ({ adminSessionCookieName: "pautalia_admin_session" }));
vi.mock("@/lib/env", () => ({ isProduction: true }));

import { POST } from "@/app/api/admin/logout/route";

const logout: (request: NextRequest) => Promise<Response> = POST;

describe("admin logout", () => {
  it.each([
    ["http://0.0.0.0:10000/api/admin/logout", "https://pautalia.com"],
    ["http://localhost:10000/api/admin/logout", "https://pautalia.onrender.com"],
    ["http://localhost:3000/api/admin/logout", "http://localhost:3000"],
  ])("returns to the browser's login page behind a proxy (%s)", async (internalUrl, publicOrigin) => {
    const request = new NextRequest(internalUrl, { method: "POST" });
    const response = await logout(request);
    expect(response.status).toBe(303);
    const location = response.headers.get("location");
    expect(location).toBeTruthy();
    expect(new URL(location!, `${publicOrigin}/api/admin/logout`).href).toBe(`${publicOrigin}/admin`);
  });

  it("expires the same root-scoped cookie created by admin login", async () => {
    const request = new NextRequest("https://pautalia.com/api/admin/logout", {
      method: "POST", headers: { cookie: "pautalia_admin_session=existing-session" },
    });
    const response = await logout(request);
    const cookie = response.headers.get("set-cookie");
    expect(cookie).toContain("pautalia_admin_session=;");
    expect(cookie).toMatch(/Path=\/(?:;|$)/i);
    expect(cookie).toContain("Max-Age=0");
    expect(cookie).toContain("Expires=Thu, 01 Jan 1970");
    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("Secure");
    expect(cookie?.toLowerCase()).toContain("samesite=lax");
  });

  it("prevents caching the logout redirect", async () => {
    const response = await logout(new NextRequest("https://pautalia.com/api/admin/logout", { method: "POST" }));
    expect(response.headers.get("cache-control")).toBe("no-store");
  });
});
