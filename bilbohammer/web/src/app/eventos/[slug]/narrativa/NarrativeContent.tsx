import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { resolveSessionUserId } from "@/lib/event-registrations";
import { extractEventIdFromSlug, buildEventSlug } from "@/lib/events/slug";
import { userCanEditEvent } from "@/lib/roles";
import { readMap, type MapData } from "@/lib/events/narrative-map";
import ImageField from "./ImageField";
import CampaignEditor from "./CampaignEditor";
import { readCampaignBlocks } from "@/lib/events/campaign-blocks";
import { ArticleWithPreview } from "@/app/novedades/ArticleBody";
import CampaignMap from "./CampaignMap";
import PtgMap from "../ptg/PtgMap";
import { mayMoveGeneral, planIndex, unlockedPlans } from "@/lib/events/ptg-map";
import { saveChapter, deleteChapter, saveGeneral, deleteGeneral, moveGeneral } from "./actions";

const field = "w-full rounded-lg border border-white/10 bg-black/40 p-2 text-sm";
const button = "rounded-full border border-white/20 px-4 py-2 text-sm hover:bg-white/10";
const card = "space-y-4 rounded-2xl border border-white/10 bg-black/20 p-3 sm:p-5";

export default async function NarrativeContent({ slug: inputSlug, section }: { slug: string; section: "campana" | "capitulos" | "generales" | "mapa" }) {
  const event = await prisma.event.findUnique({
    where: { id: extractEventIdFromSlug(inputSlug) },
    include: { registrations: { where: { status: { not: "CANCELLED" } }, orderBy: { playerName: "asc" } }, narrative: { include: { chapters: { orderBy: [{ position: "asc" }, { id: "asc" }] }, generals: { include: { registration: true }, orderBy: { name: "asc" } }, mapSnapshots: { include: { chapter: { select: { title: true, published: true } } }, orderBy: { createdAt: "desc" } } } } },
  });
  if (!event || event.type !== "NARRATIVE") notFound();
  const session = await auth();
  const canManage = await userCanEditEvent(session, event.id);
  const userId = resolveSessionUserId(session);
  const campaign = event.narrative;
  const slug = buildEventSlug(event.id, event.title);
  const hidden = <><input type="hidden" name="eventId" value={event.id} /><input type="hidden" name="slug" value={slug} /></>;
  const registrations = event.registrations;
  const generals = campaign?.generals ?? [];
  const ownRegistration = userId == null ? null : registrations.find(r => r.userId === userId);
  const canAddGeneral = canManage || (ownRegistration && !generals.some(g => g.registrationId === ownRegistration.id));
  const introduction = section === "campana" ? readCampaignBlocks(campaign?.introductionBlocks, campaign?.introduction) : [];
  const isPtgMap = section === "mapa" && campaign?.showMap && event.format === "PATH_TO_GLORY_BLIGHTED_WILDS";
  const battles = isPtgMap ? await prisma.ptgBattle.findMany({
    where: { eventId: event.id, status: "APPROVED" },
    select: { status: true, battlePlan: true, outcome: true, playerRegistrationId: true, rivalRegistrationId: true },
  }) : [];
  const generalForm = (general?: typeof generals[number]) => <form action={saveGeneral} className="space-y-3">
    {hidden}{general && <input type="hidden" name="id" value={general.id} />}
    <label className="block text-sm">Nombre<input className={field} name="name" required maxLength={200} defaultValue={general?.name} /></label>
    <label className="block text-sm">Ejército o facción<input className={field} name="faction" maxLength={200} defaultValue={general?.faction ?? ""} /></label>
    {canManage && <label className="block text-sm">Participante vinculado<select className={field} name="registrationId" defaultValue={general?.registration?.status === "CANCELLED" ? "" : general?.registrationId ?? ""}><option value="">Sin vincular</option>{registrations.map((r) => <option key={r.id} value={r.id}>{r.playerName}</option>)}</select>{general?.registration?.status === "CANCELLED" && <span className="block text-amber-300">La inscripción vinculada está cancelada; selecciona una inscripción activa o deja la ficha sin vincular.</span>}</label>}
    <ImageField name="imageUrl" initial={general?.imageUrl} eventId={event.id} generalId={general?.id} />
    <label className="block text-sm">Trasfondo<textarea className={field} name="background" rows={5} defaultValue={general?.background ?? ""} /></label>
    <label className="block text-sm">Evolución<textarea className={field} name="evolution" rows={5} defaultValue={general?.evolution ?? ""} /></label>
    <button className={button}>Guardar general</button>
  </form>;
  const chapterForm = (chapter?: NonNullable<typeof campaign>["chapters"][number]) => <form action={saveChapter} className="space-y-3">
    {hidden}{chapter && <input type="hidden" name="id" value={chapter.id} />}
    <label className="block text-sm">Título<input className={field} name="title" required maxLength={200} defaultValue={chapter?.title} /></label>
    <label className="block text-sm">Orden<input className={field} name="position" type="number" min="0" max="10000" defaultValue={chapter?.position ?? 0} /></label>
    <label className="block text-sm">Contenido<textarea className={field} name="body" required rows={7} defaultValue={chapter?.body} /></label>
    <label className="block text-sm"><input type="checkbox" name="published" defaultChecked={chapter?.published ?? false} /> Publicado</label>
    <button className={button}>Guardar capítulo</button>
  </form>;
  return <div className="space-y-6">
    {section === "campana" && canManage && <details className={card}>
      <summary className="cursor-pointer font-semibold">Configurar campaña</summary>
      <CampaignEditor eventId={event.id} slug={slug} initial={introduction}
        showChapters={campaign?.showChapters ?? true} showGenerals={campaign?.showGenerals ?? true} showMap={campaign?.showMap ?? false} />
    </details>}
    {section === "campana" && (introduction.length
      ? <section className={card + " [overflow-wrap:anywhere]"}><h2 className="text-xl font-semibold">Trasfondo</h2><ArticleWithPreview blocks={introduction} /></section>
      : <p className="text-sm text-[var(--muted)]">El trasfondo de la campaña estará disponible próximamente.</p>)}
    {section === "capitulos" && (campaign?.showChapters ?? true) && <section className="space-y-4"><h2 className="text-xl font-semibold">Capítulos</h2>
      {(campaign?.chapters ?? []).filter((c) => c.published || canManage).map((chapter) => <article key={chapter.id} className={card}><h3 className="text-lg font-semibold">{chapter.title} {!chapter.published && <span className="text-sm text-amber-300">(borrador)</span>}</h3><p className="whitespace-pre-wrap">{chapter.body}</p>{canManage && <><details><summary className="cursor-pointer">Editar</summary>{chapterForm(chapter)}</details><form action={deleteChapter}>{hidden}<input type="hidden" name="id" value={chapter.id} /><button className={button}>Eliminar capítulo</button></form></>}</article>)}
      {canManage && <details className={card}><summary className="cursor-pointer">Añadir capítulo</summary>{chapterForm()}</details>}
    </section>}
    {section === "generales" && (campaign?.showGenerals ?? true) && <section className="space-y-4"><h2 className="text-xl font-semibold">Generales</h2>
      {canAddGeneral && <details className={card}>
        <summary className="cursor-pointer font-semibold">Añadir general</summary>
        {!canManage && <p className="text-sm text-[var(--muted)]">El general quedará vinculado a tu inscripción. Podrás editar su ficha cuando quieras.</p>}
        {generalForm()}
      </details>}
      <div className="grid items-start gap-4 sm:grid-cols-2">{generals.map((general) => { const owns = userId != null && general.registration?.userId === userId && general.registration.status !== "CANCELLED"; return <details key={general.id} className={card}>
        <summary className="cursor-pointer list-none"><span className="flex items-center gap-4">{general.imageUrl && <img src={general.imageUrl} alt={`Retrato de ${general.name}`} className="h-20 w-20 rounded-full object-cover" />}<span><span className="block text-lg font-semibold">{general.name}</span>{general.faction && <span className="block text-sm">{general.faction}</span>}<span className="text-sm text-[var(--muted)]">Ver detalle</span></span></span></summary>
        {general.background && <><h4 className="font-semibold">Trasfondo</h4><p className="whitespace-pre-wrap">{general.background}</p></>}{general.evolution && <><h4 className="font-semibold">Evolución</h4><p className="whitespace-pre-wrap">{general.evolution}</p></>}
        {(canManage || owns) && <details><summary className="cursor-pointer">Editar general</summary>{generalForm(general)}</details>}
        {canManage && <form action={deleteGeneral}>{hidden}<input type="hidden" name="id" value={general.id} /><button className={button}>Eliminar general</button></form>}
      </details>; })}</div>
    </section>}
    {section === "mapa" && campaign?.showMap && <section className={card}><h2 className="text-xl font-semibold">Mapa de campaña</h2>
      {isPtgMap && <PtgMap eventId={event.id} canManage={canManage}
        unmatched={canManage ? [...new Set(battles.filter(b => planIndex(b.battlePlan) < 0).map(b => b.battlePlan))] : []}
        generals={generals.filter(g => canManage || g.registration?.status !== "CANCELLED").map(g => ({
          id: g.id, name: g.name, imageUrl: g.imageUrl, node: g.ptgNode,
          mine: userId != null && userId === g.registration?.userId,
          movable: mayMoveGeneral(canManage, userId, g.registration),
          unlocked: unlockedPlans(g.registrationId, battles),
        }))} />}
      {(!isPtgMap || campaign.mapImageUrl || campaign.mapSnapshots.length > 0) && <div className="space-y-4">
      {isPtgMap && <h3 className="text-lg font-semibold">Mapa libre de la campaña</h3>}
      <CampaignMap key={campaign.mapRevision} imageUrl={campaign.mapImageUrl} map={readMap(campaign.mapData)} revision={campaign.mapRevision} generals={generals.map(({ id, name, imageUrl, mapX, mapY }) => ({ id, name, imageUrl, mapX, mapY }))} snapshots={campaign.mapSnapshots.filter((s) => canManage || !s.chapter || s.chapter.published).map((s) => ({ id: s.id, title: s.title, chapter: s.chapter?.title ?? null, createdAt: s.createdAt.toISOString(), state: s.state as unknown as { imageUrl: string; map: MapData; generals: { id: string; name: string; imageUrl: string | null; mapX: number | null; mapY: number | null }[] } }))} chapters={campaign.chapters.filter((c) => c.published).map(({ id, title }) => ({ id, title }))} canManage={canManage} eventId={event.id} slug={slug} />
      {canManage && <details><summary className="cursor-pointer">Situar generales en el mapa</summary><p className="my-2 text-sm">Indica la posición horizontal y vertical en porcentaje, de 0 a 100. Déjalas vacías para ocultar el marcador.</p><div className="space-y-3">{generals.map((g) => <form action={moveGeneral} key={g.id} className="flex flex-wrap items-end gap-2">{hidden}<input type="hidden" name="id" value={g.id} /><span>{g.name}</span><label className="text-sm">Horizontal<input className={field} type="number" step="0.1" min="0" max="100" name="x" defaultValue={g.mapX ?? ""} /></label><label className="text-sm">Vertical<input className={field} type="number" step="0.1" min="0" max="100" name="y" defaultValue={g.mapY ?? ""} /></label><button className={button}>Guardar posición</button></form>)}</div></details>}
      </div>}
    </section>}
  </div>;
}
