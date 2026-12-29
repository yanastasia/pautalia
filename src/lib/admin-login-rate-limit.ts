import { clearRateLimit, enforceRateLimit } from "@/lib/rate-limit";
import { getIpRateLimitKey, getTrustedClientIp, hashToken } from "@/lib/security";

const windowMs = 15 * 60 * 1000;
const maxAttemptsPerIp = 10;
// Higher than the IP limit so that a single visitor cannot lock the admin out.
const maxAttemptsPerAccount = 30;

export const adminLoginRetryAfterSeconds = windowMs / 1000;

function ipKey(request: Request) {
  return `admin-login:ip:${hashToken(getIpRateLimitKey(getTrustedClientIp(request)))}`;
}

function accountKey(username: string) {
  return `admin-login:account:${hashToken(username.trim().toLowerCase())}`;
}

export function enforceAdminLoginIpLimit(request: Request) {
  enforceRateLimit(ipKey(request), maxAttemptsPerIp, windowMs);
}

export function enforceAdminLoginAccountLimit(username: string) {
  enforceRateLimit(accountKey(username), maxAttemptsPerAccount, windowMs);
}

/** Only call after a complete sign-in, including the two-factor code. */
export function clearAdminLoginLimits(request: Request, username: string) {
  clearRateLimit(ipKey(request));
  clearRateLimit(accountKey(username));
}
