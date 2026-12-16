import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/prisma";
import type { Unit } from "@/types/domain";

// Keep the curated plans and galleries, but always use saved inventory prices.
const getSavedPrices = unstable_cache(async () => {
  const [prices, settings] = await Promise.all([
    prisma.unit.findMany({
      where: { isPublished: true, status: { not: "hidden" } },
      select: { id: true, buildingId: true, externalCode: true, price: true, currency: true },
    }),
    prisma.siteSettings.findUnique({
      where: { id: "default" }, select: { priceVisibilityMode: true },
    }),
  ]);
  return { prices, hidden: settings?.priceVisibilityMode === "hidden" };
}, ["pautalia-saved-prices"], {
  revalidate: 300, tags: ["pautalia:inventory", "pautalia:units", "pautalia:settings"],
});

export async function withSavedUnitPrices(units: Unit[]): Promise<Unit[]> {
  try {
    const { prices, hidden } = await getSavedPrices();
    const byId = new Map(prices.map((unit) => [unit.id, unit]));
    const byCode = new Map(prices.map((unit) => [`${unit.buildingId}:${unit.externalCode}`, unit]));
    return units.map((unit) => {
      const saved = byId.get(unit.id) ?? byCode.get(`${unit.buildingId}:${unit.externalCode}`);
      const price = saved?.price ?? 0;
      return { ...unit, price, currency: saved?.currency ?? unit.currency, isPriceVisible: !hidden && price > 0 };
    });
  } catch {
    // Never replace a missing saved price with the generated seed estimate.
    return units.map((unit) => ({ ...unit, price: 0, isPriceVisible: false }));
  }
}
