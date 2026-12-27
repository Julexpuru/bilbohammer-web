import { FACTIONS } from "@/lib/games";
import { canonicalFactionLabel } from "../faction-names";
import { plans } from "./ptg-map";

// Referencias de los índices de Wahapedia, AoS 4. Las bases locales prevalecen.
// Son sugerencias de libros y senderos, no validan la elegibilidad de una unidad.
export const wildsUrl = "https://wahapedia.ru/aos4/the-rules/blighted-wilds/";
export const battlePlans = plans.map(plan => plan.name);

type Reference = {
  slug: string;
  paths: string[];
  traits: string[];
  artefacts: string[];
  spells?: string[];
  prayers?: string[];
  manifestations?: string[];
};

const books: Record<string, Reference> = {
  bladesofkhorne: {slug: "blades-of-khorne", paths: ["Path of The Slaughterer", "Path of Brazen Butchery"], traits: ["Slaughterers of Thousands"], artefacts: ["Murderous Artefacts"], prayers: ["Blood Blessings of Khorne"], manifestations: ["Judgements of Khorne"]},
  citiesofsigmar: {slug: "cities-of-sigmar", paths: ["Path of The Commander", "Path of The Castelite"], traits: ["Sentinels of Order"], artefacts: ["Treasures of the Cities"], spells: ["Spells of the Collegiate Arcane"], prayers: ["Scriptures of Sigmar"]},
  daughtersofkhaine: {slug: "daughters-of-khaine", paths: ["Path of The Demagogue", "Path of The Blood Witch"], traits: ["Paragons of Murder"], artefacts: ["Gifts of Morathi"], spells: ["Lore of Shadows"], prayers: ["Prayers of the Khainite Cult"], manifestations: ["Manifestations of Khaine"]},
  disciplesoftzeench: {slug: "disciples-of-tzeentch", paths: ["Path of Madness", "Path of Mutation"], traits: ["Champions of Destiny"], artefacts: ["Fated Artefacts"], spells: ["Lore of Fate", "Lore of Change"], manifestations: ["Manifestations of Tzeentch"]},
  flesheaters: {slug: "flesh-eater-courts", paths: ["Path of Royalty", "Path of The Subjects"], traits: ["Regal Dispositions"], artefacts: ["The Royal Treasury"], spells: ["Lore of Madness"], prayers: ["Rites of Delusion"], manifestations: ["Manifested Insanity"]},
  khazalite_holds: {
    slug: "khazalite-holds",
    paths: ["Path of Karak Nobility", "Path of the Clanfolk"],
    traits: ["Revered Duardin Attributes"], artefacts: ["Heirlooms of the Karaks"],
    spells: ["Resonance of the Runes", "Reverberations of the Runes"],
    prayers: ["Ancestor God Recitations", "Vulkyn Gifts"], manifestations: ["Magmic Invocations"],
  },
  gloomspite: {slug: "gloomspite-gitz", paths: ["Path of The Gitboss", "Path of The Dank Hordes"], traits: ["Blessings of the Bad Moon"], artefacts: ["Troglodytic Treasures"], spells: ["Lore of the Clammy Dank", "Lore of Frazzlegit", "Lore of the Little Waaagh!"], manifestations: ["Dank Manifestations"]},
  hedonitesofslaanesh: {slug: "hedonites-of-slaanesh", paths: ["Path of The Princeling", "Path of The Hedonist"], traits: ["The Dark Prince’s Beloved"], artefacts: ["Coveted Treasures"], spells: ["Lore of Extravagance"], manifestations: ["Manifestations of Depravity"]},
  helmsmithsofhashut: {slug: "helsmiths-of-hashut", paths: ["Path of The Overlord", "Path of The Hashutite"], traits: ["Tyrants and Overseers"], artefacts: ["Dark Gifts of Hashut"], spells: ["Lore of Infernal Power"], prayers: ["Prayers of the Scorched Sect"]},
  idoneth: {slug: "idoneth-deepkin", paths: ["Path of The Perpetual Deep", "Path of The Enclave"], traits: ["Champions of the Tides"], artefacts: ["Relics of the Abyss"], spells: ["Lore of the Deeps"], manifestations: ["Lore of the Abyss"]},
  ironjawz: {slug: "ironjawz", paths: ["Path of Da Most Brutal", "Path of Da Smasha"], traits: ["Brutal Warlords"], artefacts: ["Da Boss’s Hoard"], spells: ["Lore of the Weird"], prayers: ["Warbeats"], manifestations: ["Manifestations of Gorkamorka"]},
  kharadron: {slug: "kharadron-overlords", paths: ["Path of The Magnate", "Path of The Privateer", "Path of The Skyfleet"], traits: ["Lords of the Sky-fleets"], artefacts: ["Inventions of the Sky-Ports"]},
  kruleboyz: {slug: "kruleboyz", paths: ["Path of The Most Kunnin'", "Path of Da Sneak"], traits: ["Kunnin’ Warlords"], artefacts: ["Krule Artefacts"], spells: ["Lore of the Swamp"], manifestations: ["Manifestations of Gorkamorka"]},
  lumineth: {slug: "lumineth-realm-lords", paths: ["Path of the Luminary", "Path of the Enlightened"], traits: ["Facets of Brilliance", "Aspects of Enlightenment"], artefacts: ["Heirlooms of Hysh"], spells: ["Lore of Hysh", "Lore of the Awakened Realms", "Lore of Prismatic Resonance"], manifestations: ["Manifestations of Hysh"]},
  maggothkinofnurgle: {slug: "maggotkin-of-nurgle", paths: ["Path of Rancidity", "Path of the Foetid Disciples"], traits: ["Avatars of Corruption"], artefacts: ["Boons of Nurgle"], spells: ["Lore of Malignance"], prayers: ["Lore of Virulence"]},
  nighthaunt: {slug: "nighthaunt", paths: ["Path of The Judge", "Path of Torment"], traits: ["Shades of Death"], artefacts: ["Relics of the Underworlds"], spells: ["Lore of the Underworlds"], manifestations: ["Infernal Sorceries"]},
  ogors: {slug: "ogor-mawtribes", paths: ["Path of The Mawchief", "Path of The Plunderer"], traits: ["Traits of Endless Hunger"], artefacts: ["Plunder of the Mawtribes"], spells: ["Lore of Gut Magic"], prayers: ["Lore of the Everwinter"]},
  ossiarchbonerippers: {slug: "ossiarch-bonereapers", paths: ["Path of The Conqueror", "Path of The Legion"], traits: ["Imbuements of the Tithe-Reapers"], artefacts: ["Relics of the Empire"], spells: ["Lore of Ossian Sorcery"], manifestations: ["Horrors of the Necropolis"]},
  seraphon: {slug: "seraphon", paths: [], traits: ["Celestial Disciplines"], artefacts: ["Treasures of The Old Ones"], spells: ["Lore of Celestial Manipulation"], prayers: ["Prayers to The Old Ones"]},
  skaven: {slug: "skaven", paths: ["Path of The Master", "Path of The Swarm"], traits: ["Devious Machinations"], artefacts: ["Relics of Ruin"], spells: ["Lore of Ruin"], prayers: ["Noxious Prayers"], manifestations: ["Manifestations of Doom"]},
  slavestodarkness: {slug: "slaves-to-darkness", paths: ["Path of The Dark Champion", "Path of Ambition"], traits: ["Ruinous Overlords"], artefacts: ["Infernal Treasures"], spells: ["Lore of the Damned"], manifestations: ["Manifestations of Malevolence"]},
  sonsofbehemath: {slug: "sons-of-behemat", paths: ["Path of The Footslogger", "Path of The Heel"], traits: ["Big Personalities"], artefacts: ["Titanic Trophies"], spells: ["Lore of Behemat"], prayers: ["Prayers of the World Titan"]},
  soulblight: {slug: "soulblight-gravelords", paths: ["Path of The Undying", "Path of Revenant"], traits: ["The Cursed Bloodlines"], artefacts: ["Deathly Heirlooms"], spells: ["Lore of Undeath"], manifestations: ["Manifestations of the Grave"]},
  stormcast: {slug: "stormcast-eternals", paths: ["Path of The Storm", "Path of The Redeemer"], traits: ["Aspects of Azyr"], artefacts: ["Artefacts of the Tempest"], spells: ["Lore of the Storm"], prayers: ["Prayers of the Stormhosts"], manifestations: ["Manifestations of the Storm"]},
  sylvaneth: {slug: "sylvaneth", paths: ["Path of The Verdant Lord", "Path of The Sylvan Sentinel"], traits: ["Aspects of Renewal"], artefacts: ["Relics of Nature"], spells: ["Lore of the Deepwood"], prayers: ["Lore of the Spirit-Song"], manifestations: ["Manifestations of the Deepwood"]},
};

const normalize = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

export function ptgOptions(faction: string) {
  const name = normalize(canonicalFactionLabel(faction));
  const match = FACTIONS.aos.find(f => [f.id, f.name, books[f.id]?.slug ?? f.id].some(s => normalize(s) === name));
  const book = match ? books[match.id] : undefined;
  const lumineth = match?.id === "lumineth";
  const spells = [
    "Saber de los bosques desbocados", "Escudo de maleza", "Alterar los humores", "Espiral sanadora",
    "Despertar a los carnívoros", "Tierras cambiantes", "Paso forestal", ...(book?.spells ?? []),
    ...(lumineth ? ["Faro de Hysh", "Calor abrumador", "Refracción penetrante", "Erosión concentrada", "Empuje elemental", "Escudo del reino"] : []),
  ];
  const prayers = [
    "Plegarias del alma de Jade", "Paso ligero", "Renacimiento de jade", "La naturaleza enfurecida",
    "Ilusión arraigada", "Flor regeneradora", "Calma soporífera", ...(book?.prayers ?? []),
  ];
  const manifestations = [...(book?.manifestations ?? []), ...(lumineth ? ["Piedras gemelas de Hysh", "Runa de petrificación", "Santuario de Amyntok"] : [])];
  const traits = ["Bendición de la magia antigua", "Superviviente curtido", "Constructor decidido", "Perturbador arcano", "Fuerza del roble de hierro", "Terror natural",
    ...(book?.traits ?? []), ...(lumineth ? ["Maestro táctico", "Acólito de las runas", "Comandante impecable"] : [])];
  const artefacts = ["Báculo de jade maldito", "Guanteletes de espinas", "Arco del príncipe", "Escudo de corteza", "Filtro revitalizante", "Vaina arcana",
    ...(book?.artefacts ?? []), ...(lumineth ? ["Piedra del fénix", "Vara de plata", "Piedra guía"] : [])];
  const improvements = [...traits, ...artefacts];
  return {
    spells, prayers, manifestations, improvements,
    paths: [
      "Druida de Thyria", "Maestro del sacrificio", "Hijos del bosque", "Forestales", ...(book?.paths ?? []),
      "Alquimista", "Leñador",
      // Ascension y Ravaged Coast. Las bases del evento determinan las opciones disponibles.
      "Guerrero", "Líder", "Mago", "Devoto", "Defensor", "Atacante",
      "Pendenciero", "Gobernante", "Duelista", "Belicista", "Hechicero", "Conjurador", "Fanático",
      "Invocador", "Coloso", "Dragón de caballería", "Guardián", "Baluarte", "Caballero", "Manada",
      "Behemot", "Artillero",
    ],
    url: book ? `https://wahapedia.ru/aos4/factions/${book.slug}/` : null,
  };
}
