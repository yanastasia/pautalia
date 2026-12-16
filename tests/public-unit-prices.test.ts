import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { UnitCard } from "@/components/apartments/unit-card";
import { ParkingUnitCard } from "@/components/units/parking-unit-card";
import { formatCurrency } from "@/lib/utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { units } from "@/data/site";

const mocks = vi.hoisted(() => ({ prices: vi.fn(), settings: vi.fn() }));
vi.mock("@/lib/prisma", () => ({ prisma: {
  unit: { findMany: mocks.prices }, siteSettings: { findUnique: mocks.settings },
} }));
vi.mock("next/cache", () => ({ unstable_cache: (callback: () => unknown) => callback }));

describe("saved prices on public inventory", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("React", React);
    mocks.settings.mockResolvedValue({ priceVisibilityMode: "per_unit" });
    mocks.prices.mockResolvedValue(units.filter((unit) => unit.kind === "apartment").map((unit) => ({
      id: unit.id, externalCode: unit.externalCode, buildingId: unit.buildingId,
      price: unit.buildingId === "a" ? 125000 : 145000, currency: "EUR",
    })));
  });

  afterEach(() => vi.unstubAllGlobals());

  it.each(["residence", "park"])("shows the saved price on %s cards and details", async (building) => {
    const { getPublicUnit, listPublicUnits } = await import("@/lib/pautalia-data");
    const listing = await listPublicUnits("en", { building });
    const unit = listing.items[0];
    const expectedPrice = building === "residence" ? 125000 : 145000;
    expect(unit).toMatchObject({ price: expectedPrice, currency: "EUR", isPriceVisible: true });
    expect(renderToStaticMarkup(React.createElement(UnitCard, { unit }))).toContain(formatCurrency(expectedPrice));
    const detail = await getPublicUnit("en", unit.slug);
    expect(detail.item).toMatchObject({ price: expectedPrice, isPriceVisible: true });
  });

  it("filters by the saved price instead of the seed price", async () => {
    const { listPublicUnits } = await import("@/lib/pautalia-data");
    const listing = await listPublicUnits("en", { minPrice: "140000", maxPrice: "150000" });
    expect(listing.items).toHaveLength(6);
    expect(listing.items.every((unit) => unit.buildingId === "b" && unit.price === 145000)).toBe(true);
  });

  it.each([0, null])("keeps price on request for an unset price (%s)", async (price) => {
    mocks.prices.mockResolvedValue(units.map((unit) => ({ ...unit, price })));
    const { listPublicUnits } = await import("@/lib/pautalia-data");
    const listing = await listPublicUnits("en", {});
    expect(listing.items.every((unit) => unit.price === null && !unit.isPriceVisible)).toBe(true);
  });

  it("honors the CMS global hidden setting", async () => {
    mocks.settings.mockResolvedValue({ priceVisibilityMode: "hidden" });
    const { listPublicUnits } = await import("@/lib/pautalia-data");
    const listing = await listPublicUnits("en", { minPrice: "1" });
    expect(listing.items).toHaveLength(0);
  });

  it("does not expose generated seed prices when the database is unavailable", async () => {
    mocks.prices.mockRejectedValue(new Error("Offline"));
    const { listPublicUnits } = await import("@/lib/pautalia-data");
    const listing = await listPublicUnits("en", {});
    expect(listing.items.every((unit) => unit.price === null && !unit.isPriceVisible)).toBe(true);
  });

  it("uses the canonical building and unit code when database IDs differ", async () => {
    mocks.prices.mockResolvedValue(units.map((unit) => ({
      id: `database-${unit.id}`, buildingId: unit.buildingId, externalCode: unit.externalCode, price: 180000, currency: "EUR",
    })));
    const { listPublicUnits } = await import("@/lib/pautalia-data");
    const listing = await listPublicUnits("en", {});
    expect(listing.items.every((unit) => unit.price === 180000)).toBe(true);
  });

  it.each(["residence", "park"])("shows saved parking prices on %s cards and details", async (building) => {
    mocks.prices.mockResolvedValue(units.map((unit) => ({ ...unit, price: 15000 })));
    const { listPublicParkingUnits, getPublicParkingUnit } = await import("@/lib/pautalia-data");
    const listing = await listPublicParkingUnits("en", building);
    const unit = listing[0];
    expect(unit).toMatchObject({ price: 15000, isPriceVisible: true });
    expect(renderToStaticMarkup(React.createElement(ParkingUnitCard, { unit, areaUnitLabel: "sq m" }))).toContain(formatCurrency(15000));
    expect((await getPublicParkingUnit("en", unit.slug)).item.price).toBe(15000);
  });

  it("reports the requested construction progress for both buildings", async () => {
    const { listPublicBuildings } = await import("@/lib/pautalia-data");
    const buildings = await listPublicBuildings("en");
    expect(buildings.map(({ slug, completionPercent }) => ({ slug, completionPercent }))).toEqual([
      { slug: "residence", completionPercent: 70 }, { slug: "park", completionPercent: 20 },
    ]);
  });
});
