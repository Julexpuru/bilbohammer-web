const races = {
  "Elfos oscuros": [
    50,
    ["Línea", 65, 16],
    ["Corredor", 80, 2],
    ["Asesino", 90, 2],
    ["Blitzer", 105, 2],
    ["Bruja", 110, 2],
  ],
  Skaven: [
    50,
    ["Rata de clan", 50, 16],
    ["Lanzador", 80, 2],
    ["Corredor", 85, 2],
    ["Blitzer", 90, 2],
    ["Rata ogro", 150, 1],
  ],
  Humanos: [
    50,
    ["Línea", 50, 16],
    ["Halfling", 30, 3],
    ["Receptor", 75, 2],
    ["Lanzador", 75, 2],
    ["Blitzer", 85, 2],
    ["Ogro", 140, 1],
  ],
  Orcos: [
    60,
    ["Línea", 50, 16],
    ["Goblin", 40, 4],
    ["Lanzador", 75, 2],
    ["Blitzer", 85, 2],
    ["Grandullón", 95, 2],
    ["Trol", 115, 1],
  ],
};
const points = {
  "Acción D6": 0,
  "Expulsión anulada": 0,
  Rebote: 0,
  Touchback: 0,
  Público: 0,
  "Balón suelto": 0,
  "Cambio de turno": 0,
  Demora: 0,
  Esfuerzo: 0,
  Recogida: 0,
  "Lanzar compañero": 0,
  "Pase impreciso": 0,
  Habilidad: 0,
  "Repetición individual": 0,
  "Sigue KO": 0,
  Reservas: 0,
  Falta: 0,
  KO: 0,
  Aturdido: 0,
  Recuperación: 0,
  Contusión: 0,
  "Lesión persistente": 0,
  "Lesión permanente": 0,
  "Armadura intacta": 0,
  "Sorteo de jugador": 0,
  "Pase fallido": 0,
  Recepción: 0,
  Entrega: 0,
  Pérdida: 0,
  Esquiva: 0,
  Bloqueo: 0,
  Penetración: 0,
  Caída: 0,
  Soborno: 0,
  Protesta: 0,
  Regeneración: 0,
  "Segunda oportunidad": 0,
  "Lanzamiento preciso": 1,
  Aterrizaje: 1,
  "Otra acción": 0,
  TD: 3,
  Pase: 1,
  Baja: 2,
  Intercepción: 2,
  MVP: 4,
  Lesión: 0,
  Muerte: 0,
  Expulsión: 0,
  Apotecario: 0,
};
const defaults = {
  budget: 1000,
  win: 3,
  draw: 1,
  loss: 0,
  legs: 1,
  rounds: 3,
  format: "Liga",
  rules: "",
  bonus: 0,
};
function check(v, m = "Datos incorrectos") {
  if (!v) throw Error(m);
}
function num(x, max = 9999, min = 0) {
  check(Number.isInteger(x) && x >= min && x <= max, "Número fuera de rango");
  return x;
}
function str(x) {
  check(
    typeof x === "string" && x.trim() && x.length <= 120,
    "Revisa el texto",
  );
  return x.trim();
}
function league(name, config = {}) {
  let c = { ...defaults, ...config };
  for (let k of ["win", "draw", "loss", "bonus"]) num(c[k], 99);
  num(c.legs, 2, 1);
  num(c.budget, 9999, 1);
  num(c.rounds, 50, 1);
  check(["Liga", "Resurrección", "Copa", "Suizo"].includes(c.format));
  return { name: str(name), c, started: false, teams: [], games: [], log: [] };
}
function squad(t) {
  return t.players.filter((p) => !p.out);
}
function started(l) {
  return l.started ?? Boolean(l.games.length);
}
function rrPrice(race, active = false) {
  return races[race][0] * (active ? 2 : 1);
}
function staffValue(t) {
  return (
    t.rr * rrPrice(t.race) +
    50 * t.apo +
    10 * ((t.assistants ?? 0) + (t.cheers ?? 0))
  );
}
function initialCost(t) {
  return value(t) + 5 * ((t.fans ?? 1) - 1);
}
function currentValue(t) {
  return (
    value(t) -
    squad(t).reduce((n, p) => {
      if (p.rest) return n + p.price;
      if (
        spec(t.race).includes("Low Cost Linemen") &&
        ["Gnoblar", "Línea"].includes(p.role)
      )
        return n + races[t.race].find((x) => x[0] === p.role)[1];
      return n;
    }, 0)
  );
}
function busy(l, i) {
  return l.games.some(
    (g) =>
      !done(g) &&
      g.pair.includes(i) &&
      (g.opened ||
        g.started ||
        g.clock ||
        g.events.length ||
        g.signed.length ||
        g.notes ||
        g.money.some(Boolean)),
  );
}
function canRelease(t, p) {
  return (
    !p.out &&
    !p.pending &&
    squad(t).filter((x) => x !== p && !x.rest).length >= 11
  );
}
function begin(l) {
  check(
    l.games.length && !started(l),
    "Genera el calendario antes de iniciar la competición",
  );
  check(!l.members?.some((m) => m.team === null), "Faltan plantillas");
  for (const t of l.teams) {
    check(
      squad(t).length >= 11 &&
        squad(t).length <= 16 &&
        t.cash >= 0 &&
        initialCost(t) + t.cash === l.c.budget,
      "Revisa el presupuesto y la plantilla de " + t.name,
    );
  }
  l.started = true;
}
function value(t) {
  return squad(t).reduce((a, p) => a + p.price, 0) + staffValue(t);
}
function recruit(t, pos, name) {
  const [role, price, max] =
    races[t.race][num(pos, races[t.race].length - 1, 1)];
  check(
    squad(t).length < 16 &&
      squad(t).filter((p) => p.role === role).length < max,
    "Límite de jugadores alcanzado",
  );
  check(t.cash >= price, "Tesorería insuficiente");
  const cap = combined[t.race];
  if (cap && pos >= cap[0]) {
    let big = races[t.race].slice(cap[0]).map((x) => x[0]);
    check(
      squad(t).filter((x) => big.includes(x.role)).length < cap[1],
      "Límite conjunto de grandullones",
    );
  }
  t.cash -= price;
  t.players.push({ name: str(name), role, price, spent: 0, skills: [] });
}
function enroll(
  l,
  { name, coach, race, rr, apo, counts, assistants = 0, cheers = 0, fans = 1 },
) {
  check(!l.games.length && Object.hasOwn(races, race));
  const t = {
    name: str(name),
    coach: str(coach),
    race,
    rr: num(rr, 8),
    apo: num(apo, 1),
    assistants: num(assistants, 6),
    cheers: num(cheers, 6),
    fans: num(fans, 3, 1),
    players: [],
  };
  check(
    !l.teams.some((x) => x.name.toLowerCase() === t.name.toLowerCase()),
    "Nombre repetido",
  );
  check(!apo || !noApo.includes(race), "Este equipo no admite apotecario");
  check(
    Array.isArray(counts) && counts.length === races[race].length - 1,
    "Plantilla incompleta",
  );
  const required =
    initialCost(t) +
    counts.reduce((sum, n, j) => sum + num(n, 16) * races[race][j + 1][1], 0);
  check(
    required <= l.c.budget,
    "Superas el presupuesto de la liga en " + (required - l.c.budget) + " k",
  );
  t.cash = l.c.budget - initialCost(t);

  counts.forEach((n, i) => {
    for (let j = 0; j < num(n, 16); j++)
      recruit(t, i + 1, races[race][i + 1][0] + " " + (j + 1));
  });
  check(t.players.length >= 11, "Se necesitan al menos 11 jugadores");
  l.teams.push(t);
}
function game(l, r, a, b) {
  l.games.push({
    r,
    pair: [a, b],
    events: [],
    signed: [],
    money: [0, 0],
    notes: "",
    turn: 1,
    half: 1,
    clock: 0,
    started: 0,
  });
}
function schedule(l) {
  let a = l.teams.map((_, i) => i);
  check(
    !l.games.length && a.length >= 2,
    "Se necesitan dos equipos y una liga nueva",
  );
  if (l.c.format === "Suizo") return swiss(l, 1);
  if (l.c.format === "Copa") {
    check(
      (a.length & (a.length - 1)) === 0,
      "La copa admite 2, 4, 8, 16… equipos",
    );
    while (a.length) game(l, 1, a.shift(), a.pop());
    return;
  }
  if (a.length % 2) a.push(null);
  for (let leg = 0; leg < l.c.legs; leg++)
    for (let r = 1; r < a.length; r++) {
      for (let i = 0; i < a.length / 2; i++) {
        let x = a[i],
          y = a.at(-1 - i);
        if (x === null || y === null) continue;
        if ((leg + (i ? i : r)) % 2) [x, y] = [y, x];
        game(l, leg * (a.length - 1) + r, x, y);
      }
      a.splice(1, 0, a.pop());
    }
}
const done = (g) => g.signed.length === 2;
const score = (g, t, k = "TD") =>
  g.events.filter((e) => e.t === t && e.k === k).length;
const delta = (g) => score(g, g.pair[0]) - score(g, g.pair[1]);
function standings(l) {
  let rows = l.teams.map((t, i) => ({
    i,
    name: t.name,
    pj: 0,
    w: 0,
    d: 0,
    l: 0,
    f: 0,
    a: 0,
    b: 0,
    pts: 0,
  }));
  for (const g of l.games.filter(done))
    g.pair.forEach((id, j) => {
      let r = rows[id],
        f = score(g, id),
        a = score(g, g.pair[1 - j]);
      r.pj++;
      r.f += f;
      r.a += a;
      r.b += score(g, id, "Baja");
      r[f > a ? "w" : a > f ? "l" : "d"]++;
      r.pts +=
        (f > a ? l.c.win : a > f ? l.c.loss : l.c.draw) +
        (f >= 3 ? l.c.bonus : 0);
    });
  return rows.sort(
    (a, b) =>
      b.pts - a.pts ||
      b.f - b.a - (a.f - a.a) ||
      b.f - a.f ||
      b.b - a.b ||
      a.name.localeCompare(b.name, "es"),
  );
}
function stats(l) {
  let rows = l.teams.map((t, i) =>
    t.players.map((p, j) => ({
      i,
      j,
      name: p.name,
      pe: -p.spent,
      ...Object.fromEntries(Object.keys(points).map((k) => [k, 0])),
    })),
  );
  for (let g of l.games.filter(done))
    for (let e of g.events) {
      if (e.p === null) continue;
      if (e.saved) e = { ...e, ...e.saved };
      let r = rows[e.t][e.p];
      r[e.k]++;
      let brutes =
        l.c.format === "Liga" && spec(l.teams[e.t].race).includes("Brawlin");
      r.pe +=
        brutes && e.k === "TD" ? 2 : brutes && e.k === "Baja" ? 3 : points[e.k];
    }
  return rows.flat();
}
function ready(l, g) {
  return (
    started(l) &&
    !l.games.some(
      (h) => h.r < g.r && !done(h) && h.pair.some((i) => g.pair.includes(i)),
    )
  );
}
function closeGame(l, g) {
  if (l.c.format === "Suizo" && g.r < l.c.rounds && l.games.every(done))
    swiss(l, g.r + 1);
  if (l.c.format === "Liga") {
    g.pair.forEach((i, j) => {
      let t = l.teams[i];
      t.cash += g.money[j];
      if (g.fanRolls) {
        const d = g.fanRolls[j],
          f = t.fans ?? 1,
          result = (j === 0 ? 1 : -1) * delta(g);
        t.fans =
          result > 0 && d >= f
            ? Math.min(f + 1, 7)
            : result < 0 && d < f
              ? Math.max(f - 1, 1)
              : f;
      }
      for (let p of t.players) p.rest = false;
      for (let e of g.events.filter((e) => e.t === i)) {
        if (e.saved) e = { ...e, ...e.saved };
        let p = t.players[e.p];
        if (e.k === "Muerte") p.out = "Fallecido";
        if (["Lesión", "Lesión persistente", "Lesión permanente"].includes(e.k))
          p.rest = true;
        if (e.k === "Lesión persistente") p.niggles = (p.niggles ?? 0) + 1;
        if (e.k === "Lesión permanente" && Number.isInteger(e.loss))
          (p.losses ??= []).push(e.loss);
      }
    });
  }
  if (l.c.format === "Copa") {
    check(delta(g) !== 0, "La copa requiere desempate");
    let round = l.games.filter((h) => h.r === g.r);
    if (round.length > 1 && round.every(done)) {
      let winners = round.map((h) => h.pair[delta(h) > 0 ? 0 : 1]);
      while (winners.length) game(l, g.r + 1, winners.shift(), winners.shift());
    }
  }
}
function apply(l, a, actor = -1) {
  let admin = actor === -1,
    t = l.teams[a.t],
    g = l.games[a.g],
    p = t?.players[a.p];
  let owner = admin || actor === a.t;
  if (actor === -2) check(a.op === "alta", "Crea primero tu equipo");
  if (a.op === "iniciar") {
    check(admin, "Solo el comisario puede iniciar la competición");
    begin(l);
  } else if (a.op === "plantilla") {
    check(owner && t && !started(l), "Inscripciones cerradas");
    const copy = { ...l, games: [], teams: l.teams.filter((x) => x !== t) };
    enroll(copy, a);
    const fresh = copy.teams.at(-1);
    for (const role of races[a.race].slice(1).map((x) => x[0])) {
      const old =
        t.race === a.race ? t.players.filter((p) => p.role === role) : [];
      fresh.players
        .filter((p) => p.role === role)
        .forEach((p, j) => {
          if (old[j]) p.name = old[j].name;
        });
    }
    l.teams[a.t] = fresh;
  } else if (a.op === "bajaEquipo") {
    check(admin && !l.games.length && t, "Inscripciones cerradas");
    l.teams.splice(num(a.t, l.teams.length - 1), 1);
  } else if (
    a.op === "alta" ||
    a.op === "calendario" ||
    a.op === "ajuste" ||
    a.op === "reglas"
  ) {
    check(admin || (actor === -2 && a.op === "alta"), "Solo comisario");
    if (a.op === "alta") enroll(l, a);
    if (a.op === "calendario") schedule(l);
    if (a.op === "reglas") {
      let c = league(l.name, {
        ...l.c,
        win: a.win,
        draw: a.draw,
        loss: a.loss,
        bonus: a.bonus,
        rules: a.rules,
      }).c;
      l.c = c;
    }
    if (a.op === "ajuste") {
      check(
        started(l),
        "La tesorería inicial depende del presupuesto de la liga",
      );
      str(a.reason);
      t.cash = num(a.cash);
    }
  } else if (
    ["tirada", "nombre", "personal", "fichaje", "despido", "mejora"].includes(
      a.op,
    )
  ) {
    check(owner && t, "Sin permiso");
    if (a.op === "nombre") {
      check(!p.out && !busy(l, a.t), "Jugador no disponible");
      p.name = str(a.name);
    } else {
      check(
        l.c.format === "Liga" &&
          l.games.some((h) => done(h) && h.pair.includes(a.t)),
        "Disponible tras el primer partido de liga",
      );
      check(started(l) && !busy(l, a.t), "Hay un acta abierta");
      if (a.op === "personal") {
        if (a.remove === true) {
          check(
            ["apo", "assistants", "cheers"].includes(a.item) && t[a.item] > 0,
            "No se puede retirar",
          );
          t[a.item]--;
        } else if (["assistants", "cheers"].includes(a.item)) {
          check(
            (t[a.item] ?? 0) < 6 && t.cash >= 10,
            "Límite de personal o saldo insuficiente",
          );
          t[a.item] = (t[a.item] ?? 0) + 1;
          t.cash -= 10;
        } else if (a.item === "apo") {
          check(
            !t.apo && !noApo.includes(t.race) && t.cash >= 50,
            "Apotecario no disponible",
          );
          t.apo = 1;
          t.cash -= 50;
        } else {
          let price = rrPrice(t.race, true);
          check(
            a.item === "rr" && t.rr < 8 && t.cash >= price,
            "Segunda oportunidad no disponible",
          );
          t.rr++;
          t.cash -= price;
        }
      } else if (a.op === "fichaje") recruit(t, a.pos, a.name);
      else {
        check(!p.out);
        if (a.op === "despido") {
          check(!p.pending, "Completa antes la mejora");
          check(
            canRelease(t, p),
            "Debes conservar 11 jugadores disponibles para la próxima jornada",
          );
          p.out = "Retirado";
        } else if (a.op === "tirada") {
          const cost = rollCost(p, a.cat);
          check(
            !p.pending &&
              stats(l).find((x) => x.i === a.t && x.j === a.p).pe >= cost,
            "PE insuficientes o tirada pendiente",
          );
          p.spent += cost;
          p.pending = { cost, roll: a.roll, cat: a.cat };
        } else {
          let r = stats(l).find((x) => x.i === a.t && x.j === a.p);
          const offer = choices(t, p).find((x) => x.skill === a.skill);
          check(
            offer &&
              offer.cost === a.cost &&
              offer.extra === a.extra &&
              r.pe >= offer.cost,
            "PE insuficientes o mejora no válida",
          );
          delete p.pending;
          p.spent += a.cost;
          p.price += num(a.extra, 200);
          p.skills.push(str(a.skill));
        }
      }
    }
  } else {
    check(
      g && !done(g) && ready(l, g),
      "Acta cerrada o jornada anterior pendiente",
    );
    check(admin || g.pair.includes(actor), "Sin permiso");
    check(
      !g.pair.some((i) => l.teams[i].players.some((p) => p.pending)),
      "Termina las mejoras pendientes antes del partido",
    );
    if (
      (a.op === "reloj" && !a.reset) ||
      a.op === "mesa" ||
      a.op === "evento" ||
      a.op === "firma" ||
      a.op === "acta"
    )
      g.opened = true;
    if (a.op === "reloj") {
      let now = Date.now();
      if (a.reset) {
        g.clock = 0;
        g.started = 0;
      } else if (g.started) {
        g.clock += now - g.started;
        g.started = 0;
      } else g.started = now;
    } else if (a.op === "firma") {
      check(
        owner && g.pair.includes(a.t) && !g.signed.includes(a.t),
        "Firma no válida",
      );
      g.signed.push(a.t);
      if (done(g)) {
        if (g.started) g.clock += Date.now() - g.started;
        g.started = 0;
        if (l.c.format === "Liga" && delta(g) && a.fanRolls) {
          g.fanRolls = a.fanRolls;
          g.fanManual = Boolean(a.manualFans);
        }
        closeGame(l, g);
      }
    } else {
      g.signed = [];
      if (a.op === "mesa") {
        matchAction(l, g, a, actor);
      } else if (a.op === "evento") {
        check(
          owner &&
            g.pair.includes(a.t) &&
            p &&
            !p.out &&
            !p.rest &&
            Object.hasOwn(points, a.k),
          "Jugador o evento no disponible",
        );
        check(a.k !== "MVP" || !score(g, a.t, "MVP"), "Solo un MVP por equipo");
        check(
          available(g, a.t, a.p) ||
            a.k === "MVP" ||
            (a.k === "Recuperación" &&
              g.events.findLast(
                (e) =>
                  e.t === a.t &&
                  e.p === a.p &&
                  ["KO", "Recuperación"].includes(e.k),
              )?.k === "KO") ||
            a.k === "Apotecario" ||
            a.k === "Regeneración",
          "Jugador fuera del partido",
        );
        check(
          a.k !== "Recuperación" || !available(g, a.t, a.p),
          "El jugador no está KO",
        );
        check(
          ![
            "Expulsión anulada",
            "Sigue KO",
            "Reservas",
            "Acción D6",
            "Lesión permanente",
            "Sorteo de jugador",
            "Armadura intacta",
          ].includes(a.k),
          "Usa la tirada guiada",
        );
        g.events.push({
          k: a.k,
          t: a.t,
          p: a.p,
          turn: g.turn,
          half: g.half,
          note: String(a.note || "").slice(0, 250),
        });
      } else if (a.op === "quitar") {
        const e = g.events[num(a.index, g.events.length - 1)];
        check(
          admin || (e.batch ? e.by === actor : e.t === actor),
          "Sin permiso",
        );
        if (e.batch) {
          check(
            g.events.at(-1).batch === e.batch,
            "Deshaz primero los sucesos posteriores",
          );
          const first = g.events.find((x) => x.batch === e.batch);
          if (first.replaced) delete g.events[first.target].saved;
          if (first.previous) {
            g.money = first.previous;
            g.autoIncome = first.wasAuto;
          }
          if (first.kick === 3) g.turn = first.turn;
          g.events = g.events.filter((x) => x.batch !== e.batch);
        } else {
          check(
            !g.events.some((x) => x.target === a.index),
            "Deshaz primero el tratamiento",
          );
          g.events.splice(a.index, 1);
          for (let row of g.events) if (row.target > a.index) row.target--;
        }
      } else if (a.op === "acta") {
        g.notes = String(a.notes).slice(0, 600);
        if (g.money[0] !== a.home || g.money[1] !== a.away) delete g.autoIncome;
        g.money = [num(a.home), num(a.away)];
        g.turn = num(a.turn, 8, 1);
        g.half = num(a.half, 3, 1);
      } else throw Error("Acción desconocida");
    }
  }
  if (g?.autoIncome && (a.op === "evento" || a.op === "quitar")) {
    const fans = lastEntry(g, "fans");
    if (fans)
      g.money = g.pair.map(
        (i, j) =>
          (fans[0] + fans[1]) * 5 +
          10 * score(g, i) +
          (g.autoIncome[j] ? 0 : 10),
      );
  }
  l.log.push({ at: new Date().toISOString(), ...a, actor });
  return l;
}
const clubs = [
  "Segarru Amegoh",
  "Ratas del Nervión",
  "Deusto Corsairs",
  "Orkos de Sestao",
  "Brujas de Getxo",
  "Plaga de Erandio",
  "Leones de San Mamés",
  "Kráneos Verdes",
  "Sombras de Gorliz",
  "Alcantarillas BC",
  "Acero de Bilbao",
  "Goblin Athletic",
];
function sample(i) {
  return {
    op: "alta",
    race: Object.keys(races)[i % 4],
    name: clubs[i] || "Club " + i,
    coach: "Míster " + (i + 1),
    rr: 2,
    apo: 0,
    counts: [
      [6, 1, 1, 2, 1],
      [5, 1, 2, 2, 1],
      [5, 0, 2, 1, 2, 1],
      [5, 1, 1, 2, 2, 0],
    ][i % 4],
  };
}
function simulate(l, index) {
  const g = l.games[index];
  for (let t of g.pair) {
    for (let j = 0; j < (index * 7 + t * 3 + g.r) % 4; j++)
      apply(l, { op: "evento", g: index, t, p: (t + j) % 11, k: "TD" });
    for (let k of ["Pase", "MVP", ...((index + t) % 2 ? ["Baja"] : [])])
      apply(l, { op: "evento", g: index, t, p: (t + index) % 11, k });
  }
  if (l.c.format === "Copa" && !delta(g))
    apply(l, { op: "evento", g: index, t: g.pair[0], p: 0, k: "TD" });
  for (let t of g.pair) apply(l, { op: "firma", g: index, t }, t);
}
function demo() {
  let l = league("Liga Bilbohammer");
  clubs.forEach((_, i) => apply(l, sample(i)));
  apply(l, { op: "calendario" });
  apply(l, { op: "iniciar" });
  for (let i = 0; i < 12; i++) simulate(l, i);
  return l;
}
if (typeof module !== "undefined")
  module.exports = {
    demo,
    league,
    apply,
    sample,
    simulate,
    stats,
    standings,
    done,
    score,
    delta,
    value,
  };
function initial() {
  return { rev: 0, leagues: [demo()], audit: [] };
}
function update(state, { id, a, rev }, actor = -1, memberId = null) {
  check(
    state.rev === rev,
    "Otra sesión ha guardado cambios. Actualiza antes de continuar.",
  );
  const s = structuredClone(state);
  const l = s.leagues[num(id, s.leagues.length - 1)];
  if (l.started === undefined && !l.games.length) l.started = false;
  const members = (l.members ??= []);
  const me = members.find((m) => m.id === memberId);
  if (memberId !== null)
    check(me && (me.team ?? -2) === actor, "Acceso no disponible");
  if (actor === -2) check(me && a.op === "alta", "Acceso sin inscripción");
  if (a.op === "alta") {
    check(
      me && me.team === null && actor === -2,
      "El equipo lo crea un participante registrado",
    );
    a = { ...a, coach: me.alias };
  }
  if (a.op === "plantilla") {
    const owner = members.find((m) => m.team === a.t);
    if (owner) a = { ...a, coach: owner.alias };
  }
  if (a.op === "calendario")
    check(
      !members.some((m) => m.team === null),
      "Hay participantes sin equipo",
    );
  if (a.op === "participante") {
    check(
      actor === -1 && !l.games.length,
      "Solo el comisario durante las inscripciones",
    );
    let kind = a.kind,
      contact = str(a.contact).normalize("NFKC").trim();
    check(kind === "email" || kind === "club", "Tipo de alta no válido");
    if (kind === "club") contact = contact.replace(/^@/, "");
    check(
      kind === "email"
        ? /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(contact)
        : /^[\p{L}\p{N}_.-]{1,60}$/u.test(contact),
      "Revisa el correo o el usuario",
    );
    const norm = (x) => x.toLowerCase();
    check(
      !members.some(
        (m) => m.kind === kind && norm(m.contact) === norm(contact),
      ),
      "Participante ya registrado en esta liga",
    );
    const alias = str(
      a.alias?.trim() ||
        (kind === "club" ? contact : "Entrenador " + (s.rev + 1)),
    );
    check(
      !alias.includes("@") && alias.length <= 50,
      "Usa un nombre público sin correo",
    );
    check(
      !members.some((m) => norm(m.alias) === norm(alias)),
      "Ese nombre público ya está en uso",
    );
    const mid = s.rev + 1;
    members.push({ id: mid, kind, contact, alias, team: null });
    a = { op: a.op, mid, kind, alias };
  } else if (a.op === "retirar") {
    check(actor === -1 && !l.games.length);
    const i = members.findIndex((m) => m.id === a.mid);
    check(i >= 0 && members[i].team === null, "Retira antes el equipo");
    members.splice(i, 1);
  } else if (a.op === "crear") {
    check(actor === -1);
    s.leagues.push(league(a.name, a.config));
  } else if (a.op === "reabrir") {
    check(actor === -1 && done(l.games[a.g]));
    str(a.reason);
    let idx = l.log.findLastIndex((e) => e.op === "firma" && e.g === a.g);
    check(
      idx >= 0 &&
        !l.log
          .slice(idx + 1)
          .some(
            (e) =>
              [
                "tirada",
                "personal",
                "despido",
                "mejora",
                "fichaje",
                "ajuste",
              ].includes(e.op) || l.games[e.g]?.r > l.games[a.g].r,
          ),
      "Hay movimientos o jornadas posteriores. Revierte primero las actas posteriores.",
    );
    const restored = league(l.name, l.c);
    if (l.started === undefined) delete restored.started;
    for (let e of l.log.filter(
      (e) => e.op !== "reloj" && !(e.op === "firma" && e.g === a.g),
    ))
      apply(restored, e, e.actor);
    restored.games.forEach((g, i) => {
      g.clock = l.games[i].clock;
      g.started = l.games[i].started;
    });
    restored.members = members;
    s.leagues[id] = restored;
  } else {
    if (a.op === "mesa") {
      // Only new submissions pass through update. Replay keeps historical dice.
      const randomAllowed = ["pre", "mvp"].includes(a.kind);
      check(
        randomAllowed ||
          ([
            "kick",
            "toss",
            "hurt",
            "med",
            "argue",
            "note",
            "income",
            "patadaMesa",
          ].includes(a.kind) &&
            a.mode === "manual"),
        "Esta acción se resuelve en mesa",
      );
      a = {
        ...a,
        recordOnly: true,
        previous: a.kind === "income" ? l.games[a.g]?.money : undefined,
        entropy:
          randomAllowed && a.mode !== "manual"
            ? Array.from({ length: a.kind === "pre" ? 4 : 1 }, () =>
                Math.random(),
              )
            : [],
      };
    }
    if (a.op === "firma")
      a = {
        ...a,
        fanRolls: a.manualFans
          ? [num(a.manualFans[0], 6, 1), num(a.manualFans[1], 6, 1)]
          : null,
      };
    if (a.op === "tirada") {
      check(actor === -1 || (actor === a.t && actor >= 0));
      const team = l.teams[a.t];
      a = { ...a, roll: rollOffer(team, team.players[a.p], a.cat) };
    }
    apply(l, a, actor);
    if (a.op === "alta") me.team = l.teams.length - 1;
    if (a.op === "bajaEquipo")
      for (let m of members)
        if (m.team === a.t) m.team = null;
        else if (m.team > a.t) m.team--;
  }
  s.audit.push({ id, actor, a, at: new Date().toISOString() });
  s.rev++;
  return s;
}
if (typeof module !== "undefined")
  Object.assign(module.exports, { initial, update });
Object.assign(races, {
  Amazonas: [
    60,
    ["Águila", 50, 16],
    ["Jaguar", 110, 2],
    ["Piraña", 90, 2],
    ["Pitón", 80, 2],
  ],
  "Orcos negros": [
    60,
    ["Orco negro", 90, 6],
    ["Goblin matón", 45, 16],
    ["Trol entrenado", 115, 1],
  ],
  Bretonianos: [
    60,
    ["Caballero receptor", 90, 2],
    ["Caballero lanzador", 80, 2],
    ["Escudero", 50, 16],
    ["Caballero del Grial", 100, 2],
  ],
  "Elegidos del Caos": [
    50,
    ["Hombre bestia", 55, 16],
    ["Guerrero elegido", 100, 4],
    ["Minotauro", 150, 1],
    ["Ogro", 140, 1],
    ["Trol", 115, 1],
  ],
  "Enanos del Caos": [
    70,
    ["Centauro toro", 130, 2],
    ["Defensa enano", 70, 4],
    ["Herrero de llamas", 80, 2],
    ["Hobgoblin", 40, 16],
    ["Apuñalador", 60, 2],
    ["Minotauro", 150, 1],
  ],
  "Renegados del Caos": [
    70,
    ["Elfo oscuro", 65, 1],
    ["Goblin", 40, 1],
    ["Humano", 50, 16],
    ["Lanzador humano", 75, 1],
    ["Orco", 50, 1],
    ["Skaven", 50, 1],
    ["Minotauro", 150, 1],
    ["Ogro", 140, 1],
    ["Rata ogro", 150, 1],
    ["Trol", 115, 1],
  ],
  Enanos: [
    60,
    ["Blitzer", 100, 2],
    ["Línea", 70, 16],
    ["Corredor", 80, 2],
    ["Matatrolls", 95, 2],
    ["Apisonadora", 120, 1],
  ],
  "Unión élfica": [
    50,
    ["Blitzer", 115, 2],
    ["Receptor", 100, 2],
    ["Línea", 65, 16],
    ["Lanzador", 75, 2],
  ],
  Gnomos: [
    50,
    ["Domador", 55, 2],
    ["Ilusionista", 50, 2],
    ["Línea", 40, 16],
    ["Zorro", 50, 2],
    ["Hombre árbol", 120, 2],
  ],
  Goblins: [
    60,
    ["Gamberro", 60, 1],
    ["Bombardero", 45, 1],
    ["Planeador", 65, 1],
    ["Fanático", 70, 1],
    ["Línea", 40, 16],
    ["Chiflado", 40, 1],
    ["Saltador", 75, 1],
    ["Trol entrenado", 115, 2],
  ],
  Halflings: [
    60,
    ["Receptor", 55, 2],
    ["Fornido", 50, 2],
    ["Aspirante", 30, 16],
    ["Hombre árbol", 120, 2],
  ],
  "Altos elfos": [
    50,
    ["Príncipe dragón", 110, 2],
    ["Línea", 65, 16],
    ["Guerrero fénix", 90, 2],
    ["León blanco", 110, 2],
  ],
  "Nobleza imperial": [
    60,
    ["Guardaespaldas", 85, 4],
    ["Servidor", 45, 16],
    ["Lanzador", 75, 2],
    ["Blitzer noble", 90, 2],
    ["Ogro", 140, 1],
  ],
  Khorne: [
    60,
    ["Merodeador", 50, 16],
    ["Buscasangre", 105, 4],
    ["Khorngor", 70, 2],
    ["Engendro", 160, 1],
  ],
  "Hombres lagarto": [
    70,
    ["Camaleón", 70, 2],
    ["Saurio", 90, 6],
    ["Eslizón", 60, 16],
    ["Kroxigor", 140, 1],
  ],
  "Horrores nigrománticos": [
    70,
    ["Gólem de carne", 110, 2],
    ["Necrófago", 75, 2],
    ["Hombre lobo", 120, 2],
    ["Espectro", 85, 2],
    ["Zombi", 40, 16],
  ],
  "Goblins nocturnos": [
    70,
    ["Garrapato", 85, 2],
    ["Línea", 45, 16],
    ["Pastor", 55, 2],
    ["Jinete", 80, 2],
    ["Cuidador", 70, 2],
    ["Trol entrenado", 115, 1],
  ],
  Nórdicos: [
    60,
    ["Jabalí", 20, 2],
    ["Berserker", 90, 2],
    ["Saqueador", 50, 16],
    ["Ulfwerener", 105, 2],
    ["Valquiria", 95, 2],
    ["Yeti", 140, 1],
  ],
  Nurgle: [
    60,
    ["Hinchado", 110, 4],
    ["Pestigor", 70, 2],
    ["Putrefacto", 40, 16],
    ["Engendro", 140, 1],
  ],
  Ogros: [70, ["Gnoblar", 15, 16], ["Ogro", 140, 5], ["Pateador", 145, 1]],
  "Alianza del Viejo Mundo": [
    70,
    ["Blitzer enano", 100, 1],
    ["Línea enano", 70, 3],
    ["Corredor enano", 80, 1],
    ["Halfling", 30, 3],
    ["Blitzer humano", 85, 1],
    ["Receptor humano", 75, 1],
    ["Línea humano", 50, 16],
    ["Lanzador humano", 75, 1],
    ["Matatrolls", 95, 1],
    ["Hombre árbol", 120, 1],
    ["Ogro", 140, 1],
  ],
  "No muertos": [
    70,
    ["Necrófago", 75, 2],
    ["Momia", 125, 2],
    ["Esqueleto", 40, 16],
    ["Tumulario", 95, 2],
    ["Zombi", 40, 16],
  ],
  Slann: [
    50,
    ["Blitzer", 100, 2],
    ["Receptor", 80, 2],
    ["Línea", 60, 16],
    ["Kroxigor", 140, 1],
  ],
  Snotlings: [
    70,
    ["Saltador", 20, 2],
    ["Lanzahongos", 30, 2],
    ["Vagoneta", 100, 2],
    ["Línea", 15, 16],
    ["Zancudo", 20, 2],
    ["Trol entrenado", 115, 2],
  ],
  "Reyes funerarios": [
    60,
    ["Esqueleto", 40, 16],
    ["Guardián", 115, 4],
    ["Blitzer", 85, 2],
    ["Lanzador", 65, 2],
  ],
  "Habitantes del Submundo": [
    70,
    ["Goblin", 40, 16],
    ["Corredor", 85, 1],
    ["Blitzer", 90, 1],
    ["Rata de clan", 50, 3],
    ["Lanzador", 80, 1],
    ["Snotling", 15, 6],
    ["Rata ogro", 150, 1],
    ["Trol", 115, 1],
  ],
  Vampiros: [
    60,
    ["Siervo", 40, 16],
    ["Blitzer", 110, 2],
    ["Corredor", 100, 2],
    ["Lanzador", 110, 2],
    ["Vargheist", 150, 1],
  ],
  "Elfos silvanos": [
    50,
    ["Bailarín", 130, 2],
    ["Receptor", 90, 2],
    ["Línea", 65, 16],
    ["Lanzador", 85, 2],
    ["Hombre árbol", 120, 1],
  ],
});
const noApo = [
  "Horrores nigrománticos",
  "Nurgle",
  "No muertos",
  "Reyes funerarios",
];
const combined = {
  "Elegidos del Caos": [3, 1],
  "Renegados del Caos": [6, 3],
  "Alianza del Viejo Mundo": [10, 1],
  "Habitantes del Submundo": [7, 1],
};
// Cruces por clasificación con búsqueda acotada para evitar rivales repetidos.
function swiss(l, r) {
  const ids = standings(l).map((x) => x.i);
  check(
    ids.length % 2 === 0,
    "El suizo de prueba admite un número par de equipos",
  );
  check(l.c.rounds < ids.length, "Demasiadas rondas para estos equipos");
  const used = new Set(
    l.games.flatMap((g) => [
      g.pair.join("/"),
      g.pair.slice().reverse().join("/"),
    ]),
  );
  let budget = 50000;
  function pair(a) {
    if (!a.length) return [];
    if (--budget < 0) return null;
    const [x, ...others] = a;
    for (const y of others) {
      if (used.has(x + "/" + y)) continue;
      const rest = pair(others.filter((i) => i !== y));
      if (rest) return [[x, y], ...rest];
    }
    return null;
  }
  let result = pair(ids);
  check(
    result,
    "No hay emparejamiento sin repeticiones dentro del límite de búsqueda",
  );
  for (let [x, y] of result) game(l, r, x, y);
}
if (typeof module !== "undefined")
  Object.assign(module.exports, { races, noApo });
const book =
  typeof module === "undefined"
    ? { profiles, groups, specials, glossary }
    : require("./profiles");
const categories = {
  G: "General",
  A: "Agilidad",
  M: "Mutación",
  P: "Pase",
  S: "Fuerza",
  D: "Tretas",
};
const elite = ["Block", "Dodge", "Guard", "Mighty Blow"];
const costSteps = [
  [6, 10],
  [8, 12],
  [12, 16],
  [16, 20],
  [20, 24],
  [30, 34],
];
const spec = (r) => book.specials[Object.keys(races).indexOf(r)];
function profile(r, role) {
  const pos = races[r].findIndex((x) => x[0] === role) - 1;
  const [, mv, fu, ag, pa, ar, names, primary, secondary] =
    book.profiles[Object.keys(races).indexOf(r)][pos];
  return {
    attr: [mv, fu, ag, pa, ar],
    base: names.replace("Jump up", "Jump Up").split(", ").filter(Boolean),
    primary,
    secondary,
  };
}
function options(t, p) {
  const pr = profile(t.race, p.role),
    costs = costSteps[p.skills.length],
    list = [];
  if (!costs || p.out) return list;
  const known = [...pr.base.map((k) => book.glossary[k][0]), ...p.skills];
  const owns = (k) => known.includes(book.glossary[k][0]);
  for (let [cat, skills] of Object.entries(book.groups)) {
    const secondary = !pr.primary.includes(cat);
    if (secondary && !pr.secondary.includes(cat)) continue;
    for (let k of skills) {
      if (
        owns("Ball & Chain") &&
        [
          "Diving Tackle",
          "Eye Gouge",
          "Frenzy",
          "Grab",
          "Hit and Run",
          "Leap",
          "Multiple Block",
          "On the Ball",
          "Shadowing",
          "Steady Footing",
        ].includes(k)
      )
        continue;
      if (
        (owns("Frenzy") && ["Hit and Run", "Multiple Block"].includes(k)) ||
        (k === "Frenzy" && (owns("Hit and Run") || owns("Multiple Block"))) ||
        (k === "Saboteur" && !owns("Secret Weapon"))
      )
        continue;
      if (
        owns(k) ||
        (k === "Grab" && owns("Frenzy")) ||
        (k === "Frenzy" && owns("Grab")) ||
        (["Strong Arm", "Bullseye"].includes(k) &&
          !owns("Throw Team-mate") &&
          !owns("Kick Team-mate")) ||
        (k === "Lethal Flight" && !owns("Right Stuff")) ||
        (k === "Leap" && owns("Pogo"))
      )
        continue;
      list.push({
        k,
        skill: book.glossary[k][0],
        cat,
        secondary,
        cost: costs[+secondary],
        extra: (secondary ? 40 : 20) + (elite.includes(k) ? 10 : 0),
      });
    }
  }
  return list.sort(
    (a, b) => a.cost - b.cost || a.skill.localeCompare(b.skill, "es"),
  );
}
if (typeof module !== "undefined")
  Object.assign(module.exports, { profile, options });
const attrNames = ["MO", "FU", "AG", "PA", "AR"];
function effective(t, p) {
  return profile(t.race, p.role).attr.map((s, i) => {
    let n =
      p.skills.filter((k) => k === "+" + attrNames[i]).length -
      (p.losses || []).filter((k) => k === i).length;
    if (!n) return s;
    return (
      String(parseInt(s) + ([2, 3].includes(i) ? -n : n)) + (i > 1 ? "+" : "")
    );
  });
}
function choices(t, p) {
  let list = options(t, p);
  if (!p.pending) return list;
  let { roll, cost } = p.pending;
  if (Array.isArray(roll))
    return list
      .filter((x) => roll.includes(x.k))
      .map((x) => ({ ...x, cost: 0 }));
  let allowed = ["4", "43", "403", "403", "03", "20", "21", "01234"][roll - 1];
  let attrs = effective(t, p);
  let inc = attrNames
    .map((name, i) => ({
      skill: "+" + name,
      extra: [20, 60, 30, 20, 10][i],
      cost: 0,
      attr: true,
    }))
    .filter(
      ({ skill }, i) =>
        allowed.includes(i) &&
        attrs[i] !== "-" &&
        parseInt(attrs[i]) !== [9, 8, 1, 1, 11][i] &&
        p.skills.filter((k) => k === skill).length < 2,
    );
  return inc.concat(list.map((x) => ({ ...x, cost: 0 })));
}
function rollCost(p, cat) {
  return (cat === "attr" ? [14, 16, 20, 24, 28, 38] : [3, 4, 6, 8, 10, 15])[
    p.skills.length
  ];
}
function rollOffer(t, p, cat) {
  check(
    !p.pending && !p.out && p.skills.length < 6,
    "No se puede tirar de nuevo",
  );
  if (cat === "attr") return 1 + Math.floor(Math.random() * 8);
  let list = options(t, p).filter((x) => !x.secondary && x.cat === cat);
  check(list.length, "Sin habilidades primarias elegibles");
  return [0, 1].map(() => list[Math.floor(Math.random() * list.length)].k);
}
if (typeof module !== "undefined")
  Object.assign(module.exports, { effective, choices });

if (typeof module !== "undefined")
  Object.assign(module.exports, {
    started,
    rrPrice,
    currentValue,
    initialCost,
    canRelease,
    busy,
  });

// Motor del acta. La entrada aleatoria se fija al aceptar el comando y se reutiliza al reconstruir la liga.
const kickNames = [
  "",
  "",
  "A por el árbitro",
  "Tiempo muerto",
  "Defensa sólida",
  "Patada alta",
  "Afición entregada",
  "Entrenamiento brillante",
  "Cambio de tiempo",
  "Anticipación",
  "¡A la carga!",
  "Tentempié sospechoso",
  "Invasión de campo",
];
const weatherName = (n) =>
  n === 2
    ? "Calor sofocante"
    : n === 3
      ? "Sol deslumbrante"
      : n <= 10
        ? "Tiempo perfecto"
        : n === 11
          ? "Lluvia torrencial"
          : "Ventisca";
const offPitch = [
  "Muerte",
  "Lesión",
  "Expulsión",
  "Contusión",
  "Lesión persistente",
  "Lesión permanente",
];
const lastEntry = (g, key) =>
  g.events.findLast((e) => e[key] !== undefined)?.[key];
function available(g, t, p) {
  const rows = g.events
    .filter((e) => e.t === t && e.p === p)
    .map((e) => e.saved || e);
  return (
    !rows.some((e) => offPitch.includes(e.k)) &&
    rows.findLast((e) => ["KO", "Recuperación"].includes(e.k))?.k !== "KO"
  );
}
function matchAction(l, g, a, actor) {
  const t = a.t,
    p = a.p,
    team = l.teams[t],
    rolls = [],
    batch = (g.seq ?? 0) + 1;
  const sides = g.pair.map((i) => l.teams[i]),
    labels = sides.map((t) => t.name);
  const common = { half: g.half, turn: g.turn, batch, by: actor };
  const rows = [];
  function add(k, extra = {}) {
    rows.push({ ...common, t: null, p: null, k, ...extra });
  }
  function valid(i, j) {
    const x = l.teams[i]?.players[j];
    check(
      g.pair.includes(i) && Number.isInteger(j) && x && !x.out && !x.rest,
      "Jugador no disponible",
    );
    return x;
  }
  function own() {
    check(
      g.pair.includes(t) && (actor === -1 || actor === t),
      "Selecciona tu equipo",
    );
  }
  let cursor = 0;
  function dice(key, title, max, count = 1) {
    const raw = String(a.inputs?.[key] ?? "").trim(),
      manual = raw !== "" && a.mode !== "auto";
    check(
      manual || a.mode !== "manual",
      "Falta la tirada de " + title + " · " + count + "D" + max,
    );
    const values = manual
      ? raw.split(/[, +;]+/).map(Number)
      : Array.from(
          { length: count },
          () => 1 + Math.floor(a.entropy[cursor++] * max),
        );
    check(
      values.length === count &&
        values.every((x) => Number.isInteger(x) && x >= 1 && x <= max),
      "Revisa " + title + " · " + count + "D" + max,
    );
    rolls.push({ title, max, values, manual });
    return values;
  }
  function sum(...args) {
    return dice(...args).reduce((a, b) => a + b, 0);
  }
  const note = String(a.note ?? "")
    .trim()
    .slice(0, 250);
  check(["auto", "manual", "mix"].includes(a.mode), "Modo de dados no válido");
  if (a.kind === "pre") {
    check(!lastEntry(g, "fans"), "El prepartido ya está registrado");
    const fans = dice("fans", "Afición", 3, 2).map(
      (v, i) => v + (sides[i].fans ?? 1),
    );
    const weather = weatherName(sum("climate", "Clima", 6, 2));
    if (
      a.recordOnly &&
      (a.mode === "auto" || !String(a.inputs?.toss ?? "").trim())
    ) {
      add("Prepartido", {
        fans,
        weather,
        detail: `Afición ${fans.join(" / ")} · ${weather} · Sorteo en mesa`,
      });
    } else {
      let [x, y] = dice("toss", "Sorteo", 6, 2);
      while (x === y && a.mode === "auto" && cursor < 22)
        [x, y] = dice("tie" + cursor, "Desempate", 6, 2);
      const winner = x === y ? null : x > y ? 0 : 1;
      add("Prepartido", {
        fans,
        weather,
        winner,
        detail: `Afición ${fans.join(" / ")} · ${weather} · ${winner === null ? "Empate, repetid el sorteo" : labels[winner] + " elige quién recibe"}`,
      });
    }
  } else if (a.kind === "patadaMesa") {
    check(
      lastEntry(g, "fans") && lastEntry(g, "winner") !== null,
      "Completa el prepartido y desempata el sorteo",
    );
    const receiver = num(a.receiver, 1),
      kick = num(a.kick, 12, 2);
    const weather = kick === 8 ? weatherName(num(a.climate, 12, 2)) : undefined;
    if (kick === 3) g.turn += g.turn >= 6 ? -1 : 1;
    add("Patada · " + kickNames[kick], {
      receiver,
      kick,
      weather,
      detail: `Recibe ${labels[receiver]} · Mesa · ${kick}${weather ? " · " + weather : ""}${kick === 3 ? " · Turno " + g.turn : ""}`,
    });
  } else if (a.kind === "toss") {
    check(lastEntry(g, "winner") == null, "Ya hay un ganador del sorteo");
    const [x, y] = dice("toss", "Sorteo", 6, 2),
      winner = x === y ? null : x > y ? 0 : 1;
    add("Sorteo", {
      winner,
      detail:
        winner === null
          ? "Empate, repetid el sorteo"
          : labels[winner] + " elige quién recibe",
    });
  } else if (a.kind === "kick") {
    check(
      lastEntry(g, "fans"),
      "Completa el prepartido antes de tirar la patada",
    );
    check(
      lastEntry(g, "winner") !== null,
      "Repetid el sorteo empatado antes de la patada",
    );
    const receiver = num(a.receiver, 1),
      dir = sum("dir", "Dirección", 8),
      dist = sum("distance", "Distancia", 6),
      n = sum("kick", "Patada", 6, 2);
    const dirText = ["", "↖", "↑", "↗", "←", "→", "↙", "↓", "↘"];
    const data = { receiver, kick: n };
    let effect = "";
    if (n === 2)
      effect = "Un soborno para cada equipo hasta el final del partido.";
    if (n === 3) {
      g.turn = g.turn >= 6 ? g.turn - 1 : g.turn + 1;
      effect = "Marcador de turno ajustado a " + g.turn;
    }
    if ([4, 9, 10].includes(n)) {
      const count = 3 + sum("count", "Jugadores", 3);
      effect = [
        n === 9 ? labels[receiver] : labels[1 - receiver],
        "hasta " + count + " jugadores libres",
        n === 4
          ? "recolocar"
          : n === 9
            ? "avanzar una casilla"
            : "activaciones de carga",
      ].join(" · ");
    }
    if (n === 5) effect = "Un receptor libre puede colocarse bajo el balón.";
    if ([6, 7, 11, 12].includes(n)) {
      const bonus = n === 12 ? lastEntry(g, "fans") : [0, 0];
      if (n === 12 && !lastEntry(g, "fans"))
        check(false, "Registra la afición antes de resolver una invasión");
      const results = dice("contest", "Duelo", 6, 2).map(
        (v, i) =>
          v +
          (n === 6
            ? (sides[i].cheers ?? 0)
            : n === 7
              ? (sides[i].assistants ?? 0)
              : bonus[i]),
      );
      const chosen = [0, 1].filter((i) =>
        n < 11 ? results[i] >= results[1 - i] : results[i] <= results[1 - i],
      );
      effect =
        results.join(" / ") +
        " · " +
        chosen
          .map((i) => {
            if (n === 6)
              return (
                labels[i] + ": apoyo extra al primer bloqueo del próximo turno"
              );
            if (n === 7)
              return labels[i] + ": una segunda temporal para esta entrada";
            if (n === 11)
              return (
                labels[i] +
                (sum("snack" + i, "Tentempié " + (i + 1), 6) === 1
                  ? ": un jugador al banquillo"
                  : ": un jugador con −1 MO y AR esta entrada")
              );
            return (
              labels[i] +
              ": " +
              sum("invasion" + i, "Invasión " + (i + 1), 3) +
              " jugadores aturdidos"
            );
          })
          .join(" · ");
    }
    if (n === 8) {
      data.weather = weatherName(sum("climate", "Nuevo clima", 6, 2));
      effect = data.weather;
      if (data.weather === "Tiempo perfecto")
        effect +=
          " · Dispersión " +
          dice("scatter", "Dispersión", 8, 3)
            .map((d) => dirText[d])
            .join(" ");
    }
    add("Patada · " + kickNames[n], {
      ...data,
      detail: `Recibe ${labels[receiver]} · D8 ${dir} ${dirText[dir]} · ${dist} casillas · ${effect}`,
    });
  } else if (a.kind === "dice") {
    let count = num(a.count, 20, 1),
      max = num(a.max, 100, 2);
    const total = sum("free", "Dados", max, count);
    add("Tirada libre", { detail: `${count}D${max} · Suma ${total}` });
  } else if (a.kind === "note") {
    add("Incidencia", { detail: str(note) });
  } else if (a.kind === "income") {
    check(l.c.format === "Liga", "Solo hay ingresos en liga");
    const fans = lastEntry(g, "fans");
    check(fans, "Falta registrar el prepartido");
    g.money = g.pair.map(
      (i, j) =>
        (fans[0] + fans[1]) * 5 + 10 * score(g, i) + (a.stall?.[j] ? 0 : 10),
    );
    add("Ingresos", {
      detail: g.money.join(" / ") + " k",
      previous: a.previous,
      wasAuto: g.autoIncome,
    });
    g.autoIncome = a.stall;
  } else if (a.kind === "mvp" || a.kind === "pick") {
    own();
    check(
      Array.isArray(a.pool) &&
        a.pool.length &&
        new Set(a.pool).size === a.pool.length,
      "Selecciona candidatos diferentes",
    );
    a.pool.forEach((j) => valid(t, j));
    if (a.kind === "mvp")
      check(
        a.pool.length === 6 && !score(g, t, "MVP"),
        "Elige seis candidatos y un solo MVP por equipo",
      );
    let j = a.pool[sum("pick", "Selección", a.pool.length) - 1];
    add(a.kind === "mvp" ? "MVP" : "Sorteo de jugador", {
      t,
      p: j,
      detail: "Entre dorsales " + a.pool.map((i) => i + 1).join(", "),
    });
  } else if (a.kind === "argue") {
    own();
    valid(t, p);
    const idx = g.events.findLastIndex(
      (e) => e.t === t && e.p === p && e.k === "Expulsión" && !e.saved,
    );
    check(
      idx >= 0 &&
        !g.events.some((e) => e.target === idx && e.k === "Protesta") &&
        !g.events.some((e) => e.t === t && e.coachOut),
      "No hay expulsión que puedas protestar",
    );
    const d = sum("argue", "Protesta", 6);
    if (d === 6) g.events[idx].saved = { k: "Expulsión anulada" };
    add("Protesta", {
      t,
      p,
      target: idx,
      replaced: d === 6,
      coachOut: d === 1,
      detail:
        d === 6
          ? "Expulsión anulada. Se mantiene la pérdida de turno."
          : d === 1
            ? "Expulsión confirmada. No se admiten más protestas de este equipo."
            : "Expulsión confirmada",
    });
  } else if (a.kind === "check") {
    own();
    valid(t, p);
    check(available(g, t, p), "Jugador fuera del partido");
    const d = sum("check", "Prueba", 6),
      mod = num(a.mod, 6, -6),
      goal = num(a.goal, 6, 2);
    const ok = d === 6 || (d !== 1 && d + mod >= goal);
    add("Acción D6", {
      t,
      p,
      detail: `Objetivo ${goal}+ · Modificador ${mod} · ${ok ? "Éxito" : "Fallo"}`,
    });
  } else if (a.kind === "med") {
    own();
    const x = valid(t, p);
    const idx = g.events.findLastIndex(
      (e) =>
        e.t === t &&
        e.p === p &&
        [...offPitch, "KO", "Recuperación"].includes(e.k),
    );
    const target = g.events[idx];
    check(
      target &&
        target.k !== "Expulsión" &&
        target.k !== "Recuperación" &&
        !target.saved,
      "Selecciona un jugador con KO o baja sin resolver",
    );
    const ko = target.k === "KO";
    let replacement = null,
      loss = null,
      label = "",
      detail = "";
    if (a.method === "ko") {
      check(ko, "Este jugador no está KO");
      const v = sum("recover", "Recuperación", 6);
      const ok = v + num(a.mod, 6, -6) >= 4;
      label = ok ? "Recuperación" : "Sigue KO";
      detail = ok ? "Pasa a reservas" : "Permanece inconsciente";
      if (ok) replacement = "Reservas";
    } else if (a.method === "regen") {
      check(
        !ko && profile(team.race, x.role).base.includes("Regeneration"),
        "Necesita Regeneración y una baja",
      );
      check(
        !g.events.some((e) => e.target === idx && e.k === "Regeneración"),
        "Regeneración ya resuelta",
      );
      label = "Regeneración";
      if (sum("recover", "Regeneración", 6) >= 4) replacement = "Reservas";
      detail = replacement || "No se regenera";
    } else {
      check(
        team.apo && !score(g, t, "Apotecario"),
        "No queda apotecario del equipo",
      );
      label = "Apotecario";
      if (ko) {
        replacement = "Aturdido";
        detail = "Se queda aturdido";
      } else {
        const d = sum("cas", "Nueva baja", 16) + (x.niggles || 0);
        const second =
          d <= 8
            ? "Contusión"
            : d <= 10
              ? "Lesión"
              : d <= 12
                ? "Lesión persistente"
                : d <= 14
                  ? "Lesión permanente"
                  : "Muerte";
        let order = [
          "Contusión",
          "Lesión",
          "Lesión persistente",
          "Lesión permanente",
          "Muerte",
        ];
        let useSecond =
          a.method === "second" ||
          (a.method === "best" &&
            order.indexOf(second) < order.indexOf(target.k));
        replacement = useSecond ? second : target.k;
        if (replacement === "Lesión permanente") {
          loss = useSecond
            ? [4, 4, 0, 3, 2, 1][sum("lasting", "Secuela alternativa", 6) - 1]
            : target.loss;
          const attr = parseInt(effective(team, x)[loss]);
          if (!Number.isFinite(attr) || attr === [1, 1, 6, 6, 3][loss]) {
            replacement = "Lesión";
            loss = null;
          }
        }
        if (replacement === "Contusión") replacement = "Reservas";
        detail =
          "Alternativa: " +
          second +
          " · Resultado elegido: " +
          replacement +
          (loss === null ? "" : " −1 " + attrNames[loss]);
      }
    }
    if (replacement) target.saved = { k: replacement, loss };
    add(label, { t, p, target: idx, detail, replaced: Boolean(replacement) });
  } else if (a.kind === "block") {
    own();
    valid(t, p);
    check(available(g, t, p), "Jugador fuera del partido");
    const values = dice("block", "Bloqueo", 6, num(a.count, 3, 1));
    add("Bloqueo", {
      t,
      p,
      detail: values
        .map(
          (v) =>
            [
              "Atacante derribado",
              "Ambos derribados",
              "Empujón",
              "Empujón",
              "Defensor cede",
              "Defensor derribado",
            ][v - 1],
        )
        .join(" / "),
    });
  } else if (a.kind === "hurt") {
    own();
    const victim = valid(t, p);
    check(available(g, t, p), "Ese jugador ya está fuera");
    const traits = profile(team.race, victim.role).base;
    const foul = a.cause === "Falta",
      block = a.cause === "Bloqueo",
      other = g.pair.find((id) => id !== t);
    if (foul || block) {
      valid(other, a.source);
      check(available(g, other, a.source), "El causante está fuera");
    }
    let out = false,
      broken = true,
      result = "Armadura intacta",
      injury = false,
      loss = null;
    const step = num(a.step, 2);
    if (step === 0) {
      const armor = dice("armor", "Armadura", 6, 2);
      out = foul && armor[0] === armor[1];
      broken =
        armor[0] + armor[1] + num(a.armMod, 12, -12) >=
        parseInt(effective(team, victim)[4]);
    }
    if (broken) {
      let casualty = step === 2;
      if (!casualty) {
        const hit = dice("hit", "Heridas", 6, 2);
        out = out || (foul && hit[0] === hit[1]);
        const n = hit[0] + hit[1] + num(a.hitMod, 12, -12),
          small = traits.includes("Stunty");
        casualty = n >= 10;
        if (n === 9 && small) {
          result = "Contusión";
          injury = true;
        } else result = n < (small ? 7 : 8) ? "Aturdido" : "KO";
      }
      if (casualty) {
        injury = true;
        const d = sum("cas", "Baja", 16) + (victim.niggles || 0);
        result =
          d <= 8
            ? "Contusión"
            : d <= 10
              ? "Lesión"
              : d <= 12
                ? "Lesión persistente"
                : d <= 14
                  ? "Lesión permanente"
                  : "Muerte";
        if (result === "Lesión permanente") {
          const idx = [4, 4, 0, 3, 2, 1][sum("lasting", "Secuela", 6) - 1];
          const x = parseInt(effective(team, victim)[idx]);
          if (!Number.isFinite(x) || x === [1, 1, 6, 6, 3][idx])
            result = "Lesión";
          else loss = idx;
        }
      }
    }
    const source =
      foul || block
        ? " · " + labels[g.pair.indexOf(other)] + " #" + (a.source + 1)
        : "";
    add(result, {
      t,
      p,
      loss,
      detail:
        (block || foul ? a.cause : "Otro origen") +
        source +
        (loss === null ? "" : " · −1 " + attrNames[loss]),
    });
    if (foul) add("Falta", { t: other, p: a.source });
    if (block && injury) add("Baja", { t: other, p: a.source });
    if (out)
      add("Expulsión", { t: other, p: a.source, detail: "Dobles en la falta" });
  } else throw Error("Acción no disponible");
  rows[0].rolls = rolls;
  if (note && a.kind !== "note") rows[0].note = note;
  g.events.push(...rows);
  g.seq = batch;
}
if (typeof module !== "undefined")
  Object.assign(module.exports, { matchAction, available, weatherName, ready, kickNames, rollCost });
