import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { units } from "@/data/site";

const mocks = vi.hoisted(() => ({ find: vi.fn(), list: vi.fn(), settings: vi.fn(), count: vi.fn() }));
vi.mock("@/lib/prisma", () => ({ prisma: {
  unit: { findFirst: mocks.find, findMany: mocks.list, count: mocks.count },
  siteSettings: { findUnique: mocks.settings },
} }));
vi.mock("next/cache", () => ({ unstable_cache: (callback: () => unknown) => callback }));

function savedUnit(buildingId: string, price: number | null) {
  const unit = units.find((candidate) => candidate.kind === "apartment" && candidate.buildingId === buildingId)!;
  return {
    ...unit, price, isPriceVisible: false,
    building: { id: buildingId, slug: buildingId === "a" ? "residence" : "park", name: "Building" },
    floor: { id: unit.floorId, number: unit.floor },
    areaLivingSqm: unit.area.living, areaSharedSqm: unit.area.shared,
    commonPartsPercent: 0, landPercent: 0, landAreaSqm: 0,
  };
}

describe("database inventory public pricing", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    vi.stubEnv("PAUTALIA_INVENTORY_SOURCE", "database");
    mocks.settings.mockResolvedValue({ priceVisibilityMode: "per_unit" });
    mocks.count.mockResolvedValue(1);
  });
  afterEach(() => vi.unstubAllEnvs());

  it.each(["a", "b"])("shows existing prices in building %s even with the legacy hidden flag", async (buildingId) => {
    const unit = savedUnit(buildingId, 175000);
    mocks.find.mockResolvedValue(unit);
    mocks.list.mockResolvedValue([unit]);
    const { getPublicUnit, listPublicUnits } = await import("@/lib/pautalia-data");
    expect((await getPublicUnit("en", unit.slug)).item).toMatchObject({ price: 175000, isPriceVisible: true });
    const listing = await listPublicUnits("en", { minPrice: "100000" });
    expect(listing.items[0]).toMatchObject({ price: 175000, isPriceVisible: true });
    expect(mocks.list).toHaveBeenCalledWith(expect.objectContaining({ where: expect.not.objectContaining({ isPriceVisible: true }) }));
  });

  it.each([0, null])("keeps an unset price (%s) on request", async (price) => {
    const unit = savedUnit("a", price);
    mocks.find.mockResolvedValue(unit);
    const { getPublicUnit } = await import("@/lib/pautalia-data");
    expect((await getPublicUnit("en", unit.slug)).item).toMatchObject({ price: null, isPriceVisible: false });
  });

  it("keeps globally hidden prices out of details and price-filtered results", async () => {
    mocks.settings.mockResolvedValue({ priceVisibilityMode: "hidden" });
    const unit = savedUnit("b", 175000);
    mocks.find.mockResolvedValue(unit);
    const { getPublicUnit, listPublicUnits } = await import("@/lib/pautalia-data");
    expect((await getPublicUnit("en", unit.slug)).item.price).toBeNull();
    expect((await listPublicUnits("en", { minPrice: "1" })).items).toHaveLength(0);
  });
});
