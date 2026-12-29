// Reference only. No match state is written from this panel.
const ruleCards = [
  [
    "Placajes",
    "¿Cuántos dados de placaje?",
    "Compara la fuerza con apoyos. Igual fuerza → 1 dado. Fuerza superior → 2. Más del doble → 3. El entrenador con más fuerza elige el resultado.\nEjemplo · FU 6 contra 3 son dos dados. FU 7 contra 3 son tres.",
    "bloqueo block dados",
  ],
  [
    "Placajes",
    "Apoyos en ataque y defensa",
    "Cada apoyo válido suma 1 a la fuerza del compañero. El atacante recibe apoyo de quien marca al defensor y el defensor de quien marca al atacante. Si otro rival marca al ayudante, este normalmente no aporta apoyo.",
    "asistencias fuerza assist defensa",
  ],
  [
    "Placajes",
    "Ambos derribados y defensor cede",
    "En ambos derribados, cada jugador con Placar puede seguir de pie. En defensor cede, Esquivar permite convertir el derribo en empujón salvo que se anule la habilidad. Un defensor derribado directo no se evita con Esquivar.",
    "block dodge placar esquivar empujar",
  ],
  [
    "Faltas",
    "Falta y expulsión",
    "Una falta por turno contra un rival adyacente tumbado o aturdido. A los 2D6 de armadura suma los apoyos ofensivos y resta los defensivos. Dobles naturales en armadura o heridas implican expulsión y cambio de turno, salvo excepciones.",
    "dobles arbitro falta foul",
  ],
  [
    "Faltas",
    "Protestar la expulsión · D6",
    "1 → Sigue expulsado y el entrenador pierde el derecho a protestar el resto del partido.\n2–5 → Sigue expulsado.\n6 → Vuelve a su casilla. Se mantiene el cambio de turno.",
    "protesta arbitro",
  ],
  [
    "Lesiones",
    "Armadura y heridas · 2D6",
    "Si el resultado modificado iguala o supera la armadura, tira heridas.\n2–7 → Aturdido.\n8–9 → KO.\n10+ → Baja. Consulta la tabla de bajas en liga.",
    "lesion daño av herida baja",
  ],
  [
    "Lesiones",
    "Escurridizo · heridas especiales",
    "2–6 → Aturdido.\n7–8 → KO.\n9 → Contusión sin tirar D16.\n10+ → Baja con tirada en liga.",
    "stunty escurridizos",
  ],
  [
    "Lesiones",
    "Bajas de liga · D16",
    "1–8 → Contusión, sin ausencia posterior.\n9–10 → Se pierde el próximo partido.\n11–12 → Además, lesión persistente.\n13–14 → Ausencia y pérdida de atributo.\n15–16 → Muerte.\nCada lesión persistente previa añade 1 a la tirada de baja.",
    "lesion permanente secuela muerte baja",
  ],
  [
    "Lesiones",
    "Secuela permanente · D6",
    "Empeora un punto el atributo indicado.\n1–2 → Armadura.\n3 → Movimiento.\n4 → Pase.\n5 → Agilidad.\n6 → Fuerza.",
    "reduccion perdida lesión atributo",
  ],
  [
    "Lesiones",
    "¿Cuándo vuelve un KO?",
    "Al final de la entrada, tira un D6 por cada jugador KO. Con 4+ pasa a reservas. Si falla, continúa KO y podrá intentarlo al terminar otra entrada.",
    "inconsciente recuperación",
  ],
  [
    "Balón",
    "Pase · modificadores de precisión",
    "Rápido → 0. Corto → −1. Largo → −2. Bomba larga → −3. Resta además 1 por cada rival que marque al lanzador. Comprueba el clima y las habilidades antes de resolver.",
    "pasar lanzamiento distancia",
  ],
  [
    "Balón",
    "Esquiva y esfuerzo",
    "Para esquivar al salir de una casilla marcada, prueba agilidad con −1 por cada rival que marque la casilla de destino. Para un esfuerzo normal necesitas 2+ por casilla adicional, hasta dos casillas. Con ventisca aplica −1 al esfuerzo.",
    "esquivar movimiento rush a por ellos",
  ],
  [
    "Clima",
    "Tiempo · 2D6",
    "2 · Calor sofocante → Al terminar la entrada, un único D3 determina cuántos jugadores de cada equipo que estaban en el campo se perderán la próxima entrada al azar.\n3 · Sol → −1 a pruebas de pase.\n4–10 · Perfecto → Sin cambios.\n11 · Lluvia → −1 al recoger, atrapar o interceptar.\n12 · Ventisca → −1 a esfuerzos y solo pases rápidos o cortos.",
    "meteorología clima tiempo",
  ],
  [
    "Liga",
    "Puntos de estrella y MVP",
    "Pase completado válido → 1 PE.\nIntercepción o baja válida causada por placaje → 2 PE. Las faltas no dan PE por baja.\nTouchdown → 3 PE.\nMVP → 4 PE. Marca seis candidatos que hayan jugado para el sorteo.",
    "experiencia spp td puntos estrella",
  ],
  ...[
    "Un soborno por equipo para usar antes de acabar el partido.",
    "Si el equipo que patea está en turno 6, 7 u 8, ambos retroceden un turno. En otro caso avanzan uno.",
    "El equipo que patea puede recolocar hasta D3+3 jugadores libres respetando el despliegue.",
    "Un jugador libre del equipo receptor puede situarse donde caerá el balón.",
    "D6 más animadoras. El ganador tiene un apoyo ofensivo adicional en su primer placaje del turno siguiente. Empate beneficia a ambos.",
    "D6 más ayudantes. El ganador obtiene una segunda oportunidad para esta entrada. Empate beneficia a ambos.",
    "Repite el clima. Si sale tiempo perfecto, dispersa tres veces el balón antes de aterrizar.",
    "El receptor puede mover una casilla hasta D3+3 jugadores libres, incluso al campo contrario.",
    "El equipo que patea activa hasta D3+3 jugadores libres para mover. Se permite una carga, un lanzamiento de compañero y una patada de compañero en lugar de movimientos. Una caída o derribo del activado termina el evento.",
    "Cada entrenador tira D6. Quien saque menos, o ambos si empatan, elige al azar un jugador en campo. Con 1 en otro D6 va a reservas. Con 2+ pierde 1 de movimiento y armadura esta entrada.",
    "D6 más afición. El resultado menor, o ambos si empatan, deja aturdidos a D3 jugadores propios al azar en el campo.",
  ].map((body, i) => [
    "Patada",
    i + 2 + " · " + kickNames[i + 2],
    body,
    "patada inicial kick off kickoff " + (i + 2),
  ]),
  ...Object.entries(glossary)
    .map(([en, [es, body]]) => [
      "Habilidades",
      es + " · " + en,
      body,
      "habilidad rasgo skill",
    ])
    .sort((a, b) => a[1].localeCompare(b[1], "es")),
];
const ruleText = (x) =>
  x
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
let ruleGroup = "";
function openRules(category = "") {
  const d = $("quick");
  if (!d.open) d.showModal();
  chooseRules(category);
  if (!category) $("ruleQuery").focus();
}
function chooseRules(category) {
  ruleGroup = category;
  $("ruleQuery").value = "";
  showRules();
}
function showRules() {
  const words = ruleText($("ruleQuery").value.trim()).split(/\s+/);
  const all = [
    ...ruleCards,
    [
      "Liga",
      "Bases · " + L.name,
      L.c.rules || "Sin reglas de la casa registradas.",
      "liga comisario",
    ],
  ];
  const matches = all.filter(
    (card) =>
      (!ruleGroup || card[0] === ruleGroup) &&
      words.every((w) => ruleText(card.join(" ")).includes(w)),
  );
  for (const b of $("ruleTabs").children)
    b.setAttribute("aria-pressed", b.dataset.group === ruleGroup);
  $("ruleCount").textContent = matches.length + " fichas";
  $("ruleResults").innerHTML =
    matches
      .map(
        ([group, name, body], i) =>
          `<details ${i === 0 || matches.length <= 3 ? "open" : ""}><summary>${esc(name)}</summary><div>${esc(body)}</div></details>`,
      )
      .join("") ||
    "<p>No hay coincidencias. Prueba con «baja», «KO» o el nombre en inglés.</p>";
  $("ruleResults").scrollTop = 0;
}
for (const group of ["", ...new Set(ruleCards.map((c) => c[0]))]) {
  const b = document.createElement("button");
  b.textContent = group || "Todo";
  b.dataset.group = group;
  b.onclick = () => chooseRules(group);
  $("ruleTabs").append(b);
}
document.addEventListener("keydown", (e) => {
  if (
    e.key === "?" &&
    L &&
    !$("quick").open &&
    !e.target.closest("input,textarea,select,[contenteditable]")
  ) {
    e.preventDefault();
    openRules();
  }
});
