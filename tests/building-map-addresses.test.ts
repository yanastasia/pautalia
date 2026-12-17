import { describe, expect, it } from "vitest";
import { getBuildingGeoBySlug, getBuildingMapMarkers, listBuildingGeos } from "@/lib/building-geo";

const buildings = [
  { id: "a", slug: "residence", name: "Residence" },
  { id: "b", slug: "park", name: "Park" },
];

describe("localized building map addresses", () => {
  it.each([
    ["residence", "bg", 'ул. "Панайот Волов", Кюстендил'],
    ["park", "bg", 'ул. "Георги Тертер", Кюстендил'],
    ["residence", "en", "Panayot Volov Street, Kyustendil"],
    ["park", "en", "Georgi Terter Street, Kyustendil"],
  ] as const)("uses the %s address in %s", (slug, locale, address) => {
    expect(getBuildingGeoBySlug(slug, locale)?.address).toBe(address);
  });

  it.each(["bg", "en"] as const)("localizes all listed addresses in %s", (locale) => {
    const addresses = listBuildingGeos(locale).map((geo) => geo.address);
    expect(addresses).toHaveLength(2);
    for (const address of addresses) {
      if (locale === "bg") {
        expect(address).toContain("Кюстендил");
        expect(address).not.toContain("Kyustendil");
      } else {
        expect(address).toContain("Street, Kyustendil");
        expect(address).not.toMatch(/[А-Яа-я]/);
      }
    }
  });

  it.each(["bg", "en"] as const)("separates the marker label and %s address with a real line break", (locale) => {
    const localized = buildings.map((building, index) => ({
      ...building, name: locale === "bg" ? ["Резиденс", "Парк"][index] : building.name,
    }));
    const markers = getBuildingMapMarkers(localized, locale);
    expect(markers).toHaveLength(2);
    markers.forEach((marker, index) => {
      const address = getBuildingGeoBySlug(localized[index].slug, locale)!.address;
      expect(marker.popup).toBe(`${localized[index].name}\n${address}`);
      expect(marker.popup).not.toContain("<br");
      expect(marker).toMatchObject({ id: localized[index].id, label: localized[index].name });
    });
  });

  it("skips buildings without map coordinates", () => {
    expect(getBuildingMapMarkers([{ id: "unknown", slug: "unknown", name: "Unknown" }], "bg")).toEqual([]);
  });
});
