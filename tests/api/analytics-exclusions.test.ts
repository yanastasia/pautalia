import { beforeEach, describe, expect, it, vi } from "vitest";

const { prisma } = vi.hoisted(() => ({
  prisma: {
    unit: {
      findUnique: vi.fn(),
    },
    building: {
      findUnique: vi.fn(),
    },
    event: {
      create: vi.fn(),
    },
  },
}));

vi.mock("@/lib/prisma", () => ({
  prisma,
}));

import { POST as eventsRoute } from "@/app/api/pautalia/events/route";

function jsonRequest(url: string, body: unknown, init?: RequestInit) {
  return new Request(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(init?.headers ?? {}),
    },
    body: JSON.stringify(body),
    ...init,
  });
}

describe("analytics developer exclusions", () => {
  beforeEach(() => prisma.event.create.mockReset());

  it("ignores forged forwarding headers for exclusions and rate limits", async () => {
    prisma.event.create.mockResolvedValue({ id: "event-1" });
    const statuses: number[] = [];
    for (let index = 0; index < 41; index += 1) {
      const response = await eventsRoute(
        jsonRequest(
          "http://localhost:3000/api/pautalia/events",
          { eventType: "page_view", sourcePageUrl: "/units" },
          {
            headers: {
              "content-type": "application/json",
              "cf-connecting-ip": "203.0.113.30",
              "x-forwarded-for": index === 0 ? "127.0.0.1" : `198.51.100.${index}`,
            },
          },
        ),
      );
      statuses.push(response.status);
    }

    expect(statuses).toEqual([...Array(40).fill(201), 429]);
  });

  it("accepts but does not store events from excluded local developer IPs", async () => {
    const response = await eventsRoute(
      jsonRequest(
        "http://localhost:3000/api/pautalia/events",
        {
          eventType: "page_view",
          sourcePageUrl: "/units",
        },
        { headers: { "content-type": "application/json", "cf-connecting-ip": "127.0.0.1" } },
      ),
    );
    const body = await response.json();

    expect(response.status).toBe(202);
    expect(body).toMatchObject({ ok: true, skipped: true });
    expect(prisma.event.create).not.toHaveBeenCalled();
  });

  it("accepts but does not store events from admin pages", async () => {
    const response = await eventsRoute(
      jsonRequest(
        "http://localhost:3000/api/pautalia/events",
        {
          eventType: "page_view",
          sourcePageUrl: "/admin/analytics",
        },
        { headers: { "content-type": "application/json", "cf-connecting-ip": "203.0.113.20" } },
      ),
    );
    const body = await response.json();

    expect(response.status).toBe(202);
    expect(body).toMatchObject({ ok: true, skipped: true });
    expect(prisma.event.create).not.toHaveBeenCalled();
  });
});
