"use client";

import Link from "next/link";
import { useLocale } from "@/components/providers/locale-provider";
import { getMessages } from "@/lib/i18n/messages";
import { formatCurrency } from "@/lib/utils";
import type { PublicParkingUnit } from "@/types/public-api";

type ParkingUnitCardProps = {
  unit: PublicParkingUnit;
  areaUnitLabel: string;
};

export function ParkingUnitCard({ unit, areaUnitLabel }: ParkingUnitCardProps) {
  const messages = getMessages(useLocale());
  return (
    <Link href={`/units/${unit.slug}`} className="rounded-[var(--radius-xl)] card-surface p-6 transition hover:shadow-sm">
      <p className="premium-label text-[color:var(--muted)]">{unit.building?.name ?? unit.buildingId.toUpperCase()}</p>
      <h3 className="mt-3 font-serif text-4xl text-[color:var(--ink)]">{unit.code}</h3>
      <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3 text-[0.74rem] font-semibold uppercase tracking-[0.2em] text-[color:var(--muted)]">
        <span>
          {unit.size.toFixed(2)} {areaUnitLabel}
        </span>
        <span>{unit.status}</span>
      </div>
      <p className="mt-5 font-serif text-2xl text-[color:var(--ink)]">
        {unit.isPriceVisible && unit.price !== null ? formatCurrency(unit.price) : messages.common.priceOnRequest}
      </p>
    </Link>
  );
}
