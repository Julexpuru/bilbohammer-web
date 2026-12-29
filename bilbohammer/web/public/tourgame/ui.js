const $ = (id) => document.getElementById(id),
  online = window.tgServer === true;
const key = "bilbo.tg.pilot.v07",
  token = location.hash.slice(1);
let S,
  L,
  id = 0,
  actor = -1,
  page = 0,
  mi = 0,
  ti = 0,
  round = 0,
  race = "Elfos oscuros",
  sort = "TD",
  timer;
const esc = (x) =>
  String(x)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
function tell(x) {
  $("msg").textContent = x;
  clearTimeout(timer);
  timer = setTimeout(() => ($("msg").textContent = ""), 4700);
}
async function api(url, body, headers = {}) {
  let r = await fetch(url, {
    headers: { Authorization: token, ...headers },
    method: body ? "POST" : "GET",
    body: body && JSON.stringify(body),
  });
  let v = await r.json();
  if (r.status === 401) {
    $("app").textContent = v.error;
    $("nav").innerHTML = "";
    $("top").innerHTML = "";
    S = null;
  }
  if (v.error) throw Error(v.error);
  return v;
}
async function load() {
  if (online) {
    let v = await api("/state");
    S = v.state;
    actor = v.actor;
    myAlias = v.alias || "";
    if (actor === -2) page = 0;
    else if (actor >= 0) {
      page = 7;
      ti = actor;
    }
  } else S = JSON.parse(localStorage.getItem(key)) || trialState();
  render();
}
async function send(a, target) {
  try {
    if (
      document.querySelector("#report[data-dirty]") &&
      page === 6 &&
      a.op !== "acta"
    ) {
      tell("Guarda primero los cambios del acta");
      return;
    }
    let cmd = { id, a, rev: S.rev };
    if (online) {
      const response = await api("/state", cmd);
      S = response.state;
      actor = response.actor;
    } else {
      let current = JSON.parse(localStorage.getItem(key)) || S,
        next = update(current, cmd, actor, acting);
      localStorage.setItem(key, JSON.stringify(next));
      S = next;
      if (acting !== null)
        actor = S.leagues[id].members.find((m) => m.id === acting).team ?? -2;
    }
    if (a.op === "mesa") {
      tool = "";
    }
    if (a.op === "crear") {
      id = S.leagues.length - 1;
      round = 0;
      target = 8;
    }
    if (a.op === "plantilla" || (a.op === "alta" && actor >= 0))
      go(7, a.op === "plantilla" ? a.t : actor);
    else if (target != null) go(target);
    else render();
    if (a.op === "mesa") $("workbench")?.scrollIntoView({ block: "center" });
    tell("Cambios guardados");
  } catch (e) {
    tell(e.message);
    if (e.message.includes("Otra sesión")) {
      if (online && page === 6) {
        let v = await api("/state");
        S = v.state;
        render();
        tell("Acta actualizada por otra sesión. Revisa antes de repetir.");
      } else if (online && page === 3 && $("positions")) {
        const v = await api("/state");
        S = v.state;
        L = S.leagues[id];
        if (v.actor !== actor || started(L)) {
          editing = null;
          await load();
        } else
          tell("Se actualizó la liga. Comprueba los datos y vuelve a guardar.");
      } else await load();
    }
  }
}
function go(n, i) {
  if (
    page === 6 &&
    document.querySelector("[data-dirty]") &&
    !confirm("¿Salir sin guardar el formulario del acta?")
  )
    return;
  editing = null;
  focusPlayer = null;
  market = false;
  page = n;
  if (n === 6) {
    mi = i;
    tool = "";
    deskTeam = 0;
  }
  if (n === 7) ti = i;
  render();
  scrollTo(0, 0);
}
const btn = (label, action, c = "") =>
  `<button type=button class="${c}" onclick="${action}">${label}</button>`;
const opt = (v, s, sel) =>
  `<option value="${esc(v)}" ${v == sel ? "selected" : ""}>${esc(s)}</option>`;
const field = (key, label, v = "", type = "number") =>
  `<label>${label}<input required name="${key}" type="${type}" value="${esc(v)}" ${type === "number" ? "min=0" : "maxlength=120"}></label>`;
const submit = (s = "Guardar") => `<button class=primary>${s}</button>`;
function table(cols, rows) {
  return `<div class=scroll><table><thead><tr>${cols
    .split("|")
    .map((c) => "<th>" + c + "</th>")
    .join(
      "",
    )}</tr></thead><tbody>${rows.map((r) => "<tr>" + r.map((v) => "<td>" + v + "</td>").join("") + "</tr>").join("")}</tbody></table></div>`;
}
function badge(i) {
  return `<span class=badge style="background:hsl(${(i * 67 + 173) % 360} 45% 34%)">${esc(L.teams[i].name.slice(0, 2).toUpperCase())}</span>`;
}
function link(i) {
  return btn(badge(i) + esc(L.teams[i].name), "go(7," + i + ")", "link");
}
const current = () =>
  L.games.find((g) => !done(g))?.r || L.games.at(-1)?.r || 1;
function fixtures(r) {
  let games = L.games.filter((g) => g.r === r);
  return (
    games
      .map((g) => {
        let [a, b] = g.pair,
          live = g.events.length || g.signed.length;
        return btn(
          `<span>${esc(L.teams[a].name)}</span><b>${done(g) || live ? score(g, a) + " – " + score(g, b) : "vs"}${!done(g) && live ? " •" : ""}</b><span>${esc(L.teams[b].name)}</span>`,
          "go(6," + L.games.indexOf(g) + ")",
          "match " + (live && !done(g) ? "hot" : ""),
        );
      })
      .join("") ||
    "<p>El calendario se generará al cerrar las inscripciones.</p>"
  );
}
function ranking(full = false) {
  return table(
    full ? "Equipo|PJ|G|E|P|TD+|TD−|Dif.|Bajas|Pts" : "Equipo|PJ|Dif.|Pts",
    standings(L)
      .slice(0, full ? Infinity : 6)
      .map((r, i) => [
        i + 1 + "　" + link(r.i),
        r.pj,
        ...(full ? [r.w, r.d, r.l, r.f, r.a] : []),
        r.f - r.a,
        ...(full ? [r.b] : []),
        r.pts,
      ]),
  );
}
function home() {
  let r = current(),
    n = L.games.filter(done).length;
  return `<section class=hero><svg viewBox="0 0 460 300" fill="none" stroke="#92ceb0" stroke-width="2" transform="rotate(-17)"><rect x="80" y="12" width="342" height="272" rx="8"/><path d="M114 12V284M390 12V284M250 12V284M80 76H422M80 220H422"/><path stroke-dasharray="4 10" d="M180 12V284M320 12V284"/><g transform="translate(250 150) rotate(-23)" stroke="#133f34" stroke-width="6"><path fill="#d8fd79" d="M-89 0Q0-105 89 0Q0 105-89 0Z"/><path d="M-88 0Q0-20 88 0M-50-34Q-26 0-50 34M50-34Q26 0 50 34M-17-20V4M0-20V4M17-20V4"/></g></svg><div class=kicker>BLOOD BOWL　/　${L.c.format.toUpperCase()}</div><div><h1>${esc(L.name)}</h1><p>${L.teams.length} equipos　·　${n} de ${L.games.length} partidos cerrados</p>${L.games.length ? btn(n === L.games.length ? "Ver clasificación →" : "Ver jornada " + r + " →", n === L.games.length ? "go(2)" : "round=current();go(1)", "lime") : actor === -1 ? btn("Participantes →", "go(8)", "lime") : actor === -2 ? btn("Crear mi equipo", "go(3)", "lime") : btn("Mi equipo", "go(7,actor)", "lime")}</div></section>
 <div class=split><article><div class="row spread"><h2>Jornada ${r}</h2>${btn("Calendario →", "round=current();go(1)", "link")}</div>${fixtures(r)}</article><article><div class="row spread"><h2>Clasificación</h2>${btn("Ver todo →", "go(2)", "link")}</div>${ranking()}</article></div>`;
}
function calendar() {
  let max = L.games.at(-1)?.r || 1;
  if (!round || round > max) round = current();
  let rest = L.teams.filter(
    (_, i) => !L.games.some((g) => g.r === round && g.pair.includes(i)),
  );
  return `<article><div class="row spread"><h2>Calendario</h2><select aria-label="Jornada" onchange="round=+this.value;render()">${Array.from({ length: max }, (_, i) => opt(i + 1, "Jornada " + (i + 1), round)).join("")}</select></div>${fixtures(round)}${L.c.format !== "Copa" && L.games.length && rest.length ? "Descansa " + esc(rest[0].name) : ""}</article><small>Selecciona un cruce para abrir el acta. El punto indica un acta en curso.</small>`;
}
function ranks() {
  let g = L.games.at(-1);
  return `<article><h2>Clasificación general</h2>${L.c.format === "Copa" && g && done(g) ? "<h3>Campeón · " + link(g.pair[delta(g) > 0 ? 0 : 1]) + "</h3>" : ""}${ranking(true)}<p class=muted>Desempate por diferencia de TD, TD a favor, bajas y nombre. Solo cuentan actas cerradas.</p>${btn("Exportar CSV", "csv()")} ${btn("Imprimir / PDF", "print()")}</article>`;
}
async function revokeTeam() {
  if (!confirm("¿Anular todos los enlaces de este equipo?")) return;
  try {
    await api("/revoke", {}, { league: id, team: ti });
    tell("Enlaces anulados");
  } catch (e) {
    tell(e.message);
  }
}
function tryTeam() {
  send(
    {
      op: "crear",
      name: "Mi liga · " + (S.leagues.length + 1),
      config: { ...defaults },
    },
    3,
  );
}
let editing = null,
  focusPlayer = null,
  market = false;
const specialText = {
  "Brawlin' Brutes":
    "Brutos · En liga, 3 PE por baja y 2 por TD. Aplicado al calcular la experiencia.",
  "Bribery and Corruption":
    "Sobornos y corrupción · Una vez por partido puedes repetir un 1 al protestar.",
  "Low Cost Linemen":
    "Líneas baratos · Al calcular el valor actual para jugar, descuenta el coste base de los líneas. Ajuste manual.",
  "Team Captain":
    "Capitán · Puedes designar un jugador inicial que no sea grandullón para obtener Profesional. Anótalo en las bases.",
  "Masters of Undeath":
    "Amos de la muerte · Una víctima elegible puede incorporarse como línea gratuito. Resuélvelo con el comisario.",
  Swarming:
    "Enjambre · Posibilidad de añadir líneas de la reserva tras el despliegue.",
  "Favoured of":
    "Favor del Caos · Comprueba la afiliación antes de contratar incentivos.",
};
function rules(r) {
  const s = spec(r);
  return `<div class=rules><b>${esc(r)}</b> · Segundas al crear ${rrPrice(r)} k${L.c.format === "Liga" ? " · En liga " + rrPrice(r, true) + " k" : ""} · ${noApo.includes(r) ? "Sin apotecario" : "Apotecario 50 k"}${
    s === "None"
      ? "<div>Sin regla especial de equipo.</div>"
      : Object.entries(specialText)
          .filter(([k]) => s.includes(k))
          .map(
            ([k, v]) =>
              "<div>" +
              v +
              (k === "Favoured of" ? " " + esc(s.slice(s.indexOf(k))) : "") +
              "</div>",
          )
          .join("")
  }${L.c.rules ? "<div><b>Bases de liga</b> · " + esc(L.c.rules) + "</div>" : ""}</div>`;
}
const attrs = ["MO", "FU", "AG", "PA", "AR"];
const access = (v) => [...v].map((k) => categories[k] || "—").join(", ");
function skillInfo(k) {
  const [label, desc] = glossary[k] || [k, "Consulta el reglamento."];
  return `<details class=skill><summary>${esc(label)}${elite.includes(k) ? " ◆" : ""}</summary>${esc(desc)} <small>${esc(k)}</small></details>`;
}
function profileInfo(r, role, player) {
  const p = profile(r, role);
  if (player) p.attr = effective({ race: r }, player);
  return `<div class=attrs>${attrs.map((n, i) => `<div><small>${n}</small><b>${p.attr[i]}</b></div>`).join("")}</div>
 <small>Primarias · ${access(p.primary)}<br>Secundarias · ${access(p.secondary)}</small>
 ${p.base.map(skillInfo).join("") || "<p class=muted>Sin habilidades iniciales.</p>"}`;
}
function editRoster() {
  editing = ti;
  race = L.teams[ti].race;
  page = 3;
  render();
  scrollTo(0, 0);
}
let acting = null,
  myAlias = "";
function localView(mid) {
  acting = mid;
  const me = L.members?.find((m) => m.id === mid);
  actor = me ? (me.team ?? -2) : -1;
  myAlias = me?.alias || "";
  go(me ? 0 : 8);
}
async function memberAccess(mid, cancel = false) {
  if (!online) return localView(mid);
  try {
    if (
      cancel &&
      !confirm("¿Invalidar el enlace anterior? El equipo se conservará.")
    )
      return;
    let v = await api(
      cancel ? "/cancel-link" : "/member-link",
      {},
      { league: id, member: mid },
    );
    if (cancel) {
      tell("Enlace anulado");
      return;
    }
    prompt(
      "Enlace privado de " +
        L.members.find((m) => m.id === mid).alias +
        ". Compártelo solo con esta persona.",
      v.link,
    );
  } catch (e) {
    tell(e.message);
  }
}
function registerMember(e) {
  e.preventDefault();
  send({ op: "participante", ...data(e.target) });
}
function withdraw(mid) {
  if (confirm("¿Retirar al participante y anular su acceso?"))
    send({ op: "retirar", mid });
}
function directory() {
  const list = L.members || [],
    pending = list.filter((m) => m.team === null).length,
    admin = actor === -1,
    open = !L.games.length;
  const others = L.teams
    .map((t, i) => ({ alias: t.coach, team: i }))
    .filter((x) => !list.some((m) => m.team === x.team));
  return `<article><div class="row spread"><h2>Participantes · ${esc(L.name)}</h2>${admin && !open ? btn("Nueva liga", "go(5)") : ""}</div>
 <div class="row spread">${[
   ["Inscritos", list.length + others.length],
   ["Con equipo", L.teams.length],
   ["Sin equipo", pending],
 ]
   .map(
     ([n, v]) => `<div><small>${n}</small><div class=number>${v}</div></div>`,
   )
   .join("")}</div>
 ${
   admin && open
     ? `<form onsubmit="registerMember(event)" id=memberForm>
 <h3>Registrar participante</h3>
 <div class=row><label>Tipo de alta<select name=kind onchange="this.form.elements.contact.placeholder=this.value==='club'?'Usuario de Bilbohammer':'nombre@ejemplo.es'"><option value=email>Correo electrónico</option><option value=club>Usuario de Bilbohammer</option></select></label>
 <label>Correo o usuario<input name=contact required maxlength=120 placeholder="nombre@ejemplo.es" autocomplete=off></label>
 <label>Nombre público (opcional)<input name=alias maxlength=50 placeholder="Alias en la liga"></label>${submit("Registrar participante")}</div>
 <p class=muted>Solo el comisario ve el identificador de alta. ${online ? "Entrega a cada persona su enlace privado. No se envían correos ni se consultan cuentas del club." : "Usa «Simular acceso» para probar cada perfil en este navegador."}</p></form>
 <div class="row line">${!pending && L.teams.length >= 2 ? btn("Generar calendario", "scheduleUI()", "primary") : pending ? "Falta que " + pending + " participante(s) creen su equipo." : "Se necesitan al menos dos equipos."}</div>`
     : ""
 }</article>
 ${[...list, ...others]
   .map(
     (
       m,
     ) => `<article><div class="row spread"><div><h3>${esc(m.alias)}</h3>${admin && m.id ? `<p class=muted>${m.kind === "club" ? "Usuario del club" : "Correo"} · ${esc(m.contact)}</p>` : ""}
 ${m.team === null ? "<b>Equipo pendiente</b>" : link(m.team)}</div>
 <div class=row>${admin && m.id ? btn(online ? "Obtener enlace" : "Simular acceso", "memberAccess(" + m.id + ")", "primary") + (online ? btn("Anular enlace", "memberAccess(" + m.id + ",true)") : "") + (open && m.team === null ? btn("Retirar", "withdraw(" + m.id + ")") : "") : ""}</div></div></article>`,
   )
   .join("")}`;
}
function teams() {
  let r = races[race],
    old = editing === null ? null : L.teams[editing],
    same = old?.race === race;
  let c = same
    ? r
        .slice(1)
        .map(([role]) => old.players.filter((x) => x.role === role).length)
    : Object.keys(races).indexOf(race) < 4
      ? sample(Object.keys(races).indexOf(race)).counts
      : r
          .slice(1)
          .map((a, i) => (i === r.findIndex((x) => x[2] >= 11) - 1 ? 11 : 0));
  let editor = !started(L) && (actor === -2 || old);
  let playersCost = () => c.reduce((n, q, j) => n + q * r[j + 1][1], 0);
  if (!same && playersCost() > L.c.budget) {
    c = c.map(() => 0);
    for (let [j, [role, price, max]] of r
      .slice(1)
      .map((v, j) => [j, v])
      .sort((a, b) => a[1][1] - b[1][1])) {
      c[j] = Math.max(
        0,
        Math.min(
          max,
          11 - c.reduce((a, b) => a + b, 0),
          Math.floor((L.c.budget - playersCost()) / price),
        ),
      );
    }
  }
  const suggestedRR = Math.max(
    0,
    Math.min(2, Math.floor((L.c.budget - playersCost()) / r[0])),
  );
  return `${actor === -1 && !L.games.length && !old ? '<article class="row spread">Cada participante crea su equipo tras el alta.' + btn("Gestionar participantes", "go(8)", "primary") + "</article>" : ""}${actor === -1 && L.games.length ? '<article class="row spread"><b>Inscripciones cerradas en esta competición</b>' + btn("Nueva liga de prueba", "tryTeam()", "primary") + "</article>" : ""}${actor >= 0 && !old ? `<article class="row spread"><h2>${link(actor)}</h2>${btn("Gestionar mi equipo", "go(7,actor)", "primary")}</article>` : ""}
 ${
   editor
     ? `<article><div class="row spread"><h2>${old ? "Modificar plantilla" : "Inscripción"} · ${L.c.budget} k</h2></div>
 <form onsubmit="register(event)"><div class=row>${field("name", "Equipo", old?.name || "", "text")}<label>Entrenador<input readonly name=coach value="${esc(old?.coach || myAlias)}"></label><label>Plantilla<select onchange="changeRace(this)">${Object.keys(
   races,
 )
   .map((k) => opt(k, k, race))
   .join("")}</select></label></div>
 ${rules(race)}<small>MO movimiento · FU fuerza · AG agilidad · PA pase · AR armadura. Despliega cada posición para consultar sus reglas.</small>
 <div id=positions>${r
   .slice(1)
   .map(
     ([k, v, m], j) =>
       `<div class="row line"><details class=pos><summary>${k} · ${v} k <small> / máx. ${m}</small></summary>${profileInfo(race, k)}</details><label class=qty>Cantidad<input aria-label="${k}" required name=p${j} min=0 max=${m} type=number value=${c[j]}></label></div>`,
   )
   .join("")}
 <div class="row line">${field("rr", "Segundas · " + r[0] + " k", same ? old.rr : suggestedRR)}${noApo.includes(race) ? "<input type=hidden name=apo value=0>" : field("apo", "Apotecario · 50 k", same ? old.apo : 0)}</div>
 <div class="row line">${field("assistants", "Ayudantes · 10 k", same ? (old.assistants ?? 0) : 0)}${field("cheers", "Animadoras · 10 k", same ? (old.cheers ?? 0) : 0)}${field("fans", "Hinchas dedicados · 1 gratis, +5 k", same ? (old.fans ?? 1) : 1)}</div></div>
 <div class=rules id=breakdown></div>
 <div class="row spread dock"><b id=cost></b>${old ? btn("Cancelar", "go(7,editing)") : ""}${submit(old ? "Guardar plantilla" : "Inscribir equipo")}</div></form></article>`
     : ""
 }
 <div class=grid>${L.teams.map((t, i) => `<article><h2>${link(i)}</h2><p>${esc(t.coach)} · ${t.race}</p><small>${squad(t).length} jugadores · Valor ${value(t)} k · ${t.cash} k en caja</small><div class=line>${btn(actor === -1 || actor === i ? "Gestionar equipo" : "Ver plantilla", "go(7," + i + ")", "link")}</div></article>`).join("")}</div>`;
}
function changeRace(el) {
  let f = el.form,
    d = data(f);
  race = el.value;
  render();
  let n = $("positions").closest("form");
  n.elements.name.value = d.name;
  n.elements.coach.value = d.coach;
}
function calc() {
  let el = $("positions");
  if (!el) return;
  const f = el.closest("form"),
    d = data(f),
    r = races[race],
    budget = L.c.budget;
  const counts = r.slice(1).map((_, i) => +d["p" + i]),
    n = counts.reduce((x, y) => x + y, 0);
  const players = counts.reduce((x, v, i) => x + v * r[i + 1][1], 0);
  const rr = +d.rr * r[0],
    staff = 50 * d.apo + 10 * d.cheers + 10 * d.assistants,
    fans = (+d.fans - 1) * 5;
  const spent = players + rr + staff + fans,
    remaining = budget - spent;
  for (const [k, max] of Object.entries({
    rr: 8,
    apo: 1,
    assistants: 6,
    cheers: 6,
    fans: 3,
  }))
    f.elements[k].max = max;
  f.elements.fans.min = 1;
  const cap = combined[race];
  let error =
    remaining < 0
      ? "Exceso de " + -remaining + " k"
      : n < 11
        ? "Faltan " + (11 - n) + " jugadores"
        : n > 16
          ? "Máximo 16 jugadores"
          : cap && counts.slice(cap[0] - 1).reduce((a, b) => a + b, 0) > cap[1]
            ? "Revisa el límite de grandullones"
            : Array.from(el.querySelectorAll("input")).some(
                  (i) => !i.validity.valid,
                )
              ? "Revisa los límites de las cantidades"
              : "";
  $("breakdown").innerHTML =
    `Jugadores ${players} k · Segundas ${rr} k · Personal ${staff} k · Hinchas ${fans} k<progress style="margin-top:8px" max="${budget}" value="${Math.min(spent, budget)}"></progress>`;
  $("cost").textContent =
    n +
    " jugadores · " +
    spent +
    " / " +
    budget +
    " k · " +
    (error || remaining + " k en tesorería");
  $("cost").style.color = error ? "#a13221" : "#14593f";
  f.querySelector(".dock button.primary").disabled = Boolean(error);
}
function data(f) {
  return Object.fromEntries(new FormData(f));
}
function register(e) {
  e.preventDefault();
  let d = data(e.target);
  send({
    op: editing === null ? "alta" : "plantilla",
    t: editing,
    race,
    name: d.name,
    coach: d.coach,
    rr: +d.rr,
    apo: +d.apo,
    assistants: +d.assistants,
    cheers: +d.cheers,
    fans: +d.fans,
    counts: races[race].slice(1).map((_, i) => +d["p" + i]),
  });
}
function beginUI() {
  if (
    confirm(
      "¿Iniciar la competición? Se cierran las plantillas y se habilitan las actas. Esta acción es definitiva.",
    )
  )
    send({ op: "iniciar" }, 1);
}
function phaseBanner() {
  if (!L.games.length || started(L)) return "";
  return `<article class="row spread"><div><b>Calendario preparado · Plantillas abiertas</b><div class=muted>Las actas se habilitarán cuando el comisario inicie la competición.</div></div>${actor === -1 ? btn("Iniciar competición", "beginUI()", "primary") : actor >= 0 ? btn("Mi plantilla", "go(7,actor)") : ""}</article>`;
}
function scheduleUI() {
  if (
    confirm(
      "Se cerrarán las altas de participantes. Las plantillas seguirán siendo editables hasta que inicies la competición. El suizo requiere un número par y la copa una potencia de dos. ¿Generar cruces?",
    )
  )
    send({ op: "calendario" }, 1);
}
function choosePlayer(i) {
  focusPlayer = i;
  market = false;
  render();
  $("player").scrollIntoView({ block: "start" });
}
function showMarket() {
  market = true;
  focusPlayer = null;
  render();
  $("market").scrollIntoView();
}
function playerCard(t, i, r, edit, manage) {
  const p = t.players[i],
    opts = choices(t, p),
    possible = opts.filter((x) => x.cost <= r.pe),
    next = opts[0]?.cost;
  return `<article id=player><div class="row spread"><h2>#${i + 1} · ${esc(p.name)}</h2>${btn("Cerrar", "focusPlayer=null;render()")}</div>
 <p>${p.role} · Nivel ${1 + p.skills.length} · ${p.price} k · ${esc(p.out || (p.rest ? "Se pierde un partido" : "Disponible"))}</p>
 ${profileInfo(t.race, p.role, p)}<p>Lesiones persistentes · ${p.niggles || 0} · Secuelas ${p.losses?.map((i) => "−1 " + attrNames[i]).join(", ") || "ninguna"}</p>
 ${p.skills.length ? "<h3>Aprendidas</h3>" + p.skills.map((s) => (s.startsWith("+") ? "<p>" + esc(s) + "</p>" : skillInfo(Object.keys(glossary).find((k) => glossary[k][0] === s) || s))).join("") : ""}
 <div class=line>${r.TD} TD · ${r.Baja} bajas · ${r.Pase} pases · ${r.Intercepción} intercepciones · ${r.MVP} MVP</div>
 <h3>${r.pe} PE disponibles</h3><p class=muted>${r.pe + p.spent} obtenidos · ${p.spent} gastados</p>
 ${manage ? rollUI(t, p, i, r.pe) : ""}
 ${next ? `<progress value="${Math.max(0, r.pe)}" max="${next}"></progress><p>${possible.length ? "Mejora disponible" : "Faltan " + (next - r.pe) + " PE para la siguiente mejora elegida"}</p>` : p.out || p.pending ? "" : "Sin mejoras elegibles."}
 ${manage && opts.length ? `<form onsubmit="levelUp(event,${i})"><label>Subida de nivel<select name=choice onchange="preview(this)">${opts.map((a, j) => `<option value=${j} ${a.cost > r.pe ? "disabled" : ""}>${a.skill} · ${a.attr ? "Atributo" : (a.secondary ? "Sec. " : "Prim. ") + categories[a.cat]} · ${a.cost} PE · +${a.extra} k</option>`).join("")}</select></label><p class=rules id=preview>${possible.length ? hint(opts[0]) + " Valor tras la mejora · " + (p.price + opts[0].extra) + " k" : "Las opciones se activarán al conseguir suficientes PE."}</p>${possible.length ? submit("Subir de nivel") : ""}</form>` : ""}
 <div class="row line">${edit ? btn("Cambiar nombre", "renamePlayer(" + i + ")") : ""}${manage && !p.out ? (canRelease(t, p) ? btn("Despedir", "dismiss(" + i + ")") : "<small>Para despedir debe haber 11 disponibles sin este jugador y ninguna mejora suya pendiente.</small>") : ""}</div></article>`;
}
function preview(el) {
  let t = L.teams[ti],
    p = t.players[focusPlayer],
    a = choices(t, p)[+el.value];
  $("preview").textContent =
    hint(a) + " Valor tras la mejora · " + (p.price + a.extra) + " k";
}
function levelUp(e, i) {
  e.preventDefault();
  let t = L.teams[ti],
    a = choices(t, t.players[i])[+data(e.target).choice];
  if (
    a &&
    confirm(
      "¿Aprender " +
        a.skill +
        " por " +
        a.cost +
        " PE? El valor subirá " +
        a.extra +
        " k.",
    )
  )
    send({
      op: "mejora",
      t: ti,
      p: i,
      skill: a.skill,
      cost: a.cost,
      extra: a.extra,
    });
}
function transfer(t) {
  return `<article id=market><div class="row spread"><h2>Mercado · ${t.cash} k</h2>${btn("Cerrar", "market=false;render()")}</div>
 <div class=grid>${races[t.race]
   .slice(1)
   .map(([role, cost, max], j) => {
     let count = squad(t).filter((p) => p.role === role).length,
       reason = "";
     try {
       recruit(structuredClone(t), j + 1, "Prueba");
     } catch (e) {
       reason = e.message;
     }
     return `<div class=line><b>${role} · ${cost} k</b>　${count}/${max}${profileInfo(t.race, role)}${reason ? "<p class=muted>" + esc(reason) + "</p>" : `<form onsubmit="hire(event)"><input type=hidden name=pos value=${j + 1}>${field("name", "Nombre del fichaje", "", "text")}${submit("Fichar · quedarían " + (t.cash - cost) + " k")}</form>`}</div>`;
   })
   .join("")}</div><h3>Personal y segundas oportunidades</h3>
 <small>Las segundas cuestan el doble y suman ${rrPrice(t.race)} k al valor. Los despidos no devuelven dinero.</small>
 ${staffItems(t)
   .map(([item, label, cost, max], i) => {
     const count = t[item] ?? 0;
     return `<div class="row line spread"><b>${label} · ${count}/${max}</b><div class=row>${count < max ? (t.cash >= cost ? btn("Comprar · " + cost + " k", "buyStaff(" + i + ",false)", "primary") : "<small>Faltan " + (cost - t.cash) + " k</small>") : "Límite alcanzado"}${item !== "rr" && count ? btn("Despedir", "buyStaff(" + i + ",true)") : ""}</div></div>`;
   })
   .join("")}</article>`;
}
function staffItems(t) {
  return [
    ["rr", "Segundas", rrPrice(t.race, true), 8],
    ["assistants", "Ayudantes", 10, 6],
    ["cheers", "Animadoras", 10, 6],
    ...(!noApo.includes(t.race) ? [["apo", "Apotecario", 50, 1]] : []),
  ];
}
function buyStaff(i, remove) {
  const t = L.teams[ti],
    [item, label, price] = staffItems(t)[i];
  if (
    confirm(
      label +
        " · " +
        (remove
          ? "¿Despedir sin reembolso?"
          : "¿Comprar por " +
            price +
            " k? Quedarán " +
            (t.cash - price) +
            " k."),
    )
  )
    send({ op: "personal", item, remove, t: ti });
}
function team() {
  let t = L.teams[ti],
    edit = actor === -1 || actor === ti,
    st = stats(L).filter((x) => x.i === ti);
  const locked = busy(L, ti);
  let manage =
    edit &&
    started(L) &&
    L.c.format === "Liga" &&
    !locked &&
    L.games.some((g) => done(g) && g.pair.includes(ti));
  const rows = t.players.map((p, i) => {
    let r = st[i],
      readyToLevel =
        manage &&
        (p.pending ||
          choices(t, p).some(
            (o) =>
              o.cost <= r.pe || (!o.secondary && rollCost(p, o.cat) <= r.pe),
          ));
    return [
      btn("#" + (i + 1) + " " + esc(p.name), "choosePlayer(" + i + ")", "link"),
      p.role,
      ...effective(t, p),
      p.price + " k",
      p.skills.length + 1,
      r.pe,
      p.out || (p.rest ? "Ausente" : "Activo"),
      btn(
        readyToLevel ? "↑ Mejorar" : "Ficha",
        "choosePlayer(" + i + ")",
        readyToLevel ? "lime" : "tiny",
      ),
    ];
  });
  return `<div class="row spread">${btn("← Equipos", "go(3)")}${edit && !started(L) ? btn("Modificar plantilla", "editRoster()", "primary") : ""}${manage ? btn("Mercado de fichajes", "showMarket()", "primary") : ""}</div>
 <section class=hero><div class=kicker>${esc(t.race)}　/　${esc(t.coach)}</div><h1>${esc(t.name)}</h1>
 <div class="row spread">${[
   ["Tesorería", t.cash + " k"],
   ["Valor", value(t) + " k"],
   ["Jugadores", squad(t).length + "/16"],
   ["Valor actual", currentValue(t) + " k"],
   ["Segundas", t.rr],
   ["Ayudantes", t.assistants ?? 0],
   ["Animadoras", t.cheers ?? 0],
   ["Hinchas", t.fans ?? 1],
   ["Apotecario", t.apo ? "Sí" : "No"],
 ]
   .map(([n, v]) => `<div>${n}<br><b style="font-size:22px">${v}</b></div>`)
   .join("")}</div></section>
 ${edit && !manage ? "<p class=muted>" + (locked ? "Acta en curso. Cierra el partido para modificar la plantilla." : !started(L) ? "Puedes modificar tu equipo hasta que el comisario inicie la competición." : L.c.format === "Liga" ? "El mercado y las mejoras se abren al cerrar tu primer partido." : "El formato de torneo mantiene la plantilla inicial.") + "</p>" : ""}
 ${market && manage ? transfer(t) : ""}${focusPlayer !== null && t.players[focusPlayer] ? playerCard(t, focusPlayer, st[focusPlayer], edit, manage) : ""}
 <article><h2>Plantilla</h2><p class=muted>Selecciona un nombre para ver la ficha y las mejoras. ◆ indica una habilidad de élite.</p>
 ${table("Jugador|Posición|MO|FU|AG|PA|AR|Valor|Nivel|PE|Estado|Ficha", rows)}
 ${rules(t.race)}<small>MO movimiento · FU fuerza · AG agilidad · PA pase · AR armadura. Resúmenes orientativos de tercera temporada.</small></article>
 ${actor === -1 ? (started(L) ? btn("Ajustar tesorería", "cash()") : "") + " " + (!L.games.length ? btn("Retirar inscripción", "removeTeam()") : "") + " " + (online && !L.members?.some((m) => m.team === ti) ? btn("Enlace de entrenador", "invite()") + " " + btn("Anular enlaces", "revokeTeam()") : "") : ""}`;
}
function removeTeam() {
  if (confirm("¿Eliminar la inscripción y su plantilla?"))
    send({ op: "bajaEquipo", t: ti }, 3);
}
function renamePlayer(p) {
  let name = prompt("Nombre", L.teams[ti].players[p].name);
  if (name) send({ op: "nombre", t: ti, p, name });
}
function dismiss(p) {
  if (confirm("¿Retirar al jugador?")) send({ op: "despido", t: ti, p });
}
function hire(e) {
  e.preventDefault();
  let d = data(e.target);
  send({ op: "fichaje", t: ti, name: d.name, pos: +d.pos });
}
function cash() {
  let v = prompt("Nuevo saldo en miles", L.teams[ti].cash);
  if (v) {
    let reason = prompt("Motivo");
    if (reason) send({ op: "ajuste", t: ti, cash: +v, reason });
  }
}
async function invite() {
  let v = await api("/invite", {}, { league: id, team: ti });
  prompt("Enlace privado para este equipo · conserva este enlace", v.link);
}
let tool = "",
  dieMode = "auto",
  deskTeam = 0;
const toolLabels = {
  pre: "Prepartido",
  toss: "Sorteo",
  patadaMesa: "Patada",
  hurt: "Falta y lesiones",
  med: "Enfermería",
  argue: "Protestar expulsión",
  mvp: "MVP",
  income: "Ingresos",
  note: "Incidencia",
};
const diceFields = {
  argue: [["argue", "Protesta · D6"]],
  med: [
    ["recover", "Recuperación o regeneración · D6"],
    ["cas", "Apotecario · D16"],
    ["lasting", "Secuela alternativa · D6"],
  ],
  pre: [
    ["fans", "Afición · D3 por equipo"],
    ["climate", "Clima · 2D6"],
  ],
  toss: [["toss", "Sorteo · D6 por equipo"]],
  hurt: [
    ["armor", "Armadura · 2D6"],
    ["hit", "Heridas · 2D6"],
    ["cas", "Baja · D16"],
    ["lasting", "Secuela · D6"],
  ],
  mvp: [["pick", "D6"]],
};
function deskSelect(k) {
  tool = tool === k ? "" : k;
  $("workbench").innerHTML = deskForm(L.games[mi]);
}
function playerSelect(t) {
  return L.teams[t].players
    .map((x, j) =>
      x.out || x.rest ? "" : opt(j, "#" + (j + 1) + " " + x.name),
    )
    .join("");
}
function deskForm(g) {
  if (!tool) return "";
  const k = tool,
    team = actor === -1 ? g.pair[deskTeam] : actor,
    other = g.pair.find((i) => i !== team);
  const teamOptions = g.pair
    .map((t, i) => opt(i, L.teams[t].name, deskTeam))
    .join("");
  const last = g.events.findLast((e) => e.k === "TD" && e.half === g.half);
  let receive = last ? g.pair.findIndex((i) => i !== last.t) : 0;
  if (g.half === 2 && !g.events.some((e) => e.k === "TD" && e.half === 2))
    receive = 1 - (g.events.find((e) => e.receiver != null)?.receiver ?? 1);
  const pre = lastEntry(g, "fans");
  const pickTeam =
    actor === -1
      ? `<label>Equipo<select onchange="deskTeam=+this.value;$('workbench').innerHTML=deskForm(L.games[mi])">${teamOptions}</select></label>`
      : "<b>" + esc(L.teams[team].name) + "</b>";
  let body = "";
  if (k === "pre")
    body = `<div class=rules>Valor actual · ${g.pair.map((i) => esc(L.teams[i].name) + " " + currentValue(L.teams[i]) + " k").join(" / ")}. Revisa jornaleros e incentivos en mesa.</div><p>Se suman los hinchas dedicados a la afición de cada equipo, se determina el clima. Haced el sorteo en mesa y elegid quién recibe en Patada.</p>`;
  if (k === "patadaMesa")
    body = `<label>¿Quién recibe?<select name=receiver>${g.pair.map((t, j) => opt(j, L.teams[t].name, receive)).join("")}</select></label>
    <label>Resultado de mesa · 2D6<select name=kick required onchange="this.form.elements.climate.disabled=this.value!=='8';$('weatherRow').hidden=this.value!=='8'"><option value="">Selecciona el suceso</option>${kickNames.map((x, n) => (x ? opt(n, n + " · " + x) : "")).join("")}</select></label>
    <label hidden id=weatherRow>Nuevo clima · 2D6<select name=climate disabled required><option value="">Elige el resultado</option>${[2, 3, 7, 11, 12].map((n) => opt(n, (n === 7 ? "4–10" : n) + " · " + weatherName(n))).join("")}</select></label>
    <small>Resuelve los efectos en la mesa. Tiempo muerto actualiza el turno.</small> ${btn("Ver tabla", "openRules('Patada')", "tiny")}`;
  if (k === "argue")
    body = `${pickTeam}<label>Jugador<select name=p>${playerSelect(team)}</select></label>`;
  if (k === "med")
    body = `${pickTeam}<div class=row><label>Jugador afectado<select name=p>${playerSelect(team)}</select></label><label>Atención<select name=method><option value=ko>Recuperar KO · 4+</option><option value=regen>Regeneración · 4+</option><option value=best>Apotecario · conservar el menor grado de daño</option><option value=second>Apotecario · aceptar la segunda baja</option></select></label><label>Modificador de KO<input name=mod type=number min=-6 max=6 value=0></label></div><small>El apotecario sobre KO lo convierte en aturdido. Para bajas se mantiene el original en empate salvo si eliges la segunda. Deshaz el tratamiento antes de corregir la lesión.</small>`;
  if (k === "hurt")
    body = `${pickTeam}<div class=row><label>Jugador afectado<select name=p>${playerSelect(team)}</select></label><label>Origen<select name=cause onchange="this.form.elements.source.disabled=this.value==='Otro'"><option>Otro</option><option>Bloqueo</option><option>Falta</option></select></label><label>Causante rival<select name=source disabled>${playerSelect(other)}</select></label></div>
 <div class=row><label>Empezar por<select name=step><option value=0>Armadura</option><option value=1>Heridas</option><option value=2>Baja</option></select></label>
 <label>Mod. armadura<input type=number name=armMod min=-12 max=12 value=0 required></label><label>Mod. heridas<input type=number name=hitMod min=-12 max=12 value=0 required></label></div>
 <small>Registra la secuencia una sola vez desde el equipo afectado. Incluye Escurridizo y lesiones persistentes. Ajusta manualmente apoyos y modificadores. Usa Enfermería para apotecario, regeneración y recuperación de KO.</small>`;
  if (k === "mvp")
    body = `${pickTeam}<p>Marca seis jugadores que hayan participado. La tirada cuenta solo los marcados, por orden de dorsal.</p><div class=pool>${L.teams[team].players.map((p, j) => (p.out || p.rest ? "" : `<label><input type=checkbox name=pool value=${j}> #${j + 1} ${esc(p.name)}</label>`)).join("")}</div>`;
  if (k === "income")
    body = pre
      ? `<p>Afición ${pre.join(" + ")}. Se aplicarán los TD actuales y la bonificación por no demorar. Marca los equipos que demoraron el juego.</p><div class=pool>${g.pair.map((i, j) => `<label><input type=checkbox name=stall${j}>${esc(L.teams[i].name)}</label>`).join("")}</div>`
      : "Registra primero el prepartido o escribe los ingresos en el cierre.";
  const fields = diceFields[k],
    allowAuto = k === "pre" || k === "mvp";
  return `<form id=rollform onsubmit="resolveAction(event,${team})"><h3>${toolLabels[k]}</h3>${body}
 ${
   fields
     ? `${allowAuto ? `<label>Cómo tirar<select name=mode onchange="dieMode=this.value;$('manuals').hidden=this.value==='auto'">${opt("auto", "Automático · tirar en el gestor", dieMode)}${opt("manual", "Manual · dados de mesa", dieMode)}${opt("mix", "Mixto · el gestor tira los que dejes vacíos", dieMode)}</select></label>` : "<p>Introduce los dados de mesa.</p>"}
 <div id=manuals ${allowAuto && dieMode === "auto" ? "hidden" : ""}><small>Separa los dados con espacios, por ejemplo 3 5. Primero local, después visitante. Rellena solo las tiradas que correspondan.</small><div class=pool>${fields.map(([id, n]) => `<label>${n}<input name="die_${id}" autocomplete=off maxlength=90></label>`).join("")}</div></div>`
     : ""
 }
 <label>Detalle ${k === "note" ? "" : "(opcional)"}<input maxlength=${k === "note" ? 120 : 250} name=note ${k === "note" ? "required" : ""}></label>
 <div class="row line">${submit(k === "income" ? "Calcular ingresos" : k === "note" ? "Anotar incidencia" : allowAuto ? "Resolver y registrar" : "Registrar resultado")}${btn("Cancelar", "deskSelect(tool)")}</div></form>`;
}
function resolveAction(e, t) {
  e.preventDefault();
  const f = e.target,
    d = data(f),
    inputs = {};
  for (let [k, v] of Object.entries(d))
    if (k.startsWith("die_")) inputs[k.slice(4)] = v;
  send({
    op: "mesa",
    g: mi,
    kind: tool,
    t,
    method: d.method || "",
    mod: +(d.mod || 0),
    mode: d.mode || "manual",
    kick: +d.kick || 0,
    climate: +d.climate || 0,
    inputs,
    note: d.note,
    receiver: +(d.receiver || 0),
    p: +(d.p || 0),
    source: +(d.source || 0),
    step: +(d.step || 0),
    cause: d.cause || "Otro",
    armMod: +(d.armMod || 0),
    hitMod: +(d.hitMod || 0),
    pool: new FormData(f).getAll("pool").map(Number),
    stall: [!!d.stall0, !!d.stall1],
  });
}
function eventLine(g, e, j, edit) {
  const leader = !e.batch || g.events[j - 1]?.batch !== e.batch;
  const control = e.batch ? e.by : e.t;
  const can =
    edit &&
    leader &&
    (actor === -1 || control === actor) &&
    (!e.batch || g.events.at(-1)?.batch === e.batch);
  return `<div class="line"><div class="row spread"><span><small>${e.half}ª · T${e.turn}</small>　${e.p === null ? "" : badge(e.t) + esc(L.teams[e.t].players[e.p].name) + " · "}<b>${esc(e.k)}${e.saved ? " → " + esc(e.saved.k) : ""}</b></span>${can ? btn(e.batch ? "Deshacer grupo" : "Quitar", "send({op:&#39;quitar&#39;,g:mi,index:" + j + "})", "tiny") : ""}</div>
 ${e.detail ? "<div>" + esc(e.detail) + "</div>" : ""}${e.note ? "<div>" + esc(e.note) + "</div>" : ""}
 ${e.rolls?.length ? '<div class="row dice">' + e.rolls.map((r) => `<small>${esc(r.title)} · ${r.manual ? "Mesa" : "Auto"} ${r.values.map((v) => "<b>" + v + "</b>").join(" ")}${r.values.length === 2 && r.max === 6 && !["Sorteo", "Duelo"].includes(r.title) ? " = " + (r.values[0] + r.values[1]) : ""}</small>`).join("") + "</div>" : ""}</div>`;
}
function board(g, edit) {
  const fans = lastEntry(g, "fans"),
    weather = lastEntry(g, "weather"),
    receiver = lastEntry(g, "receiver");
  let last = g.events.at(-1);
  let rows = last?.batch
    ? g.events.filter((e) => e.batch === last.batch)
    : last
      ? [last]
      : [];
  return `<article><div class="row spread"><h2>Mesa de partido</h2><small>${fans ? "Afición " + fans.join(" / ") : "Sin afición registrada"} · ${esc(weather || "Clima pendiente")}</small></div>
 ${fans && lastEntry(g, "winner") === null ? "<p>Empate en el sorteo. Pulsa Sorteo para desempatar.</p>" : ""}
 ${receiver != null ? "<p>Última recepción · " + esc(L.teams[g.pair[receiver]].name) + "</p>" : ""}
 ${edit && !fans ? "<p class=muted>Completa el prepartido para habilitar la patada o anota directamente los resultados de mesa.</p>" : ""}
 ${
   edit
     ? `<div class=row>${Object.entries(toolLabels)
         .filter(
           ([k]) =>
             !(k === "pre" && fans) &&
             !(k === "toss" && (!fans || lastEntry(g, "winner") !== null)) &&
             !(
               k === "patadaMesa" &&
               (!fans || lastEntry(g, "winner") === null)
             ) &&
             !(k === "income" && L.c.format !== "Liga"),
         )
         .map(([k, v]) =>
           btn(
             v,
             "deskSelect('" + k + "')",
             (!fans && k === "pre") || (fans && k === "patadaMesa")
               ? "primary"
               : "",
           ),
         )
         .join("")}</div>
 <div id=workbench>${deskForm(g)}</div>`
     : ""
 }
 ${rows.map((e) => eventLine(g, e, g.events.indexOf(e), false)).join("")}</article>`;
}

function match() {
  const g = L.games[mi],
    [a, b] = g.pair,
    edit = !done(g) && ready(L, g) && (actor === -1 || g.pair.includes(actor));
  let side = (i) =>
    `<article><h2>${link(i)}</h2>${
      edit && (actor === -1 || actor === i)
        ? `<form onsubmit="addEvent(event,${i})"><label>Jugador<select name=p>${L.teams[i].players.map((p, j) => (p.out || p.rest ? "" : opt(j, "#" + (j + 1) + " " + p.name))).join("")}</select></label><div class="row line">${["TD", "Pase", "Baja", "Falta", "KO", "Lesión"].map((k) => `<button class="${k === "TD" ? "primary" : ""}">${k}</button>`).join("")}</div>
 <details><summary>Más sucesos y resultados manuales</summary><label>Suceso<select name=extra>${Object.keys(
   points,
 )
   .filter(
     (k) =>
       ![
         "Acción D6",
         "Expulsión anulada",
         "Sigue KO",
         "Reservas",
         "Armadura intacta",
         "Sorteo de jugador",
         "Lesión permanente",
       ].includes(k),
   )
   .map((k) => opt(k, k, "Intercepción"))
   .join(
     "",
   )}</select></label><label>Detalle<input name=note maxlength=250></label>${submit("Anotar suceso")}</details></form>`
        : ""
    }<p>${score(g, i, "Baja")} bajas · ${score(g, i, "Pase")} pases</p>${g.signed.includes(i) ? "<b>✓ Acta firmada</b>" : edit && (actor === -1 || actor === i) ? btn("Firmar acta", "sign(" + i + ")", "primary") : "Pendiente de firma"}</article>`;
  return `<div class="row spread">${btn("← Jornada " + g.r, "round=" + g.r + ";go(1)")}${btn("Reglas rápidas", "openRules()", "primary")}<b>${!started(L) ? "Pendiente de inicio" : done(g) ? "Acta cerrada" : ready(L, g) ? "Acta abierta" : "Falta cerrar un partido anterior"}</b></div>
 <section class="hero center"><div class=kicker>PARTE ${g.half}　·　TURNO ${g.turn}</div><div style="overflow-wrap:anywhere" class=score>${esc(L.teams[a].name)}　${score(g, a)} – ${score(g, b)}　${esc(L.teams[b].name)}</div></section>
 <article class="row spread"><b id=clock>00:00</b>${edit ? btn(g.started ? "Pausar" : "Iniciar cronómetro", "clockAction(false)") + btn("Reiniciar", "clockAction(true)") : ""}<small>Cronómetro manual</small></article>${edit ? `<div class="row spread step"><small>Entrada ${g.events.filter((e) => e.kick).length || "—"} · Parte ${g.half} · Turno ${g.turn}</small>${g.turn < 8 ? btn("Siguiente turno", "advanceTurn(false)") : ""}${g.half < 3 ? btn(g.half === 1 ? "Segunda parte" : "Prórroga", "advanceTurn(true)") : ""}</div>` : ""}${board(g, edit)}<div class=grid>${side(a)}${side(b)}</div>
 <article><h2>Turno y cierre</h2>${edit ? `<form id=report onsubmit="report(event)"><div class=row>${field("half", "Parte (1–3)", g.half)}${field("turn", "Turno (1–8)", g.turn)}${L.c.format === "Liga" ? field("home", "Ingresos local · k", g.money[0]) + field("away", "Ingresos visitante · k", g.money[1]) : ""}</div><label>Incentivos, incidencias y acuerdos<textarea name=notes maxlength=600>${esc(g.notes)}</textarea></label>${submit("Guardar acta")} <small>Guarda antes de firmar. Cualquier cambio anula ambas firmas.</small></form>` : esc(g.notes) + " · Ingresos " + g.money.join(" / ") + " k"}</article>
 ${edit && L.c.format === "Liga" ? '<article><label>Hinchas tras el partido · D6 local y visitante, opcional<input id=fanDice placeholder="Ej. 4 2 · vacío para conservar los hinchas"></label><small>Los introduce quien da la segunda firma. Con empate no se tira.</small></article>' : ""}
 <article><h2>Eventos · ${g.events.length}</h2><small>Los botones rápidos registran el resultado final. En «Falta y lesiones» se resuelve toda la secuencia. No anotes ambos para la misma jugada.</small>${g.events
   .map((e, j) => eventLine(g, e, j, edit))
   .reverse()
   .join("")}</article>
 ${done(g) && g.fanRolls ? "<p>Hinchas · D6 local y visitante · " + g.fanRolls.join(" / ") + (g.fanManual ? " · Mesa" : " · Auto") + "</p>" : ""}${done(g) && actor === -1 ? btn("Reabrir y revertir efectos", "reopen()") : ""}`;
}
function advanceTurn(half) {
  const g = L.games[mi];
  if (half && !confirm("¿Pasar a la siguiente parte y volver al turno 1?"))
    return;
  send({
    op: "acta",
    g: mi,
    home: g.money[0],
    away: g.money[1],
    half: g.half + Number(half),
    turn: half ? 1 : g.turn + 1,
    notes: g.notes,
  });
}
function report(e) {
  e.preventDefault();
  let d = data(e.target);
  send({
    op: "acta",
    g: mi,
    home: +(d.home || 0),
    away: +(d.away || 0),
    half: +d.half,
    turn: +d.turn,
    notes: d.notes,
  });
}
function addEvent(e, t) {
  e.preventDefault();
  send({
    op: "evento",
    g: mi,
    t,
    p: +data(e.target).p,
    k:
      e.submitter.textContent === "Anotar suceso"
        ? data(e.target).extra
        : e.submitter.textContent,
    note: data(e.target).note || "",
  });
}
function sign(t) {
  if (
    confirm(
      "¿Confirmar marcador, eventos e ingresos guardados? La segunda firma cierra el acta.",
    )
  ) {
    const g = L.games[mi],
      raw = $("fanDice")?.value.trim();
    const manualFans =
      g.signed.length && delta(g) && raw
        ? raw.split(/[, +;]+/).map(Number)
        : null;
    if (manualFans && manualFans.length !== 2)
      return tell("Introduce los dos D6 de hinchas");
    send({ op: "firma", g: mi, t, manualFans });
  }
}
function reopen() {
  let reason = prompt("Motivo de la corrección");
  if (reason) send({ op: "reabrir", g: mi, reason });
}
function leaders() {
  let st = stats(L).sort((a, b) => b[sort] - a[sort]);
  return `<div class=grid>${["TD", "Baja", "Pase"].map((k) => `<article><small>${k === "TD" ? "Touchdowns" : k + "s"}</small><div class=number>${st.reduce((n, r) => n + r[k], 0)}</div></article>`).join("")}</div><article><div class="row spread"><h2>Estadísticas individuales</h2><select aria-label="Ordenar" onchange="sort=this.value;render()">${["TD", "Baja", "Pase", "Falta", "Expulsión", "KO", "MVP", "Intercepción", "pe", "Muerte"].map((k) => opt(k, k === "pe" ? "PE disponibles" : k, sort)).join("")}</select></div>
 ${table(
   "Jugador|Equipo|TD|Bajas|Pases|INT|MVP|Faltas|Exp.|KO|PE|Estado",
   st.map((r) => [
     esc(r.name),
     link(r.i),
     r.TD,
     r.Baja,
     r.Pase,
     r.Intercepción,
     r.MVP,
     r.Falta,
     r.Expulsión,
     r.KO,
     r.pe,
     L.teams[r.i].players[r.j].out || "Activo",
   ]),
 )}</article>`;
}
function admin() {
  let c = L.c;
  const rules = (x) =>
    `<div class=row>${field("win", "Victoria", x.win)}${field("draw", "Empate", x.draw)}${field("loss", "Derrota", x.loss)}${field("bonus", "Extra por ≥3 TD", x.bonus)}</div><label>Bases y reglas de la casa<textarea name=rules maxlength=600>${esc(x.rules)}</textarea></label>`;
  return `${
    actor === -1
      ? `<div class=split><article><h2>Nueva competición</h2><form onsubmit="configure(event,true)">${field("name", "Nombre", "", "text")}<div class=row><label>Formato<select name=format><option>Liga</option><option>Resurrección</option><option>Copa</option><option>Suizo</option></select></label>${field("legs", "Vueltas de liga (1–2)", 1)}${field("rounds", "Rondas de suizo", 3)}${field("budget", "Presupuesto · k", 1000)}</div>${rules(defaults)}${submit("Crear competición")}</form></article>
 <article><h2>${esc(L.name)}</h2><p>${c.format} · ${c.budget} k por equipo</p><form onsubmit="configure(event,false)">${rules(c)}${submit("Recalcular clasificación")}</form></article></div>`
      : `<article>${esc(c.rules)} · ${c.win} / ${c.draw} / ${c.loss} · Extra ${c.bonus}</article>`
  }
 <article><h2>Datos de prueba</h2><p>Referencia 2025 · 32 plantillas con costes y cupos provisionales. Mejoras elegidas con coste automático. Las lesiones leves, incentivos y mejoras especiales requieren revisión manual.</p>${btn("Exportar JSON", "backup()")} ${btn("Actualizar", "load()")}</article>
 <article><h2>Registro de actividad</h2>${
   S.audit
     .filter((e) => e.id === id)
     .reverse()
     .map(
       (e) =>
         `<details><summary>${new Date(e.at).toLocaleString("es")} · ${e.actor === -1 ? "Comisario" : esc(L.teams[e.actor]?.name)} · ${esc(e.a.op)}</summary>${esc(JSON.stringify(e.a))}</details>`,
     )
     .join("") || "Sin cambios manuales."
 }</article>`;
}
function configure(e, fresh) {
  e.preventDefault();
  let d = data(e.target),
    v = {
      win: +d.win,
      loss: +d.loss,
      draw: +d.draw,
      bonus: +d.bonus,
      rules: d.rules,
    };
  if (fresh)
    send(
      {
        op: "crear",
        name: d.name,
        config: {
          ...v,
          format: d.format,
          budget: +d.budget,
          legs: +d.legs,
          rounds: +d.rounds,
        },
      },
      3,
    );
  else send({ op: "reglas", ...v }, 2);
}
function download(name, body, type) {
  let a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([body], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function backup() {
  download(
    "TourGame.json",
    JSON.stringify(
      acting === null
        ? S
        : { leagues: [{ ...L, members: undefined, log: [] }] },
      null,
      2,
    ),
    "application/json",
  );
}
function csv() {
  download(
    "Clasificacion.csv",
    "\ufeffEquipo;PJ;G;E;P;TD+;TD-;Bajas;Pts\n" +
      standings(L)
        .map((r) =>
          [
            '"' + r.name.replace(/^[=+@-]/, "'$&").replaceAll('"', '""') + '"',
            r.pj,
            r.w,
            r.d,
            r.l,
            r.f,
            r.a,
            r.b,
            r.pts,
          ].join(";"),
        )
        .join("\n"),
    "text/csv",
  );
}
function render() {
  L = S.leagues[id];
  if ((page === 6 && !L.games[mi]) || (page === 7 && !L.teams[ti])) page = 0;
  $("top").innerHTML =
    `<div class=brand>TOUR<span>GAME</span></div><select aria-label="Competición" onchange="switchLeague(+this.value)">${S.leagues.map((l, i) => opt(i, l.name, id)).join("")}</select>`;
  $("nav").innerHTML = [
    "Resumen",
    "Jornadas",
    "Clasificación",
    "Equipos",
    "Estadísticas",
    actor === -1 ? "Comisario" : "Bases",
  ]
    .map((n, i) =>
      btn(
        n,
        "go(" + i + ")",
        i === ([6, 7].includes(page) ? (page === 6 ? 1 : 3) : page)
          ? "active"
          : "",
      ),
    )
    .join("");
  if (page !== 6)
    $("top").insertAdjacentHTML(
      "beforeend",
      btn("Reglas rápidas", "openRules()", "tiny"),
    );
  if (acting !== null) $("top").querySelector("select").disabled = true;
  $("nav").insertAdjacentHTML(
    "afterbegin",
    btn("Participantes", "go(8)", page === 8 ? "active" : ""),
  );
  if (actor === -2)
    $("nav").insertAdjacentHTML(
      "afterbegin",
      btn("Crear mi equipo", "go(3)", page === 3 ? "active" : ""),
    );
  if (actor >= 0)
    $("nav").insertAdjacentHTML(
      "afterbegin",
      btn(
        "Mi equipo",
        "go(7,actor)",
        page === 7 && ti === actor ? "active" : "",
      ),
    );
  $("app").innerHTML =
    (acting !== null
      ? '<article class="row spread">Simulación · ' +
        esc(myAlias) +
        btn("Volver al comisario", "localView(null)") +
        "</article>"
      : "") +
    [home, calendar, ranks, teams, leaders, admin, match, team, directory][
      page
    ]() +
    `<footer>BILBOHAMMER　 /　${online ? "Liga compartida" : "Prueba local en este navegador"} · ${actor === -1 ? "Comisario" : actor === -2 ? esc(myAlias) : esc(L.teams[actor]?.coach)} · v0.7</footer>`;
  $("app").insertAdjacentHTML("afterbegin", phaseBanner());
  if (page === 0 && acting === null)
    $("app").querySelector(".hero").insertAdjacentHTML("afterend", trialPanel());
  calc();
}
document.addEventListener("input", (e) => {
  if (e.target.closest("#positions")) calc();
});
queueMicrotask(() => load().catch((e) => ($("app").textContent = e.message)));
if (online)
  setInterval(async () => {
    if (
      !S ||
      $("quick").open ||
      document.activeElement.closest("form") ||
      document.querySelector("[data-dirty]")
    )
      return;
    try {
      let rev = S.rev,
        v = await api("/state");
      if (!$("quick").open && v.state.rev > rev && S.rev === rev) {
        S = v.state;
        if (started(S.leagues[id])) editing = null;
        if (actor !== v.actor) {
          actor = v.actor;
          if (actor === -2) go(0);
          else go(7, actor);
        } else render();
      }
    } catch {
      tell("No se pudo sincronizar");
    }
  }, 2000);
document.addEventListener("input", (e) => {
  if (e.target.id === "fanDice") e.target.dataset.dirty = "1";
  if (
    e.target.form &&
    (page !== 6 || e.target.name !== "p" || e.target.form.id === "rollform")
  )
    e.target.form.dataset.dirty = "1";
});
function switchLeague(i) {
  go(0);
  if (page === 0) {
    id = i;
    round = 0;
    render();
  } else render();
}
function clockAction(reset) {
  send({ op: "reloj", g: mi, reset });
}
setInterval(() => {
  if (!$("clock")) return;
  let g = L.games[mi],
    n = Math.floor((g.clock + (g.started ? Date.now() - g.started : 0)) / 1000);
  $("clock").textContent = [Math.floor(n / 60), n % 60]
    .map((x) => String(x).padStart(2, "0"))
    .join(":");
}, 250);
function hint(a) {
  return a.attr
    ? "Mejora en un punto la característica seleccionada."
    : glossary[a.k][1];
}
function rollUI(t, p, i, pe) {
  if (p.pending)
    return `<div class=rules><b>Resultado guardado · ${p.pending.cost} PE pagados</b><br>${Array.isArray(p.pending.roll) ? p.pending.roll.map((k) => glossary[k][0]).join(" / ") : "D8 · " + p.pending.roll + " · Elige un atributo válido o una habilidad."}</div>`;
  if (p.out || p.skills.length >= 6) return "";
  const cats = [
    ...new Set(
      choices(t, p)
        .filter((x) => !x.secondary)
        .map((x) => x.cat),
    ),
  ];
  return `<details><summary>Mejora aleatoria o de atributo</summary><p>Los PE se descuentan al tirar. Elige entre dos resultados de una categoría primaria o tira un D8 para mejorar un atributo.</p><div class=row>${[
    ...cats,
    "attr",
  ]
    .map((k) => {
      let cost = rollCost(p, k);
      return `<button type=button ${cost > pe ? "disabled" : ""} onclick="rollUIAction(${i},'${k}',${cost})">${categories[k] || "Atributo"} · ${cost} PE</button>`;
    })
    .join("")}</div></details>`;
}
function rollUIAction(p, cat, cost) {
  if (confirm("¿Gastar " + cost + " PE y guardar la tirada?"))
    send({ op: "tirada", p, t: ti, cat });
}
