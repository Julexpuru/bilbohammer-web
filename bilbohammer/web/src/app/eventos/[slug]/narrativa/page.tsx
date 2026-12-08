import { redirect } from "next/navigation";

export default function NarrativePage({ params }: { params: { slug: string } }) {
  redirect(`/eventos/${encodeURIComponent(params.slug)}?tab=campana`);
}
