/* Teams, team dashboards, cap sheets (with trade simulation), contract explorer. */
{
const T = window.TVI, { E, S, V, $, $$, esc, money, f1, sgn, lastName } = T;

// ------------------------------------------------------------------ team model
function summary(k) {
  const roster = T.rosterBase(k), tracked = roster.filter((p) => p.tvi != null);
  const payroll = T.payrollOf(k);
  const tvi = E.teamTVI(tracked);
  const effs = tracked.filter((p) => p.contractPct != null && p.salary);
  const eff = effs.length ? effs.reduce((a, p) => a + p.contractPct * p.salary, 0) / effs.reduce((a, p) => a + p.salary, 0) : null;
  return { k, roster, tracked, payroll, tvi, eff, best: tracked[0], perM: payroll ? (tvi || 0) / (payroll / 1e7) : null };
}
let _league = null;
function league() {
  if (_league && _league.src === S.players) return _league.rows;
  const rows = T.teamList().map(summary);
  // front-office grade: blend of Team TVI rank and value-per-dollar rank (60/40)
  const pctOf = (vals, v) => (vals.filter((x) => x < v).length / Math.max(1, vals.length - 1)) * 100;
  const tv = rows.map((r) => r.tvi || 0), pm = rows.map((r) => r.perM || 0), ef = rows.map((r) => r.eff || 0);
  rows.forEach((r) => {
    r.score = 0.5 * pctOf(tv, r.tvi || 0) + 0.3 * pctOf(pm, r.perM || 0) + 0.2 * pctOf(ef, r.eff || 0);
  });
  const sc = rows.map((r) => r.score);
  rows.forEach((r) => { r.grade = E.grade(pctOf(sc, r.score)); r.tviRank = rows.filter((x) => (x.tvi || 0) > (r.tvi || 0)).length + 1; r.foRank = rows.filter((x) => x.score > r.score).length + 1; });
  _league = { src: S.players, rows };
  return rows;
}
const gradeTag = (g) => `<span class="tag ${g.startsWith("A") ? "up" : g.startsWith("B") ? "lead" : g.startsWith("C") ? "warn" : "down"}" style="font-size:14px">${g}</span>`;
const posTagCap = (payroll) => { const p = E.capPosition(payroll, S.R); return `<span class="tag ${p.level >= 3 ? "down" : p.level === 2 ? "warn" : p.level === 0 ? "up" : ""}">${p.label}</span>`; };

// ------------------------------------------------------------------ teams overview
V.teams = {
  title: () => "Teams",
  render() {
    const rows = league().slice().sort((a, b) => a.foRank - b.foRank), full = T.hasPayroll();
    return `<section class="band"><div class="wrap">
    <div class="head"><div><p class="crumbs"><a href="#home">Home</a> / Teams</p><h1>Teams</h1><p class="mute" style="margin-bottom:0">30 front offices, graded on how much value they get from what they spend.</p></div>
      <button class="btn" id="tshare">Share the rankings</button></div>
    <div class="card"><div class="kick"><h3>Front-office efficiency ranking</h3><span class="xs mute">Grade = 50% Team TVI, 30% TVI per dollar, 20% contract efficiency</span></div>
    <div class="scroll"><table class="stack"><thead><tr><th>#</th><th class="l">Team</th><th>Grade</th><th>Team TVI</th><th>Payroll</th><th>TVI per $10M</th><th>Contract eff.</th><th class="l">Cap status</th><th class="l">Best player</th></tr></thead><tbody>
    ${rows.map((r) => `<tr><td>${r.foRank}</td><td class="l name"><a href="${T.teamHref(r.k)}"><i class="chip" style="background:${T.teamColor(r.k)}"></i>${esc(T.teamName(r.k))}</a></td><td>${gradeTag(r.grade)}</td>
      <td class="tvi">${f1(r.tvi)}</td><td>${money(r.payroll)}</td><td>${r.perM == null ? "—" : r.perM.toFixed(2)}</td><td>${r.eff == null ? "—" : `<span class="${r.eff >= 0 ? "up" : "down"}">${sgn(r.eff)}%</span>`}</td>
      <td class="l">${full ? posTagCap(r.payroll) : "—"}</td><td class="l">${r.best ? `<a href="${T.pHref(r.best)}">${esc(r.best.name)}</a> <span class="mute">${f1(r.best.tvi)}</span>` : "—"}</td></tr>`).join("")}
    </tbody></table></div></div>
    <h2 style="margin:30px 0 14px">Team dashboards</h2>
    <div class="g4">${rows.slice().sort((a, b) => T.teamName(a.k).localeCompare(T.teamName(b.k))).map((r) => `<a class="card link" href="${T.teamHref(r.k)}" style="border-top:3px solid ${T.teamColor(r.k)}">
      <div class="kick" style="margin-bottom:6px"><h3 style="font-size:17px">${esc(T.teamName(r.k))}</h3>${gradeTag(r.grade)}</div>
      <div class="sm" style="display:flex;justify-content:space-between"><span class="mute">Team TVI</span><b>${f1(r.tvi)} <span class="mute xs">#${r.tviRank}</span></b></div>
      <div class="sm" style="display:flex;justify-content:space-between"><span class="mute">Payroll</span><b>${money(r.payroll)}</b></div>
      ${full ? `<div style="margin-top:6px">${posTagCap(r.payroll)}</div>` : ""}</a>`).join("")}</div>
    </div></section>`;
  },
  after() {
    $("#tshare").onclick = () => {
      const rows = league().slice().sort((a, b) => a.foRank - b.foRank).slice(0, 10);
      T.shareDialog("Share the front-office rankings", "list", { title: "Smartest front offices (TVI)", subtitle: "Value per dollar, Team TVI and contract efficiency",
        rows: rows.map((r) => ({ label: T.teamName(r.k), sub: `Team TVI ${f1(r.tvi)} · ${money(r.payroll)}`, value: r.grade, color: T.teamColor(r.k) })) },
        `Smartest front offices in the NBA, by TVI:\n\n${rows.slice(0, 5).map((r, i) => `${i + 1}. ${T.teamName(r.k)} (${r.grade})`).join("\n")}\n\nYour team? 👇`, "tvi-front-offices.png", T.CFG.SITE_URL + "#teams");
    };
  },
};

// ------------------------------------------------------------------ team dashboard
function pillarAvg(players) { const o = {}; E.PILLARS.forEach(([k]) => { const v = players.map((p) => p[k]).filter((x) => x != null); o[k] = v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; }); return o; }
V.team = {
  title: (abbr) => T.teamName(E.teamKey(String(abbr).toUpperCase())),
  render(abbr) {
    const k = E.teamKey(String(abbr).toUpperCase());
    if (!k) return `<section class="band"><div class="wrap"><h1>Team not found</h1><a href="#teams">All teams</a></div></section>`;
    const L = league(), r = L.find((x) => x.k === k), full = T.hasPayroll();
    const top8 = r.tracked.slice(0, 8), mine = pillarAvg(top8);
    const lg = pillarAvg(L.flatMap((x) => x.tracked.slice(0, 8)));
    const sw = E.PILLARS.map(([pk, l]) => ({ k: pk, l, d: (mine[pk] || 0) - (lg[pk] || 0) })).sort((a, b) => b.d - a.d);
    const bill = full ? E.taxBill(r.payroll, S.R) : 0;
    const byPos = {}; r.roster.forEach((p) => { const pos = p.pos || "—"; byPos[pos] = (byPos[pos] || 0) + (p.salary || 0); });
    const fas = r.roster.filter((p) => p.contract && p.contract.lastSeason === S.season);
    const opts = r.roster.filter((p) => p.contract && p.contract.options.some((o) => o.season === S.next));
    const seasons = full ? S.contracts.seasons.filter((s) => s >= S.season).slice(0, 5) : [];
    return `<section class="band"><div class="wrap" style="--team:${T.teamColor(k)}">
    <div class="phead"><span class="av lg" style="--c:${T.teamColor(k)}">${T.teamAbbr(k)}</span>
      <div><p class="crumbs" style="margin:0"><a href="#teams">Teams</a></p><h1>${esc(T.teamName(k))}</h1>
        <div class="facts"><div><b>${f1(r.tvi)}</b><span>Team TVI · #${r.tviRank}</span></div><div><b>${money(r.payroll)}</b><span>${esc(S.season)} payroll</span></div>
        ${full ? `<div><b>${money(Math.abs(S.R.tax - r.payroll))}</b><span>${r.payroll > S.R.tax ? "over" : "under"} the tax</span></div><div><b>${bill ? money(bill) : "$0"}</b><span>est. tax bill</span></div>` : ""}
        <div><b>${r.eff == null ? "—" : sgn(r.eff) + "%"}</b><span>contract efficiency</span></div></div></div>
      <div class="bigwrap" style="text-align:right"><span class="xs mute" style="display:block">Front office</span><div class="big" style="font-size:clamp(56px,8vw,96px)">${r.grade}</div><span class="xs mute">#${r.foRank} of 30</span></div></div>
    ${full ? `<div class="card" style="margin-top:18px"><div class="kick"><h3>Where they sit · ${esc(S.season)}</h3>${posTagCap(r.payroll)}</div>${T.capBar(r.payroll)}</div>` : ""}
    <div class="btns"><a class="btn pri" href="#cap-${T.teamAbbr(k).toLowerCase()}">Full cap sheet</a><button class="btn" id="totrade">Trade Machine</button><button class="btn" id="tofo">Run this front office</button></div>

    <div class="g12" style="margin-top:18px">
      <div class="card s7"><h3>Roster value</h3><div class="scroll"><table class="stack"><thead><tr><th class="l">Player</th><th class="l">Pos</th><th>Age</th><th>TVI</th><th>Salary</th><th>Yrs</th><th>Contract</th></tr></thead><tbody>
        ${r.roster.map((p) => `<tr><td class="l name">${T.pLink(p)}</td><td class="l">${esc(p.pos || "—")}</td><td>${p.age ?? "—"}</td><td class="tvi">${p.tvi == null ? `<span class="mute sm">—</span>` : f1(p.tvi)}</td><td>${money(p.salary)}</td><td>${p.contract ? p.contract.yearsLeft : "—"}</td><td>${p.contractPct == null ? "—" : `<span class="${p.contractPct >= 0 ? "up" : "down"}">${sgn(p.contractPct)}%</span>`}</td></tr>`).join("")}
        ${(S.dead[k] || []).map((c) => `<tr><td class="l mute">${esc(c.name)} <span class="tag">Waived / dead money</span></td><td></td><td></td><td></td><td>${money(c.current)}</td><td>${c.yearsLeft}</td><td></td></tr>`).join("")}
      </tbody></table></div></div>
      <div class="s5" style="display:grid;gap:18px;align-content:start">
        <div class="card"><h3>Strengths and weaknesses</h3><p class="xs mute" style="margin-top:-6px">Top-8 pillar average vs. the league's top 8s</p>
          ${T.hbars(sw.map((x) => ({ label: `<span class="n">${esc(x.l.split(" ")[0])}</span>`, value: Math.abs(x.d), display: `<span class="${x.d >= 0 ? "up" : "down"}">${sgn(x.d)}</span>`, color: x.d >= 0 ? "var(--up)" : "var(--down)" })), { max: Math.max(10, ...sw.map((x) => Math.abs(x.d))) })}
          <p class="sm" style="margin-bottom:0">Best at <b>${esc(sw[0].l)}</b>. Weakest at <b>${esc(sw[sw.length - 1].l)}</b>.</p></div>
        <div class="card"><h3>Salary by player</h3>${T.hbars(r.roster.filter((p) => p.salary).slice().sort((a, b) => b.salary - a.salary).slice(0, 10).map((p) => ({ label: `<a href="${T.pHref(p)}">${esc(lastName(p.name))}</a>`, value: p.salary, display: money(p.salary), color: T.teamColor(k) })))}</div>
        <div class="card"><h3>Spending by position</h3>${T.hbars(Object.entries(byPos).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).map(([pos, v]) => ({ label: `<span class="n">${esc(pos)}</span>`, value: v, display: money(v) })))}<p class="xs mute" style="margin-bottom:0">Untracked players have no listed position.</p></div>
      </div>
    </div>
    <div class="g12" style="margin-top:18px">
      ${full ? `<div class="card s7"><h3>Future commitments</h3><div class="fig h220" id="tcommit"><svg></svg></div><p class="xs mute">Dashed lines: cap and tax (${esc(S.next)} is a league projection). Later years show money already committed.</p></div>` : ""}
      <div class="card ${full ? "s5" : "s12"}"><h3>Decisions coming</h3>
        <p class="sm mute" style="margin-top:-6px">Free agents after ${esc(S.season)} and options for ${esc(S.next)}</p>
        <div class="mini">${fas.concat(opts.filter((p) => !fas.includes(p))).map((p) => { const o = p.contract.options.find((x) => x.season === S.next); return `<a href="${T.pHref(p)}">${T.who(p, `${p.tvi == null ? "—" : "TVI " + f1(p.tvi)} · ${money(p.salary)}`)}<span class="v">${o ? T.optTag(o.opt) : `<span class="tag">Free agent</span>`}</span></a>`; }).join("") || `<p class="mute">Nothing pending.</p>`}</div></div>
    </div>
    </div></section>`;
  },
  after(abbr) {
    const k = E.teamKey(String(abbr).toUpperCase()); if (!k) return;
    $("#totrade").onclick = () => { S.trade = { teams: [k, k === "NYK" ? "BOS" : "NYK"], moves: {}, picks: [] }; T.store.set("trade", S.trade); location.hash = "trade"; };
    $("#tofo").onclick = () => { T.store.set("fo", { team: k }); location.hash = "frontoffice"; };
    if (T.hasPayroll()) {
      const seasons = S.contracts.seasons.filter((s) => s >= S.season).slice(0, 5);
      T.commitChart($("#tcommit"), seasons, seasons.map((s) => T.payrollOf(k, s)), S.R, S.R2);
    }
  },
};

// ------------------------------------------------------------------ cap sheets
V.caps = {
  title: () => "Cap Sheets",
  render() {
    if (!T.hasPayroll()) return `<section class="band"><div class="wrap"><h1>Cap Sheets</h1><div class="notice">Cap sheets need contracts.csv, which the daily update publishes.</div></div></section>`;
    const rows = T.teamList().map((k) => ({ k, v: T.payrollOf(k), n: T.payrollOf(k, S.next) })).sort((a, b) => b.v - a.v);
    const R = S.R, cnt = (f) => rows.filter(f).length;
    return `<section class="band"><div class="wrap">
    <p class="crumbs"><a href="#home">Home</a> / Cap Sheets</p><h1>Cap Sheets</h1>
    <p class="mute">${esc(S.season)}: cap ${money(R.cap)} · tax ${money(R.tax)} · 1st apron ${money(R.apron1)} · 2nd apron ${money(R.apron2)}. Non-taxpayer MLE ${money(R.ntmle)}, taxpayer MLE ${money(R.tmle)}, room MLE ${money(R.roomMle)}, bi-annual ${money(R.bae)}.</p>
    <div class="kpis" style="margin:16px 0 20px">
      <div class="kpi"><span>Under the cap</span><b>${cnt((r) => r.v <= R.cap)}</b></div><div class="kpi"><span>Taxpayers</span><b>${cnt((r) => r.v > R.tax)}</b></div>
      <div class="kpi"><span>Over 1st apron</span><b>${cnt((r) => r.v > R.apron1)}</b></div><div class="kpi"><span>Over 2nd apron</span><b>${cnt((r) => r.v > R.apron2)}</b></div>
      <div class="kpi"><span>Average payroll</span><b>${money(rows.reduce((a, r) => a + r.v, 0) / 30)}</b></div></div>
    <div class="card"><div class="kick"><h3>Every payroll vs. the lines</h3><span class="xs mute">Tap a team for its full sheet · white tick = tax line</span></div>
      ${T.hbars(rows.map((r) => ({ label: `<a href="#cap-${T.teamAbbr(r.k).toLowerCase()}"><i class="chip" style="background:${T.teamColor(r.k)}"></i>${esc(T.teamName(r.k))}</a>`, value: r.v, display: money(r.v), color: T.capColor(E.capPosition(r.v, R).level) })), { max: Math.max(rows[0].v, R.apron2) * 1.04, mark: R.tax })}
      <div class="legend"><span><i class="chip" style="background:var(--up)"></i>Under cap</span><span><i class="chip" style="background:var(--lead)"></i>Over cap</span><span><i class="chip" style="background:var(--warn)"></i>Taxpayer</span><span><i class="chip" style="background:#ff8a4c"></i>Over 1st apron</span><span><i class="chip" style="background:var(--down)"></i>Over 2nd apron</span></div></div>
    <div class="tbl scroll" style="margin-top:18px"><table class="stack"><thead><tr><th class="l">Team</th><th>${esc(S.season)}</th><th class="l">Status</th><th>Room under tax</th><th>${esc(S.next)} committed</th><th class="l">Exceptions open now</th></tr></thead><tbody>
      ${rows.map((r) => { const tools = E.signingTools(r.v, R).filter((t) => t.tool !== "Minimum contract"); return `<tr><td class="l name"><a href="#cap-${T.teamAbbr(r.k).toLowerCase()}"><i class="chip" style="background:${T.teamColor(r.k)}"></i>${esc(T.teamName(r.k))}</a></td><td>${money(r.v)}</td><td class="l">${posTagCap(r.v)}</td><td class="${R.tax - r.v >= 0 ? "" : "down"}">${money(R.tax - r.v)}</td><td>${money(r.n)}</td><td class="l" style="white-space:normal">${tools.map((t) => esc(t.tool.replace(" (own free agent)", ""))).join(", ") || "Minimum only"}</td></tr>`; }).join("")}
    </tbody></table></div>
    <p class="xs mute">Exceptions shown are the ones a team's payroll allows. Whether a team already used one this season isn't tracked.</p>
    </div></section>`;
  },
};

// trade-simulated roster for one team (from the Trade Machine's current deal)
function simFor(k) {
  const T2 = S.trade || {}; if (!T2.teams || !T2.teams.includes(k)) return null;
  const moves = Object.entries(T2.moves || {}); if (!moves.length) return null;
  const people = T.everyone(), find = (key) => people.find((p) => p.key === key);
  const outs = [], ins = [];
  moves.forEach(([key, dest]) => { const p = find(key); if (!p) return; if (p.team === k && dest !== k) outs.push(p); if (dest === k && p.team !== k) ins.push(p); });
  if (!outs.length && !ins.length) return null;
  return { outs, ins };
}
function capModel(k) {
  const sim = simFor(k), view = sim && T.store.get("capview", "real") === "sim" ? "sim" : "real";
  const outKeys = new Set(sim && view === "sim" ? sim.outs.map((p) => p.key) : []);
  const roster = T.rosterBase(k).filter((p) => !outKeys.has(p.key)).concat(sim && view === "sim" ? sim.ins : []);
  const amt = (p, s) => (p.contract ? E.seasonAmount(p.contract, s) : s === S.season ? p.salary || 0 : 0);
  const dead = S.dead[k] || [];
  const tot = (s) => roster.reduce((a, p) => a + amt(p, s), 0) + dead.reduce((a, c) => a + E.seasonAmount(c, s), 0);
  const seasons = S.contracts.seasons.filter((s) => s >= S.season).slice(0, 5).filter((s, i) => i < 2 || tot(s) > 0);
  const totals = seasons.map(tot);
  return { sim, view, roster, seasons, amt, dead, totals };
}
V.cap = {
  title: (abbr) => T.teamName(E.teamKey(String(abbr).toUpperCase())) + " cap sheet",
  render(abbr) {
    const k = E.teamKey(String(abbr).toUpperCase());
    if (!k || !T.hasPayroll()) return `<section class="band"><div class="wrap"><h1>Cap sheet unavailable</h1><a href="#caps">All cap sheets</a></div></section>`;
    const { sim, view, roster, seasons, amt, dead, totals } = capModel(k);
    const now = totals[0], R = S.R, pos = E.capPosition(now, R);
    const tools = E.signingTools(now, R).filter((t) => t.tool !== "Minimum contract");
    const gtd = roster.reduce((a, p) => a + (p.contract && p.contract.guaranteed ? p.contract.guaranteed : 0), 0);
    return `<section class="band"><div class="wrap" style="--team:${T.teamColor(k)}">
    <p class="crumbs"><a href="#caps">Cap Sheets</a> / ${esc(T.teamName(k))}</p>
    <div class="head"><div><h1>${esc(T.teamName(k))} cap sheet</h1><p class="mute" style="margin-bottom:0">${roster.length} players on the books${dead.length ? ` + ${dead.length} waived` : ""} · <a href="${T.teamHref(k)}">team dashboard</a></p></div>
      ${sim ? `<div class="seg" role="group" aria-label="Cap sheet view"><button data-view="real" aria-pressed="${view === "real"}">Real</button><button data-view="sim" aria-pressed="${view === "sim"}">After your trade</button></div>` : ""}</div>
    ${sim && view === "sim" ? `<div class="notice info" style="margin-bottom:14px">Showing the sheet after the deal in your Trade Machine: out ${sim.outs.map((p) => esc(p.name)).join(", ") || "nobody"}; in ${sim.ins.map((p) => esc(p.name)).join(", ") || "nobody"}. The real sheet isn't changed. <button class="btn sm" id="simreset" style="margin-left:8px">Reset trade</button></div>` : ""}
    <div class="kpis"><div class="kpi"><span>${esc(S.season)} payroll</span><b>${money(now)}</b><i>${pos.label}</i></div>
      <div class="kpi"><span>Cap</span><b class="${now > R.cap ? "" : "up"}">${money(Math.abs(R.cap - now))}</b><i>${now > R.cap ? "over the cap" : "in cap room"}</i></div>
      <div class="kpi"><span>Tax</span><b class="${now > R.tax ? "down" : ""}">${money(Math.abs(R.tax - now))}</b><i>${now > R.tax ? `over · est. bill ${money(E.taxBill(now, R))}` : "under the tax"}</i></div>
      <div class="kpi"><span>1st apron</span><b class="${now > R.apron1 ? "down" : ""}">${money(Math.abs(R.apron1 - now))}</b><i>${now > R.apron1 ? "over" : "under"}</i></div>
      <div class="kpi"><span>2nd apron</span><b class="${now > R.apron2 ? "down" : ""}">${money(Math.abs(R.apron2 - now))}</b><i>${now > R.apron2 ? "over" : "under"}</i></div>
      <div class="kpi"><span>Guaranteed</span><b>${money(gtd)}</b><i>all future years</i></div></div>
    <div class="card" style="margin-top:16px">${T.capBar(now)}</div>
    <div class="tbl scroll" style="margin-top:16px"><table class="stack"><thead><tr><th class="l">Player</th><th>TVI</th>${seasons.map((s) => `<th>${esc(s)}</th>`).join("")}<th>Guaranteed</th><th class="l">Free agent</th></tr></thead><tbody>
      ${roster.map((p) => `<tr${sim && view === "sim" && sim.ins.includes(p) ? ' style="background:rgba(79,124,255,.1)"' : ""}><td class="l name">${T.pLink(p)}${sim && view === "sim" && sim.ins.includes(p) ? ` <span class="tag lead">Incoming</span>` : ""}</td><td class="tvi">${p.tvi == null ? `<span class="mute sm">—</span>` : f1(p.tvi)}</td>
        ${seasons.map((s) => { const y = p.contract && p.contract.years.find((z) => z.season === s); const a = amt(p, s); return `<td>${a ? money(a) : ""}${y && y.opt && s > S.season ? " " + T.optTag(y.opt) : ""}</td>`; }).join("")}
        <td>${p.contract && p.contract.guaranteed ? money(p.contract.guaranteed) : "—"}</td><td class="l">${p.contract ? p.contract.freeAgentYear : "—"}</td></tr>`).join("")}
      ${dead.map((c) => `<tr><td class="l mute">${esc(c.name)} <span class="tag">Waived</span></td><td></td>${seasons.map((s) => `<td class="mute">${E.seasonAmount(c, s) ? money(E.seasonAmount(c, s)) : ""}</td>`).join("")}<td class="mute">${c.guaranteed ? money(c.guaranteed) : "—"}</td><td></td></tr>`).join("")}
      <tr class="total"><td class="l">Total</td><td></td>${totals.map((v) => `<td>${money(v)}</td>`).join("")}<td></td><td></td></tr>
    </tbody></table></div>
    <div class="g12" style="margin-top:18px">
      <div class="card s7"><h3>Long-term outlook</h3><div class="fig h220" id="ccommit"><svg></svg></div><p class="xs mute">${esc(S.next)} lines are a league projection. Options are counted as if picked up.</p></div>
      <div class="card s5"><h3>Signing tools open now</h3>
        <div class="mini">${tools.length ? tools.map((t) => `<div><span><b>${esc(t.tool)}</b><span class="xs mute" style="display:block">${esc(t.note)}</span></span><span class="v">${money(t.max)}</span></div>`).join("") : `<p class="mute">Minimum contracts only.</p>`}</div>
        <p class="xs mute">Based on payroll. Exceptions already used this season aren't tracked.</p></div>
    </div></div></section>`;
  },
  after(abbr) {
    const k = E.teamKey(String(abbr).toUpperCase()); if (!k || !T.hasPayroll()) return;
    $$("[data-view]").forEach((b) => (b.onclick = () => { T.store.set("capview", b.dataset.view); T.rerender(); }));
    const rs = $("#simreset"); if (rs) rs.onclick = () => { S.trade.moves = {}; T.store.set("trade", S.trade); T.rerender(); };
    const m = capModel(k);
    T.commitChart($("#ccommit"), m.seasons, m.totals, S.R, S.R2);
  },
};

// ------------------------------------------------------------------ contract explorer
const C_TABS = [["best", "Best value"], ["worst", "Worst value"], ["paid", "Highest paid"], ["max", "Max deals"], ["young", "Young & cheap"], ["commit", "Biggest commitments"], ["fa", "Upcoming free agents"], ["ext", "Extension candidates"], ["teams", "Team efficiency"]];
const C_STATE = { tab: "best", pos: "", team: "" };
V.contracts = {
  title: () => "Contracts",
  render() {
    const st = C_STATE;
    return `<section class="band"><div class="wrap">
    <div class="head"><div><p class="crumbs"><a href="#home">Home</a> / Contracts</p><h1>Contract Value Explorer</h1><p class="mute" style="margin-bottom:0">Which deals are paying off, which aren't, and what's coming up.</p></div><button class="btn" id="cshare">Share this list</button></div>
    <div class="seg" role="group" aria-label="Lists">${C_TABS.map(([k, l]) => `<button data-ct="${k}" aria-pressed="${st.tab === k}">${l}</button>`).join("")}</div>
    <div class="tools"><select id="cpos" aria-label="Position"><option value="">All positions</option>${["PG", "SG", "SF", "PF", "C"].map((p) => `<option${st.pos === p ? " selected" : ""}>${p}</option>`).join("")}</select>
      <select id="cteam" aria-label="Team"><option value="">All teams</option>${T.teamList().map((k) => `<option value="${k}"${st.team === k ? " selected" : ""}>${esc(T.teamName(k))}</option>`).join("")}</select></div>
    <div id="clist"></div></div></section>`;
  },
  after() {
    const st = C_STATE;
    const pool = () => S.players.filter((p) => (!st.pos || p.pos === st.pos) && (!st.team || p.team === st.team));
    const lists = {
      best: () => pool().filter((p) => p.salary && p.tvi >= 50).sort((a, b) => b.contractPct - a.contractPct || b.tvi - a.tvi),
      worst: () => pool().filter((p) => p.salary >= 10e6).sort((a, b) => a.contractPct - b.contractPct),
      paid: () => pool().filter((p) => p.salary).sort((a, b) => b.salary - a.salary),
      max: () => pool().filter((p) => p.salary >= 0.25 * S.R.cap).sort((a, b) => b.tvi - a.tvi),
      young: () => pool().filter((p) => p.age != null && p.age <= 24 && p.salary && p.salary < 15e6).sort((a, b) => b.tvi / b.salary - a.tvi / a.salary),
      commit: () => pool().filter((p) => p.contract).sort((a, b) => b.contract.remaining - a.contract.remaining),
      fa: () => pool().filter((p) => p.contract && p.contract.lastSeason === S.season).sort((a, b) => b.tvi - a.tvi),
      ext: () => pool().filter((p) => p.contract && p.contract.yearsLeft <= 2 && p.tvi >= 58 && (p.age ?? 99) <= 30).sort((a, b) => b.tvi - a.tvi),
    };
    let current = [];
    const draw = () => {
      if (st.tab === "teams") {
        const rows = league().slice().sort((a, b) => (b.perM || 0) - (a.perM || 0)).filter((r) => !st.team || r.k === st.team);
        current = rows.map((r) => ({ label: T.teamName(r.k), sub: `${money(r.payroll)} payroll`, value: r.perM == null ? "—" : r.perM.toFixed(2), color: T.teamColor(r.k) }));
        $("#clist").innerHTML = `<div class="tbl scroll"><table class="stack"><thead><tr><th>#</th><th class="l">Team</th><th>TVI per $10M</th><th>Team TVI</th><th>Payroll</th><th>Contract eff.</th></tr></thead><tbody>${rows.map((r, i) => `<tr><td>${i + 1}</td><td class="l name"><a href="${T.teamHref(r.k)}"><i class="chip" style="background:${T.teamColor(r.k)}"></i>${esc(T.teamName(r.k))}</a></td><td class="tvi">${r.perM == null ? "—" : r.perM.toFixed(2)}</td><td>${f1(r.tvi)}</td><td>${money(r.payroll)}</td><td>${r.eff == null ? "—" : `<span class="${r.eff >= 0 ? "up" : "down"}">${sgn(r.eff)}%</span>`}</td></tr>`).join("")}</tbody></table></div>
          <p class="xs mute">Salary efficiency: Team TVI (top-8 average) for every $10M of payroll.</p>`;
        return;
      }
      const rows = lists[st.tab]().slice(0, 50);
      current = rows.map((p) => ({ label: p.name, sub: `${T.teamAbbr(p.team)} · TVI ${f1(p.tvi)}`, value: st.tab === "commit" ? money(p.contract.remaining) : st.tab === "best" || st.tab === "worst" ? sgn(p.contractPct) + "%" : money(p.salary), color: T.teamColor(p.team) }));
      $("#clist").innerHTML = `<div class="tbl scroll"><table class="stack"><thead><tr><th>#</th><th class="l">Player</th><th class="l">Team</th><th>Age</th><th>TVI</th><th>Salary</th><th>Fair value</th><th>Contract</th><th>Yrs left</th><th>Money left</th><th class="l">Next</th></tr></thead><tbody>
        ${rows.map((p, i) => { const o = p.contract && p.contract.options.find((x) => x.season === S.next); return `<tr><td>${i + 1}</td><td class="l name">${T.pLink(p)}</td><td class="l">${T.teamAbbr(p.team)}</td><td>${p.age ?? "—"}</td><td class="tvi">${f1(p.tvi)}</td><td>${money(p.salary)}</td><td>${money(E.fairSalary(p, S.players))}</td>
        <td>${p.contractPct == null ? "—" : `<span class="${p.contractPct >= 0 ? "up" : "down"}">${sgn(p.contractPct)}%</span>`}</td><td>${p.contract ? p.contract.yearsLeft : "—"}</td><td>${p.contract ? money(p.contract.remaining) : "—"}</td>
        <td class="l">${p.contract && p.contract.lastSeason === S.season ? `<span class="tag">FA ${p.contract.freeAgentYear}</span>` : o ? T.optTag(o.opt) : ""}</td></tr>`; }).join("") || `<tr><td colspan="11" class="empty">No players match.</td></tr>`}
        </tbody></table></div>
        <p class="xs mute">Fair value = the salary at the same league percentile as the player's TVI value. ${st.tab === "young" ? "Young &amp; cheap: 24 and under making less than $15M (rookie-scale status isn't tracked)." : ""}${st.tab === "max" ? `Max deals: 25%+ of the ${money(S.R.cap)} cap.` : ""}</p>`;
    };
    $$("[data-ct]").forEach((b) => (b.onclick = () => { st.tab = b.dataset.ct; $$("[data-ct]").forEach((x) => x.setAttribute("aria-pressed", x === b)); draw(); }));
    $("#cpos").oninput = (e) => { st.pos = e.target.value; draw(); };
    $("#cteam").oninput = (e) => { st.team = e.target.value; draw(); };
    $("#cshare").onclick = () => { const name = C_TABS.find((t) => t[0] === st.tab)[1]; T.shareDialog("Share this list", "list", { title: `NBA contracts: ${name}`, subtitle: `${S.season} · TVI Hoops contract explorer`, rows: current.slice(0, 10) }, `NBA contracts, ${name.toLowerCase()} 🧾\n\n${current.slice(0, 5).map((r, i) => `${i + 1}. ${r.label} (${r.value})`).join("\n")}\n\nFull list 👇`, "tvi-contracts.png", T.CFG.SITE_URL + "#contracts"); };
    draw();
  },
};

T.league = league; T.teamSummary = summary; T.gradeTag = gradeTag; T.posTagCap = posTagCap;
}
