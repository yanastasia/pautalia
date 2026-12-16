import { describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ upsert: vi.fn(), count: vi.fn() }));
vi.mock("@/lib/prisma", () => ({ prisma: {
  unit: { upsert: mocks.upsert, count: mocks.count },
  building: { upsert: vi.fn() }, floor: { upsert: vi.fn() },
} }));
vi.mock("@/lib/env", () => ({ isProduction: false }));
vi.mock("@/lib/admin-inventory-seed-parking", () => ({ seedParkingInventory: vi.fn() }));

describe("development inventory synchronization", () => {
  it("preserves edited prices and visibility when refreshing apartment content", async () => {
    mocks.count.mockResolvedValue(0);
    const { ensureAdminInventorySeed } = await import("@/lib/admin-inventory-seed");
    await ensureAdminInventorySeed();
    expect(mocks.upsert).toHaveBeenCalled();
    for (const [args] of mocks.upsert.mock.calls) {
      expect(args.update).not.toHaveProperty("price");
      expect(args.update).not.toHaveProperty("isPriceVisible");
      expect(args.create).toHaveProperty("price");
    }
  });
});
