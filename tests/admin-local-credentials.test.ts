import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({ prisma: {} }));

// Read from the source so the value is not repeated here.
const localPassword = /password: "([^"]+)"/.exec(readFileSync("src/lib/admin-auth.ts", "utf8"))?.[1] ?? "";

async function loadAuth(isProduction: boolean, username?: string, password?: string) {
  vi.doMock("@/lib/env", () => ({
    isProduction,
    env: { AUTH_HASH_SECRET: "test-auth-secret", ADMIN_USERNAME: username, ADMIN_PASSWORD: password },
  }));
  return import("@/lib/admin-auth");
}

// Boolean checks only, so a failure never prints the password.
describe("local admin credentials", () => {
  beforeEach(() => vi.resetModules());

  it("work outside production", async () => {
    const auth = await loadAuth(false);
    expect(localPassword.length > 0).toBe(true);
    expect(auth.verifyAdminCredentials("admin", localPassword)).toBe(true);
  });

  it("are not a fallback in production", async () => {
    const auth = await loadAuth(true);
    expect(auth.isAdminLoginConfigured()).toBe(false);
    expect(auth.verifyAdminCredentials("admin", localPassword)).toBe(false);
  });

  it("are refused in production even when set through the environment", async () => {
    const auth = await loadAuth(true, "owner", localPassword);
    expect(auth.isAdminLoginConfigured()).toBe(false);
    expect(auth.verifyAdminCredentials("owner", localPassword)).toBe(false);
  });

  it("do not affect a unique production password", async () => {
    const auth = await loadAuth(true, "owner", "a-unique-long-password");
    expect(auth.verifyAdminCredentials("owner", "a-unique-long-password")).toBe(true);
    expect(auth.verifyAdminCredentials("admin", localPassword)).toBe(false);
  });
});
