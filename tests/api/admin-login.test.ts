import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { getAdminUser, verifyTotp } = vi.hoisted(() => ({ getAdminUser: vi.fn(), verifyTotp: vi.fn() }));

vi.mock("@/lib/admin-auth", () => ({
  isAdminLoginConfigured: () => true,
  verifyAdminCredentials: (username: string, password: string) => username === "admin" && password === "correct",
  getAdminUser,
  ensureAdminUser: vi.fn(),
  verifyTotp,
  createAdminSessionCookie: () => ({ name: "session", value: "value", options: {} }),
}));

import { POST } from "@/app/api/admin/login/route";

function login(password: string, headers: Record<string, string> = {}, username = "admin", totp?: string) {
  const body = new FormData();
  body.set("username", username);
  body.set("password", password);
  if (totp) body.set("totp", totp);
  return POST(new NextRequest("https://pautalia.com/api/admin/login", { method: "POST", body, headers }));
}

const ip = (value: string) => ({ "cf-connecting-ip": value });

async function repeat(times: number, attempt: (index: number) => Promise<Response>) {
  const statuses: number[] = [];
  for (let index = 0; index < times; index += 1) statuses.push((await attempt(index)).status);
  return statuses;
}

describe("admin login rate limiting", () => {
  beforeEach(() => {
    getAdminUser.mockReset().mockResolvedValue(null);
    verifyTotp.mockReset().mockReturnValue(false);
  });

  it("blocks an IP after ten attempts, even with the right password, and leaves other IPs alone", async () => {
    expect(await repeat(10, () => login("wrong", ip("203.0.113.1")))).toEqual(Array(10).fill(401));
    const blocked = await login("correct", ip("203.0.113.1"));
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get("retry-after")).toBe("900");
    expect((await login("correct", ip("203.0.113.2"))).status).toBe(200);
  });

  it("ignores forged forwarding headers", async () => {
    const forged = (index: number) => ({
      ...ip("203.0.113.1"),
      "x-forwarded-for": `198.51.100.${index}`,
      "x-real-ip": `198.51.100.${index}`,
      "true-client-ip": `198.51.100.${index}`,
    });
    await repeat(10, (index) => login("wrong", forged(index)));
    expect((await login("wrong", forged(99))).status).toBe(429);
  });

  it("still limits requests that carry no trusted IP", async () => {
    await repeat(10, (index) => login("wrong", { "x-forwarded-for": `198.51.100.${index}` }));
    expect((await login("wrong", { "x-forwarded-for": "198.51.100.99" })).status).toBe(429);
  });

  it("treats one IPv6 /64 as one visitor", async () => {
    await repeat(10, (index) => login("wrong", ip(`2001:db8:0:1::${index + 1}`)));
    expect((await login("wrong", ip("2001:db8:0:1:ffff::1"))).status).toBe(429);
    expect((await login("wrong", ip("2001:db8:0:2::1"))).status).toBe(401);
  });

  it("limits an account across many IPs", async () => {
    await repeat(30, (index) => login("wrong", ip(`203.0.113.${index}`)));
    expect((await login("wrong", ip("203.0.113.200"), " ADMIN "))?.status).toBe(429);
    expect((await login("wrong", ip("203.0.113.201"), "someone-else")).status).toBe(401);
  });

  it("clears the limits after a completed sign-in", async () => {
    await repeat(9, () => login("wrong", ip("203.0.113.1")));
    expect((await login("correct", ip("203.0.113.1"))).status).toBe(200);
    expect(await repeat(10, () => login("wrong", ip("203.0.113.1")))).toEqual(Array(10).fill(401));
  });

  it("counts wrong two-factor codes even when the password is right", async () => {
    getAdminUser.mockResolvedValue({ totpEnabled: true, totpSecret: "SECRET" });
    await repeat(10, () => login("correct", ip("203.0.113.1"), "admin", "000000"));
    verifyTotp.mockReturnValue(true);
    expect((await login("correct", ip("203.0.113.1"), "admin", "123456")).status).toBe(429);
  });
});
