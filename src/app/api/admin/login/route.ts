import { NextResponse, type NextRequest } from "next/server";
import { createAdminSessionCookie, ensureAdminUser, getAdminUser, isAdminLoginConfigured, verifyAdminCredentials, verifyTotp } from "@/lib/admin-auth";
import { adminLoginRetryAfterSeconds, clearAdminLoginLimits, enforceAdminLoginAccountLimit, enforceAdminLoginIpLimit } from "@/lib/admin-login-rate-limit";
import { isAppError } from "@/lib/errors";

function rateLimitedResponse(error: unknown) {
  if (!isAppError(error) || error.code !== "RATE_LIMITED") throw error;

  return NextResponse.json(
    { ok: false, error: error.message },
    { status: error.status, headers: { "Retry-After": String(adminLoginRetryAfterSeconds) } },
  );
}

export async function POST(request: NextRequest) {
  try {
    enforceAdminLoginIpLimit(request);
  } catch (error) {
    return rateLimitedResponse(error);
  }

  const formData = await request.formData();
  const username = formData.get("username");
  const password = formData.get("password");
  const totp = formData.get("totp");

  if (!isAdminLoginConfigured()) {
    return NextResponse.json({ ok: false, error: "Admin login is not configured." }, { status: 503 });
  }

  if (typeof username !== "string" || typeof password !== "string") {
    return NextResponse.json({ ok: false, error: "Invalid admin credentials." }, { status: 401 });
  }

  try {
    enforceAdminLoginAccountLimit(username);
  } catch (error) {
    return rateLimitedResponse(error);
  }

  if (!verifyAdminCredentials(username, password)) {
    return NextResponse.json({ ok: false, error: "Invalid admin credentials." }, { status: 401 });
  }

  const adminUser = await getAdminUser(username);
  if (adminUser?.totpEnabled) {
    if (typeof totp !== "string" || !adminUser.totpSecret || !verifyTotp(adminUser.totpSecret, totp)) {
      return NextResponse.json({ ok: false, requiresTotp: true, error: "Two-factor code required." }, { status: 401 });
    }
  }

  clearAdminLoginLimits(request, username);
  const sessionCookie = createAdminSessionCookie();
  await ensureAdminUser(username);
  const response = NextResponse.json({ ok: true });
  response.cookies.set(sessionCookie.name, sessionCookie.value, sessionCookie.options);

  return response;
}
