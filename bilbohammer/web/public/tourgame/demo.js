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
