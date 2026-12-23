import { redirect } from "next/navigation";

export default function LegacyPtgBattlesPage({ params }: { params: { slug: string } }) {
  redirect(`/eventos/${encodeURIComponent(params.slug)}?tab=partidas#historial-partidas`);
}
