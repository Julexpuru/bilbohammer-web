export const GENERAL_EVENT_FORMAT = "GENERAL";
export const LEGACY_PALADIN_EVENT_ID = "cmpzhic5l000pn53sc6hwy9k6";

type EventFormat = { value: string; label: string; type: string; game: string };

// Los identificadores son estables: pueden usarse para especializar comportamiento en el futuro.
const SPECIFIC_FORMATS: readonly EventFormat[] = [
  { value: "AOS_ANARKA_26_27", label: "AoS Anarka 26/27", type: "LEAGUE", game: "aos" },
  { value: "PALADIN", label: "Liga Paladín", type: "LEAGUE", game: "w40k" },
  { value: "PATH_TO_GLORY_BLIGHTED_WILDS", label: "Path to Glory: Blighted Wilds", type: "NARRATIVE", game: "aos" },
];

export function getEventFormats(type: string, game: string | null | undefined) {
  const gameKey = (game ?? "").trim().toLowerCase();
  return [
    { value: GENERAL_EVENT_FORMAT, label: "General" },
    ...SPECIFIC_FORMATS.filter((format) => format.type === type && format.game === gameKey),
  ];
}

export function isEventFormatValid(format: string, type: string, game: string | null | undefined) {
  return getEventFormats(type, game).some((option) => option.value === format);
}

export function eventFormatLabel(format: string, type: string, game: string | null | undefined) {
  return getEventFormats(type, game).find((option) => option.value === format)?.label ?? format;
}

/** Salvaguarda temporal para la liga en curso, incluso si sigue marcada como General. */
export function isPaladinEvent(event: { id: string; type: string; format: string; game: { slug: string; legacyEnumKey?: string | null } | null }) {
  const is40k = event.game?.slug.toLowerCase() === "w40k" || event.game?.legacyEnumKey?.toUpperCase() === "W40K";
  return event.type === "LEAGUE" && Boolean(is40k) && (event.format === "PALADIN" || event.id === LEGACY_PALADIN_EVENT_ID);
}
