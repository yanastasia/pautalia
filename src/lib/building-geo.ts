import { defaultLocale, type Locale } from "@/lib/i18n/config";
import type { PublicBuilding } from "@/types/public-api";

export type BuildingGeo = {
  slug: "residence" | "park";
  lat: number;
  lng: number;
  address: string;
  markerColor: string;
};

type LocalizedBuildingGeo = Omit<BuildingGeo, "address"> & { address: Record<Locale, string> };

const buildingGeo: LocalizedBuildingGeo[] = [
  {
    slug: "residence",
    lat: 42.2907222,
    lng: 22.6936944,
    address: {
      bg: 'ул. "Панайот Волов", Кюстендил',
      en: "Panayot Volov Street, Kyustendil",
    },
    markerColor: "#c77d4f",
  },
  {
    slug: "park",
    lat: 42.2865833,
    lng: 22.6980556,
    address: {
      bg: 'ул. "Георги Тертер", Кюстендил',
      en: "Georgi Terter Street, Kyustendil",
    },
    markerColor: "#3f7d6f",
  },
];

export function listBuildingGeos(locale: Locale = defaultLocale): BuildingGeo[] {
  return buildingGeo.map((geo) => ({ ...geo, address: geo.address[locale] }));
}

export function getBuildingGeoBySlug(slug: string, locale: Locale = defaultLocale) {
  return listBuildingGeos(locale).find((item) => item.slug === slug) ?? null;
}

export function getBuildingMapMarkers(buildings: Pick<PublicBuilding, "id" | "slug" | "name">[], locale: Locale) {
  return buildings.flatMap((building) => {
    const geo = getBuildingGeoBySlug(building.slug, locale);
    if (!geo) return [];
    return [{
      id: building.id,
      lat: geo.lat,
      lng: geo.lng,
      label: building.name,
      popup: `${building.name}\n${geo.address}`,
      color: geo.markerColor,
    }];
  });
}
