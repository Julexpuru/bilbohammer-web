const context = new URLSearchParams(location.search);
const eventScope = context.get("event");
const sections = new Map([
  ["bb-liga", 0], ["bb-jornadas", 1], ["bb-tabla", 2], ["bb-equipos", 3],
  ["bb-estadisticas", 4], ["bb-comisario", 5], ["bb-inscripciones", 8], ["bb-reglas", 11],
]);
const inEvent = Boolean(eventScope && sections.has(context.get("section")));
const sectionPage = inEvent ? sections.get(context.get("section")) : 9;
if (inEvent) {
  document.body.classList.add("embedded");
  if (window.parent !== window) {
    try {
      document.documentElement.dataset.theme = parent.document.documentElement.dataset.theme || "dark";
    } catch { /* No parent access in a cross-origin preview. */ }
  }
}

function descriptionPage() {
  return `<section class="hero"><div class="kicker">BLOOD BOWL　 /　 LIGA　 /　 GENERAL</div>
    <h1>${esc(L.name)}</h1>
    <p>${L.teams.length} equipos · ${L.games.length ? "Jornada " + current() : "Inscripciones abiertas"} · ${(L.c.budget*1000).toLocaleString("es-ES")} monedas de oro</p>
    ${btn("Resumen de liga →","go(0)","lime")}</section>
    <article><h2>Descripción</h2><p>${L.games.length ? "Consulta los cruces en Jornadas y actas. Elige un partido abierto para registrar el prepartido, las acciones y el resultado." : "En Entrenadores puedes simular el acceso de cada participante y preparar su plantilla antes del inicio."}</p>
    <div class="muted">Victoria · ${L.c.win}　 Empate · ${L.c.draw}　 Derrota · ${L.c.loss}</div></article>${trialPanel()}`;
}

function resourcesPage() {
  return `<article><h2>Archivos y enlaces</h2><p>Documentación de consulta · tercera temporada</p>
    <p><a href="https://bloodbowlbase.ru/bb2025/core_rules/cheat_sheet/" target="_blank" rel="noopener">Tablas de referencia ↗</a></p>
    <p><a href="https://bloodbowlbase.ru/bb2025/core_rules/league_play/" target="_blank" rel="noopener">Reglas de liga ↗</a></p>
    ${btn("Consultar habilidades","openRules('Habilidades')","primary")}</article>`;
}

function rulesPage() {
  return `<article><h2>Reglas rápidas</h2><p>Busca una habilidad por su nombre en castellano o en inglés, o elige una tabla.</p>
    <div class="row">${btn("Buscar","openRules()","primary")}
    ${["Placajes","Faltas","Lesiones","Clima","Patada","Habilidades","Liga"].map(group=>btn(group,"openRules('"+group+"')")).join("")}</div></article>`;
}

function eventHeader() {
  if (inEvent) {
    $("nav").hidden = true;
    $("top").querySelector(".brand").textContent = "Simulación";
    return;
  }
  $("top").querySelector(".brand").textContent = "BILBOHAMMER";
  const active = page === 6 ? 1 : page === 7 && actor < 0 ? 3 : page;
  const links = [[9,"Descripción"],[10,"Archivos y enlaces"],[0,"Resumen de liga"],
    [3,"Equipos"],[1,"Jornadas y actas"],[2,"Tabla de liga"],[4,"Estadísticas"],[11,"Reglas rápidas"]];
  if (actor === -1) links.push([8,"Entrenadores"],[5,"Comisario"]);
  else {
    links.push([5,"Bases"]);
    if (actor === -2) links[3] = [3,"Crear mi equipo"];
    else links.push([7,"Mi equipo"]);
  }
  $("nav").innerHTML=links.map(([n,title])=>btn(title,n===11?"openRules()":n===7?"go(7,actor)":"go("+n+")",active===n?"active":"")).join("");
}

// Isolated browser demo. Create registrations with the same checks as the form.
function trialState() {
  let state = initial();
  state.leagues.push(league("Inscripciones · Bilbao", {budget:1000}));
  for (const [kind, contact, alias] of [
    ["club", "AneDemo", "Ane"],
    ["email", "unai@example.org", "Unai"],
  ]) {
    state = update(state, { id: 1, rev: state.rev,
      a: {op:"participante", kind, contact, alias} });
  }
  return state;
}

function trialPanel() {
  const game = S.leagues[0].games.findIndex(g => !done(g) && ready(S.leagues[0],g));
  const member = S.leagues[1].members?.find(m => m.team === null);
  return `<article class="trial">
    <div class="row spread"><strong>Bilbohammer · Modo de prueba</strong>
    ${btn("Reiniciar demo","resetTrial()","link")}</div>
    <p>Usa datos ficticios. Solo se guardan en este navegador. No se envían invitaciones.</p>
    <div class="row">
    ${game >= 0 ? btn("Probar partido →","switchLeague(0);go(6,"+game+")","primary") : ""}
    ${member ? btn("Crear equipo · "+esc(member.alias),"switchLeague(1);localView("+member.id+");go(3)") : ""}
    ${btn("Gestionar inscripciones","switchLeague(1);go(8)")}
    </div></article>`;
}

function resetTrial() {
  if (confirm("¿Borrar todas las ligas de prueba de este navegador y restaurar los ejemplos iniciales?")) {
    localStorage.removeItem(key);
    location.reload();
  }
}
