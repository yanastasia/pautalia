import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Unit } from "@/types/domain";

const mocks = vi.hoisted(() => ({
  getUserType: vi.fn().mockResolvedValue("internal"),
  getLocale: vi.fn().mockResolvedValue("en"),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/access-control", () => ({ getUserType: mocks.getUserType }));
vi.mock("@/lib/i18n/server", () => ({ getLocale: mocks.getLocale }));
vi.mock("@/lib/public-unit-prices", () => ({ withSavedUnitPrices: async (units: Unit[]) => units }));

import {
  fetchAllPautaliaUnits, fetchPautaliaBuilding, fetchPautaliaBuildings,
  fetchPautaliaParkingUnit, fetchPautaliaParkingUnits, fetchPautaliaUnit,
} from "@/lib/public-api";
import { generateMetadata as buildingMetadata } from "@/app/buildings/[id]/page";
import { generateMetadata as unitMetadata } from "@/app/units/[id]/page";

describe("public building names for signed-in admins", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getUserType.mockResolvedValue("internal");
    mocks.getLocale.mockResolvedValue("en");
  });

  it.each(["en", "bg"] as const)("keeps brand names in %s inventory and details", async (locale) => {
    const names = locale === "en" ? ["Residence", "Park"] : ["Резиденс", "Парк"];
    const buildings = await fetchPautaliaBuildings(locale);
    expect(buildings.map((building) => building.name)).toEqual(names);
    for (const [index, building] of buildings.entries()) {
      expect((await fetchPautaliaBuilding(locale, building.slug)).item.name).toBe(names[index]);
      const units = await fetchAllPautaliaUnits(locale, { building: building.slug });
      expect(units.length).toBeGreaterThan(0);
      expect(units.every((unit) => unit.building?.name === names[index])).toBe(true);
      expect((await fetchPautaliaUnit(locale, units[0].slug)).building?.name).toBe(names[index]);
      const parking = await fetchPautaliaParkingUnits(locale, building.slug);
      expect(parking.every((unit) => unit.building?.name === names[index])).toBe(true);
      expect((await fetchPautaliaParkingUnit(locale, parking[0].slug)).building?.name).toBe(names[index]);
    }
  });

  it.each(["en", "bg"] as const)("keeps brand names in %s building page titles", async (locale) => {
    mocks.getLocale.mockResolvedValue(locale);
    for (const [slug, title] of locale === "en"
      ? [["residence", "Residence"], ["park", "Park"]]
      : [["residence", "Резиденс"], ["park", "Парк"]]) {
      expect((await buildingMetadata({ params: Promise.resolve({ id: slug }) })).title).toBe(title);
    }
  });

  it.each(["en", "bg"] as const)("uses brand names in %s parking descriptions", async (locale) => {
    mocks.getLocale.mockResolvedValue(locale);
    for (const [id, name] of locale === "en"
      ? [["a-pm-01", "Residence"], ["b-pm-01", "Park"]]
      : [["a-pm-01", "резиденс"], ["b-pm-01", "парк"]]) {
      const metadata = await unitMetadata({ params: Promise.resolve({ id }) });
      expect(metadata.description).toContain(name);
    }
  });
});
