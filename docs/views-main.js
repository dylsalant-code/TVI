/* Home, rankings, players, player profile, compare, how-it-works, lab, data. */
{
const T = window.TVI, { E, S, V, $, $$, esc, money, f1, sgn, lastName } = T;

// ------------------------------------------------------------------ shared bits
const top = () => S.players.slice().sort((a, b) => b.tvi - a.tvi);
const teamTVIs = () => T.teamList().map((k) => ({ k, tvi: E.teamTVI(T.rosterBase(k)) })).sort((a, b) => (b.tvi || 0) - (a.tvi || 0));
const fair = (p) => E.fairSalary(p, S.players);
function list(arr, v, sub) {
  return `<div class="mini">${arr.map((p) => `<a href="${T.pHref(p)}">${T.who(p, sub(p))}<span class="v">${v(p)}</span></a>`).join("") || `<p class="mute">Nothing yet.</p>`}</div>`;
}
function tradeIdeas() {
  if (!T.hasPayroll()) return [];
  const ranks = teamTVIs(), sellers = ranks.slice(-12).map((t) => t.k), buyers = ranks.slice(0, 8).map((t) => t.k);
  const targets = S.players.filter((p) => sellers.includes(p.team) && p.tvi >= 62 && p.salary > 8e6 && (p.age ?? 0) >= 23 && p.contract && p.contract.yearsLeft >= 2).sort((a, b) => b.tvi - a.tvi).slice(0, 4);
  const ideas = [], used = new Set();
  for (const t of targets) {
    for (const b of buyers) {
      if (used.has(b)) continue;
      // buyer keeps its top 3; seller wants real value back (closest to ~110% of the target's TVI, tracked players only)
      const keep = new Set(T.rosterBase(b).filter((p) => p.tvi != null).slice(0, 3).map((p) => p.key));
      const pool = T.rosterBase(b).filter((p) => p.tvi != null && !keep.has(p.key) && p.tvi < t.tvi);
      const pks = E.findPackages(t, b, pool, { R: S.R, payroll: S.payroll }, 300).filter((x) => x.ev.status === "valid");
      // star value is not additive: weight each player by how far above replacement (40) he is
      const val = (arr) => arr.reduce((a, p) => a + Math.pow(Math.max(0, (p.tvi || 0) - 40), 1.6), 0), want = val([t]);
      const pk = pks.filter((x) => val(x.combo) >= 0.75 * want).sort((x, y) => Math.abs(val(x.combo) - want) - Math.abs(val(y.combo) - want))[0];
      if (pk) { ideas.push({ target: t, buyer: b, combo: pk.combo }); used.add(b); break; }
    }
    if (ideas.length >= 2) break;
  }
  return ideas;
}

// ------------------------------------------------------------------ home
V.home = {
  render() {
    const t = top(), max = t[0].tvi;
    const board = t.slice(0, 10).map((p, i) => `<a class="brow" href="${T.pHref(p)}"><span class="rk">${i + 1}</span>
      <span class="bar"><i style="width:${(p.tvi / max) * 100}%;--c:${T.teamColor(p.team)};animation-delay:${i * 40}ms"></i><span>${esc(p.name)}<em>${T.teamAbbr(p.team)}</em></span></span><b>${f1(p.tvi)}</b></a>`).join("");
    const risers = S.players.filter((p) => p.d7 != null && p.tvi >= 45).sort((a, b) => b.d7 - a.d7).slice(0, 5);
    const fallers = S.players.filter((p) => p.d7 != null && p.tvi >= 45).sort((a, b) => a.d7 - b.d7).slice(0, 5);
    const bargains = S.players.filter((p) => p.salary && p.tvi >= 60).sort((a, b) => b.tvi / b.salary - a.tvi / a.salary).slice(0, 5);
    const pricey = S.players.filter((p) => p.salary >= 30e6).sort((a, b) => a.contractPct - b.contractPct).slice(0, 5);
    const rnd = T.seeded(T.today()), pool = t.slice(0, 40), spot = pool[Math.floor(rnd() * pool.length)];
    const pos = T.hasPayroll() ? T.teamList().map((k) => E.capPosition(T.payrollOf(k), S.R).level) : [];
    const cnt = (l) => pos.filter((v) => v >= l).length;
    const mover = S.players.filter((p) => p.d1 != null).sort((a, b) => Math.abs(b.d1) - Math.abs(a.d1))[0];
    const payrolls = T.hasPayroll() ? T.teamList().map((k) => ({ k, v: T.payrollOf(k) })).sort((a, b) => b.v - a.v) : [];
    return `<section class="band"><div class="wrap g12" style="align-items:start">
      <div class="s5"><h1>Basketball.<br>Beyond the box score.</h1>
        <p class="lede">Every NBA player ranked by one number. TVI scores production, efficiency, availability, playoff impact and off-court value, then adjusts for what a team pays him.</p>
        <p class="sm mute"><span class="tag up">Live</span> ${S.players.length} players · ${esc(S.season)} · updated ${T.dataDate()}</p>
        <div class="btns"><a class="btn pri" href="#rankings">See all rankings</a><a class="btn" href="#trade">Build a trade</a><a class="btn ghost" href="#frontoffice">Run a front office</a></div>
        <div class="kpis" style="margin-top:22px">
          <div class="kpi"><span>Over the tax</span><b>${T.hasPayroll() ? cnt(2) : "—"}</b><i>teams in ${esc(S.season)}</i></div>
          <div class="kpi"><span>Over an apron</span><b>${T.hasPayroll() ? cnt(3) : "—"}</b><i>${T.hasPayroll() ? cnt(4) + " past the 2nd" : ""}</i></div>
          <div class="kpi"><span>Mover of the day</span><b class="${mover && mover.d1 > 0 ? "up" : "down"}">${mover ? sgn(mover.d1) : "—"}</b><i>${mover ? esc(mover.name) : ""}</i></div>
        </div></div>
      <div class="card s7"><div class="kick"><h3>The Big Board</h3><a class="more" href="#rankings">All ${S.players.length} →</a></div><div class="board">${board}</div></div>
    </div></section>

    <section class="band tight"><div class="wrap g12">
      <div class="card s7 fill"><div class="kick"><h3>Who's worth the money</h3><span class="xs mute">Each dot is a player · dashed line is the league norm</span></div>
        <div class="fig grow" id="vmap" style="min-height:380px"><svg></svg><div class="tip"></div></div>
        <div class="legend"><span><i class="chip" style="background:var(--up)"></i>Outplaying his contract</span><span><i class="chip" style="background:var(--down)"></i>Paid more than his value</span></div></div>
      <div class="card s5"><div class="kick"><h3>Player spotlight</h3><span class="xs mute">Changes daily</span></div>
        <a href="${T.pHref(spot)}" style="text-decoration:none;display:block">
        <div class="who" style="gap:16px">${T.avatar(spot, "lg")}<span><b style="font-size:26px;font-stretch:78%;font-weight:850">${esc(spot.name)}</b><i>${esc(T.teamName(spot.team))} · ${esc(spot.pos)} · ${spot.age ?? "—"}</i></span></div></a>
        <div class="kpis" style="margin-top:16px"><div class="kpi"><span>TVI</span><b>${f1(spot.tvi)}</b><i>#${spot.rank} overall</i></div><div class="kpi"><span>Salary</span><b>${money(spot.salary)}</b><i>fair value ${money(fair(spot))}</i></div><div class="kpi"><span>30 days</span><b>${T.moveHTML(spot.d30)}</b><i>${spot.range ? `range ${f1(spot.range.lo)}–${f1(spot.range.hi)}` : ""}</i></div></div>
        ${E.PILLARS.map(([k, l, w]) => `<div class="pill"><div><div class="t"><span>${l}</span></div><div class="track"><i style="width:${spot[k] || 0}%"></i></div></div><b>${f1(spot[k])}</b></div>`).join("")}
        <a class="btn sm" href="${T.pHref(spot)}">Full profile</a></div>
    </div></section>

    <section class="band tight"><div class="wrap g4">
      <div class="card"><h3>Risers · 7 days</h3>${list(risers, (p) => `<span class="up">${sgn(p.d7)}</span>`, (p) => `${T.teamAbbr(p.team)} · TVI ${f1(p.tvi)}`)}</div>
      <div class="card"><h3>Fallers · 7 days</h3>${list(fallers, (p) => `<span class="down">${sgn(p.d7)}</span>`, (p) => `${T.teamAbbr(p.team)} · TVI ${f1(p.tvi)}`)}</div>
      <div class="card"><h3>Best bang for the buck</h3>${list(bargains, (p) => money(p.salary), (p) => `TVI ${f1(p.tvi)} · ${(p.tvi / (p.salary / 1e6)).toFixed(1)}/$1M`)}</div>
      <div class="card"><h3>Max money, less value</h3>${list(pricey, (p) => money(p.salary), (p) => `TVI ${f1(p.tvi)} · ${sgn(p.contractPct)}%`)}</div>
    </div></section>

    <section class="band tight"><div class="wrap g12">
      <div class="card s7"><div class="kick"><h3>Trade ideas</h3><a class="more" href="#trade">Open the machine →</a></div><div id="ideas"><p class="mute">Working out what it would take…</p></div></div>
      <div class="card s5"><div class="kick"><h3>League payrolls · ${esc(S.season)}</h3><a class="more" href="#caps">Cap sheets →</a></div>
        ${payrolls.length ? `${T.hbars(payrolls.slice(0, 10).map((r) => ({ label: `<a href="${T.teamHref(r.k)}" class="n"><i class="chip" style="background:${T.teamColor(r.k)}"></i>${T.teamAbbr(r.k)}</a>`, value: r.v, display: money(r.v), color: T.capColor(E.capPosition(r.v, S.R).level) })), { max: Math.max(payrolls[0].v, S.R.apron2) * 1.04, mark: S.R.tax })}
        <p class="xs mute" style="margin-top:10px">Top 10 payrolls. The white tick is the ${money(S.R.tax)} tax line.</p>` : `<p class="mute">Payrolls load with contracts.csv.</p>`}</div>
    </div></section>

    <section class="band tight"><div class="wrap g12">
      <div class="card s7"><div class="kick"><h3>Trending in the community</h3><a class="more" href="#community">Join the debate →</a></div><div id="trend"><p class="mute">Loading…</p></div></div>
      <div class="card s5 fill"><h3>What makes TVI different</h3>
        <ul class="clean"><li><b>Value, not just talent.</b> A star on a supermax and a star on a rookie deal aren't the same asset. TVI prices that in.</li>
        <li><b>Five pillars.</b> Production, efficiency, availability, playoffs and market value, weighted 20/30/10/15/10.</li>
        <li><b>Updated every morning</b> from Basketball-Reference, with a daily history you can chart.</li></ul>
        <div class="grow"></div><div class="btns"><a class="btn sm" href="#method">How TVI works</a><a class="btn sm" href="https://x.com/${esc(T.CFG.X_HANDLE || "TVI_HOOPS")}" target="_blank" rel="noopener">Follow on X</a></div></div>
    </div></section>

    <section class="band tight"><div class="wrap g4">
      ${[["trade", "Trade Machine", "Multi-team trades checked against the 2026-27 apron rules, with TVI grades."], ["frontoffice", "Front Office", "Take over a team for the 2027 offseason: options, re-signings, free agents, trades."], ["freeagency", "Free Agency", "Every 2027 free agent, a fair-value estimate and who can afford him."], ["challenge", "Cap Challenge", "Build the best starting five under today's budget. New puzzle every day."]]
        .map(([k, l, d]) => `<a class="card link" href="#${k}"><h3>${l}</h3><p class="mute sm" style="margin:0">${d}</p></a>`).join("")}
    </div></section>`;
  },
  after() {
    const t = top(), bargains = S.players.filter((p) => p.salary && p.tvi >= 60).sort((a, b) => b.tvi / b.salary - a.tvi / a.salary);
    T.valueMap($("#vmap"), S.players.filter((p) => p.salary), { label: t.slice(0, 5).concat(bargains.slice(0, 3)), fairLine: true });
    setTimeout(() => {
      const box = $("#ideas"); if (!box) return;
      const ideas = tradeIdeas();
      box.innerHTML = ideas.length ? ideas.map((i) => `<div style="padding:12px 0;border-bottom:1px solid var(--line)">
        <p style="margin:0 0 6px"><b>${esc(T.teamName(i.buyer))}</b> go get <a href="${T.pHref(i.target)}"><b>${esc(i.target.name)}</b></a> <span class="mute">(TVI ${f1(i.target.tvi)}, ${money(i.target.salary)})</span></p>
        <p class="sm mute" style="margin:0">${esc(T.teamAbbr(i.target.team))} get ${i.combo.map((p) => `${esc(p.name)} (${p.tvi == null ? "—" : f1(p.tvi)})`).join(", ")} · salaries match under ${esc(S.season)} rules</p>
        <button class="btn sm" style="margin-top:8px" data-idea='${esc(JSON.stringify({ a: i.buyer, b: i.target.team, out: i.combo.map((p) => p.key), tgt: i.target.key }))}'>Load in Trade Machine</button></div>`).join("") + `<p class="xs mute" style="margin-top:10px">Built by matching salaries under the real rules and giving the seller fair TVI value back. Ideas, not rumors.</p>`
        : `<p class="mute">No clean ideas today. Build your own.</p>`;
      box.onclick = (e) => { const b = e.target.closest("[data-idea]"); if (!b) return; const d = JSON.parse(b.dataset.idea); S.trade = { teams: [d.a, d.b], moves: Object.fromEntries(d.out.map((k) => [k, d.b]).concat([[d.tgt, d.a]])), picks: [] }; T.store.set("trade", S.trade); location.hash = "trade"; };
    }, 30);
    S.comm.feed({}).then((rows) => {
      const box = $("#trend"); if (!box) return;
      const ranked = rows.map((r) => ({ ...r, hot: (r.score || 0) + 0.5 * (r.comment_count || 0) + 0.2 * (r.poll_count || 0) })).sort((a, b) => b.hot - a.hot).slice(0, 4);
      box.innerHTML = ranked.length ? `<div class="mini">${ranked.map((r) => `<a href="#thread-${esc(r.id)}"><span><b>${esc(r.title)}</b><span class="xs mute" style="display:block">${esc(r.kind)} · @${esc(r.handle)} · ${r.comment_count || 0} replies</span></span><span class="v">${r.score || 0}</span></a>`).join("")}</div>`
        : `<p class="mute">No posts yet. Start today's debate.</p><a class="btn sm" href="#community">Go to Community</a>`;
    }).catch(() => { const box = $("#trend"); if (box) box.innerHTML = `<p class="mute">Community is offline right now.</p>`; });
  },
};

// ------------------------------------------------------------------ rankings
const RANK_TABS = [["all", "All players"], ["bargains", "Bargains"], ["overpaid", "Overpaid"], ["risers", "Risers"], ["fallers", "Fallers"], ["young", "Young & cheap"], ["vets", "Veteran value"]];
const R_STATE = { tab: "all", sort: ["tvi", -1], all: false, q: "", team: "", pos: "", age: "", sal: "", yrs: "" };
V.rankings = {
  title: () => "TVI Rankings",
  render() {
    const st = R_STATE;
    const opt = (id, label, opts) => `<select id="${id}" aria-label="${label}">${opts.map(([v, l]) => `<option value="${v}"${st[id.slice(1)] === v ? " selected" : ""}>${l}</option>`).join("")}</select>`;
    return `<section class="band"><div class="wrap">
    <div class="head"><div><p class="crumbs"><a href="#home">Home</a> / Rankings</p><h1>TVI Rankings</h1><p class="mute" style="margin-bottom:0">${S.players.length} qualified players · ${esc(S.season)} · updated ${T.dataDate()}</p></div>
      <button class="btn" id="rshare">Share the top 10</button></div>
    <div class="seg" role="group" aria-label="Views">${RANK_TABS.map(([k, l]) => `<button data-tab="${k}" aria-pressed="${st.tab === k}">${l}</button>`).join("")}</div>
    <div class="tools"><input id="rq" type="search" placeholder="Search a player" aria-label="Search players" value="${esc(st.q)}">
      ${opt("rteam", "Team", [["", "All teams"]].concat(T.teamList().map((k) => [k, T.teamName(k)])))}
      ${opt("rpos", "Position", [["", "All positions"], ["PG", "PG"], ["SG", "SG"], ["SF", "SF"], ["PF", "PF"], ["C", "C"]])}
      ${opt("rage", "Age", [["", "Any age"], ["0-23", "23 and under"], ["24-27", "24–27"], ["28-31", "28–31"], ["32-99", "32 and up"]])}
      ${opt("rsal", "Salary", [["", "Any salary"], ["0-5", "Under $5M"], ["5-15", "$5M–15M"], ["15-30", "$15M–30M"], ["30-999", "$30M+"]])}
      ${opt("ryrs", "Contract", [["", "Any contract"], ["1", "Expiring"], ["2", "2 years left"], ["3", "3+ years left"]])}</div>
    <div class="tbl scroll"><table class="stack"><thead><tr>
      <th data-k="rank">#</th><th class="l" data-k="name">Player</th><th class="l" data-k="team">Team</th><th data-k="age">Age</th>
      <th data-k="tvi">TVI</th><th data-k="pctile">Pctl</th><th data-k="d7">7-day</th><th data-k="salary">Salary</th><th data-k="yrs">Yrs</th><th data-k="contractPct">Contract</th><th class="l">Tier</th></tr></thead>
      <tbody id="rbody"></tbody></table></div>
    <div class="btns" id="rmore"></div>
    <div class="card" style="margin-top:22px"><div class="kick"><h3>Salary vs. value</h3><span class="xs mute">Matches your filters · tap a dot</span></div>
      <div class="fig" id="rmap"><svg></svg><div class="tip"></div></div></div>
    </div></section>`;
  },
  after() {
    const st = R_STATE;
    const rowsNow = () => {
      const q = st.q.toLowerCase();
      const inR = (v, r) => { if (!r) return true; if (v == null) return false; const [a, b] = r.split("-").map(Number); return v >= a && v <= b; };
      let rows = S.players.filter((p) => (!q || p.name.toLowerCase().includes(q)) && (!st.team || p.team === st.team) && (!st.pos || p.pos === st.pos)
        && inR(p.age, st.age) && inR(p.salary == null ? null : p.salary / 1e6, st.sal)
        && (!st.yrs || (p.contract && (st.yrs === "3" ? p.contract.yearsLeft >= 3 : p.contract.yearsLeft === +st.yrs))));
      const t = st.tab;
      if (t === "bargains") rows = rows.filter((p) => p.salary).sort((a, b) => b.contractPct - a.contractPct || b.tvi - a.tvi);
      else if (t === "overpaid") rows = rows.filter((p) => p.salary >= 15e6).sort((a, b) => a.contractPct - b.contractPct);
      else if (t === "risers") rows = rows.filter((p) => p.d7 != null).sort((a, b) => b.d7 - a.d7);
      else if (t === "fallers") rows = rows.filter((p) => p.d7 != null).sort((a, b) => a.d7 - b.d7);
      else if (t === "young") rows = rows.filter((p) => p.age != null && p.age <= 24 && p.salary && p.salary < 15e6).sort((a, b) => b.tvi - a.tvi);
      else if (t === "vets") rows = rows.filter((p) => p.age != null && p.age >= 30 && p.salary).sort((a, b) => b.contractPct - a.contractPct);
      if (t === "all" || st.sort.touched) {
        const [k, dir] = st.sort, get = (p) => (k === "yrs" ? (p.contract ? p.contract.yearsLeft : null) : p[k]);
        rows = rows.slice().sort((a, b) => { const x = get(a), y = get(b); if (x == null) return 1; if (y == null) return -1; return (x > y ? 1 : x < y ? -1 : 0) * dir; });
      }
      return rows;
    };
    const draw = () => {
      const rows = rowsNow(), shown = st.all ? rows : rows.slice(0, 60);
      $("#rbody").innerHTML = shown.length ? shown.map((p) => `<tr><td>${p.rank}</td><td class="l name"><a href="${T.pHref(p)}" class="who" style="text-decoration:none">${T.avatar(p, "sm")}<span><b>${esc(p.name)}</b></span></a></td>
        <td class="l"><a href="${T.teamHref(p.team)}" style="text-decoration:none"><i class="chip" style="background:${T.teamColor(p.team)}"></i>${T.teamAbbr(p.team)}</a> <span class="mute xs">${esc(p.pos)}</span></td>
        <td>${p.age ?? "—"}</td><td class="tvi">${f1(p.tvi)}<span class="minibar"><i style="width:${p.tvi}%"></i></span></td><td>${p.pctile}</td><td>${T.moveHTML(p.d7)}</td><td>${money(p.salary)}</td>
        <td>${p.contract ? p.contract.yearsLeft : "—"}</td><td>${p.contractPct == null || p.salary == null ? "—" : `<span class="${p.contractPct >= 0 ? "up" : "down"}">${sgn(p.contractPct)}%</span>`}</td><td class="l">${T.tierTag(p)}</td></tr>`).join("")
        : `<tr><td colspan="11" class="empty">No players match. Clear a filter.</td></tr>`;
      $("#rmore").innerHTML = rows.length > 60 ? `<button class="btn" id="rall">${st.all ? "Show top 60" : `Show all ${rows.length}`}</button>` : "";
      const ra = $("#rall"); if (ra) ra.onclick = () => { st.all = !st.all; draw(); };
      $$("th[data-k]").forEach((th) => { th.classList.toggle("sorted", th.dataset.k === st.sort[0] && (st.tab === "all" || st.sort.touched)); th.classList.toggle("asc", st.sort[1] === 1); });
      const fig = $("#rmap"); fig.querySelector("svg").innerHTML = "";
      const pts = rows.filter((p) => p.salary); T.valueMap(fig, pts, { label: pts.slice(0, 7) });
    };
    const bind = (id, key) => { $("#" + id).oninput = (e) => { st[key] = e.target.value; st.all = false; draw(); }; };
    bind("rq", "q"); bind("rteam", "team"); bind("rpos", "pos"); bind("rage", "age"); bind("rsal", "sal"); bind("ryrs", "yrs");
    $$("[data-tab]").forEach((b) => (b.onclick = () => { st.tab = b.dataset.tab; st.sort = ["tvi", -1]; $$("[data-tab]").forEach((x) => x.setAttribute("aria-pressed", x === b)); draw(); }));
    $$("th[data-k]").forEach((th) => (th.onclick = () => { const k = th.dataset.k, asc = ["rank", "name", "team", "age"].includes(k) ? 1 : -1; st.sort = st.sort[0] === k ? [k, -st.sort[1]] : [k, asc]; st.sort.touched = true; draw(); }));
    $("#rshare").onclick = () => {
      const rows = rowsNow().slice(0, 10), label = RANK_TABS.find((t) => t[0] === st.tab)[1];
      const title = st.tab === "all" ? "TVI Top 10" : `TVI: ${label}`;
      T.shareDialog("Share this list", "list", { title, subtitle: `${S.season} · ${T.dataDate()}${st.team ? " · " + T.teamName(st.team) : ""}${st.pos ? " · " + st.pos : ""}`,
        rows: rows.map((p) => ({ label: p.name, sub: `${T.teamAbbr(p.team)} · ${money(p.salary)}`, value: f1(p.tvi), color: T.teamColor(p.team) })) },
        `${title} 🏀\n\n${rows.slice(0, 5).map((p, i) => `${i + 1}. ${p.name} ${f1(p.tvi)}`).join("\n")}\n\nFull list 👇`, "tvi-top10.png", T.CFG.SITE_URL + "#rankings");
    };
    draw();
  },
};

// ------------------------------------------------------------------ players directory
const P_STATE = { q: "", team: "", n: 60, only: "" };
V.players = {
  title: () => "Players",
  render() {
    const st = P_STATE;
    return `<section class="band"><div class="wrap">
    <p class="crumbs"><a href="#home">Home</a> / Players</p><h1>Players</h1><p class="mute">Everyone under contract${T.hasPayroll() ? ` (${T.everyone().length})` : ""}, plus every TVI-qualified player.</p>
    <div class="tools"><input id="pq" type="search" placeholder="Search a name" aria-label="Search" value="${esc(st.q)}">
      <select id="pteam" aria-label="Team"><option value="">All teams</option>${T.teamList().map((k) => `<option value="${k}"${st.team === k ? " selected" : ""}>${esc(T.teamName(k))}</option>`).join("")}</select>
      <select id="ponly" aria-label="Show"><option value="">Everyone</option><option value="q"${st.only === "q" ? " selected" : ""}>TVI-qualified</option><option value="u"${st.only === "u" ? " selected" : ""}>Not qualified yet</option></select></div>
    <div class="g4" id="pgrid"></div><div class="btns" id="pmore"></div></div></section>`;
  },
  after() {
    const st = P_STATE;
    const draw = () => {
      const q = st.q.toLowerCase();
      const rows = T.everyone().filter((p) => (!q || p.name.toLowerCase().includes(q)) && (!st.team || p.team === st.team) && (!st.only || (st.only === "q" ? p.tvi != null : p.tvi == null)))
        .sort((a, b) => (b.tvi ?? -1) - (a.tvi ?? -1) || (b.salary || 0) - (a.salary || 0));
      $("#pgrid").innerHTML = rows.slice(0, st.n).map((p) => `<a class="card link" href="${T.pHref(p)}" style="padding:14px">${T.who(p, `${esc(T.teamName(p.team))}`)}
        <div style="display:flex;justify-content:space-between;align-items:end;margin-top:12px"><span><span class="xs mute" style="display:block">TVI</span><b style="font-size:26px;font-stretch:75%;font-weight:850">${p.tvi == null ? "—" : f1(p.tvi)}</b></span>
        <span class="right"><span class="xs mute" style="display:block">${esc(S.season)}</span><b>${money(p.salary)}</b></span></div></a>`).join("") || `<p class="empty">No one matches.</p>`;
      $("#pmore").innerHTML = rows.length > st.n ? `<button class="btn" id="pm">Show more (${rows.length - st.n} left)</button>` : "";
      const pm = $("#pm"); if (pm) pm.onclick = () => { st.n += 60; draw(); };
    };
    $("#pq").oninput = (e) => { st.q = e.target.value; st.n = 60; draw(); };
    $("#pteam").oninput = (e) => { st.team = e.target.value; st.n = 60; draw(); };
    $("#ponly").oninput = (e) => { st.only = e.target.value; st.n = 60; draw(); };
    draw();
  },
};

// ------------------------------------------------------------------ player profile
function comparables(p) {
  return S.players.filter((q) => q !== p).map((q) => ({ q, d: Math.sqrt(E.PILLARS.reduce((a, [k]) => a + ((p[k] || 0) - (q[k] || 0)) ** 2, 0)) }))
    .sort((a, b) => a.d - b.d).slice(0, 5).map((x) => x.q);
}
function findPerson(slug) { return S.bySlug[slug] || T.everyone().find((p) => p.slug === slug) || null; }
function contractTable(c) {
  if (!c) return `<p class="mute">No contract on file.</p>`;
  const yrs = c.years.filter((y) => y.amount != null && y.season >= S.season);
  return `<table><thead><tr><th class="l">Season</th><th>Salary</th><th class="l"></th></tr></thead><tbody>${yrs.map((y) => `<tr><td class="l">${esc(y.season)}</td><td>${money(y.amount)}</td><td class="l">${y.season > S.season ? T.optTag(y.opt) : ""}</td></tr>`).join("")}
    <tr class="total"><td class="l">Total left</td><td>${money(c.remaining)}</td><td class="l"></td></tr></tbody></table>
    <p class="xs mute">${c.guaranteed ? `Guaranteed: ${money(c.guaranteed)}. ` : ""}Free agent in ${c.freeAgentYear || "—"}. Options as listed on Basketball-Reference.</p>`;
}
V.player = {
  title: (slug) => (findPerson(slug) || {}).name || "Player",
  render(slug) {
    const p = findPerson(slug);
    if (!p) return `<section class="band"><div class="wrap"><h1>Player not found</h1><p>That player isn't in today's data. <a href="#players">Browse players</a></p></div></section>`;
    if (p.tvi == null) return `<section class="band"><div class="wrap" style="--team:${T.teamColor(p.team)}">
      <div class="phead">${T.avatar(p, "lg")}<div><p class="crumbs" style="margin:0"><a href="${T.teamHref(p.team)}">${esc(T.teamName(p.team))}</a></p><h1>${esc(p.name)}</h1>
      <div class="facts"><div><b>${money(p.salary)}</b><span>${esc(S.season)} salary</span></div>${p.contract ? `<div><b>${p.contract.yearsLeft}</b><span>years left</span></div><div><b>${money(p.contract.remaining)}</b><span>total left</span></div>` : ""}</div></div><div></div></div>
      <div class="g2" style="margin-top:18px"><div class="card"><h3>Contract</h3>${contractTable(p.contract)}</div>
      <div class="card"><h3>Not TVI-qualified yet</h3><p class="mute">TVI only rates players with enough minutes this season (about 5 minutes per team game). He'll show up once he gets there.</p><a class="btn sm" href="${T.teamHref(p.team)}">Team page</a></div></div></div></section>`;
    const h = S.hist[p.key] || [], comps = comparables(p), f = fair(p);
    const teamRank = S.players.filter((q) => q.team === p.team).sort((a, b) => b.tvi - a.tvi).indexOf(p) + 1;
    const posRank = S.players.filter((q) => q.pos === p.pos).sort((a, b) => b.tvi - a.tvi).indexOf(p) + 1;
    const st = p.stats || {}, hasStats = Object.keys(st).length > 0;
    const pct = (v) => (v == null ? "—" : (v * 100).toFixed(1) + "%");
    const stats = [["PTS", "PTS", f1], ["TRB", "REB", f1], ["AST", "AST", f1], ["STL", "STL", f1], ["BLK", "BLK", f1], ["MP", "MIN", f1], ["TS%", "TS%", pct], ["BPM", "BPM", (v) => sgn(v)], ["VORP", "VORP", f1], ["WS/48", "WS/48", (v) => (v == null ? "—" : v.toFixed(3))]];
    const expiring = p.contract && p.contract.lastSeason === S.season;
    return `<section class="band"><div class="wrap" style="--team:${T.teamColor(p.team)}">
    <div class="phead">${T.avatar(p, "lg")}
      <div><p class="crumbs" style="margin:0"><a href="${T.teamHref(p.team)}">${esc(T.teamName(p.team))}</a> · ${esc(p.pos)} · Age ${p.age ?? "—"}${p.teamGuess ? " · split season" : ""}</p>
        <h1>${esc(p.name)}</h1>
        <div class="facts"><div><b>#${p.rank}</b><span>of ${S.players.length}</span></div><div><b>${p.pctile}th</b><span>percentile</span></div>
          <div><b>#${posRank}</b><span>among ${esc(p.pos)}s</span></div><div><b>#${teamRank}</b><span>on his team</span></div>
          <div><b>${money(p.salary)}</b><span>${esc(S.season)} salary</span></div><div><b>${money(f)}</b><span>TVI fair value</span></div><div><b>${T.moveHTML(p.d7)}</b><span>7-day move</span></div></div></div>
      <div class="bigwrap"><div class="big">${f1(p.tvi)}</div><p style="text-align:right;margin:8px 0 0;display:flex;gap:6px;justify-content:flex-end;flex-wrap:wrap">${T.tierTag(p)} ${T.contractTag(p)}</p></div></div>

    ${hasStats ? `<div class="card" style="margin-top:18px"><div class="kick"><h3>${esc(S.season)} per game</h3><span class="xs mute">${p.g ?? "—"} games · Basketball-Reference</span></div>
      <div class="statgrid">${stats.map(([k, l, fm]) => `<div><span>${l}</span><b>${fm(st[k])}</b></div>`).join("")}</div></div>` : ""}

    <div class="g2" style="margin-top:18px">
      <div class="card"><h3>The five pillars</h3>
        ${E.PILLARS.map(([k, l, w, d]) => `<div class="pill"><div><div class="t"><span>${l}</span><span class="mute xs">${w}% weight</span></div><div class="track"><i style="width:${p[k] || 0}%"></i><u style="left:50%" title="League median"></u></div></div><b>${f1(p[k])}</b></div>`).join("")}
        <p class="xs mute" style="margin-top:12px">Each pillar is a percentile vs. qualified players (tick = league median). Weighted score ${f1(p.base)} × contract multiplier ${p.mult == null ? "—" : p.mult.toFixed(3)} = <b>${f1(p.tvi)}</b>. Off-Court Market Value is an estimate, not verified revenue.</p></div>
      <div class="card"><div class="kick"><h3>TVI this season</h3><span class="xs mute">30-day ${T.moveHTML(p.d30)}${p.range ? ` · high ${f1(p.range.hi)} · low ${f1(p.range.lo)}` : ""}</span></div>
        ${h.length > 1 ? `<div class="fig h220" id="pline"><svg></svg></div>` : `<p class="mute">Not enough daily snapshots yet.</p>`}
        <h3 style="margin-top:18px">Salary vs. production</h3><div class="fig h220" id="pmap"><svg></svg><div class="tip"></div></div></div>
    </div>

    <div class="g12" style="margin-top:18px">
      <div class="card s5"><h3>Contract</h3>${T.hasPayroll() ? contractTable(p.contract) : `<p>${esc(S.season)} salary: <b>${money(p.salary)}</b></p>`}
        <div class="btns"><button class="btn sm" id="addcmp">Add to compare</button><button class="btn sm" id="totrade">Put in a trade</button>${expiring ? `<a class="btn sm" href="#freeagency">Free agency outlook</a>` : ""}</div></div>
      <div class="card s7"><h3>Plays most like</h3><p class="xs mute" style="margin-top:-6px">Closest pillar profiles in the league</p>
        <div class="mini">${comps.map((q) => `<a href="${T.pHref(q)}">${T.who(q, `${T.teamAbbr(q.team)} · ${money(q.salary)} · contract ${sgn(q.contractPct)}%`)}<span class="v">${f1(q.tvi)}</span></a>`).join("")}</div></div>
    </div>
    <div class="card" style="margin-top:18px"><div class="kick"><h3>Share card</h3><span class="xs mute">Ready to post</span></div><div id="pshare"><p class="mute">Drawing…</p></div></div>
    </div></section>`;
  },
  after(slug) {
    const p = findPerson(slug); if (!p || p.tvi == null) return;
    const h = S.hist[p.key] || [];
    if (h.length > 1) T.lineChart($("#pline"), [{ data: h, color: "var(--lead2)" }]);
    T.valueMap($("#pmap"), S.players.filter((q) => q.salary), { highlight: [p] });
    $("#addcmp").onclick = () => { if (!S.compare.includes(p.slug)) S.compare = S.compare.concat(p.slug).slice(-4); T.store.set("compare", S.compare); location.hash = "compare"; };
    $("#totrade").onclick = () => { const other = T.teamList().find((t) => t !== p.team && t === "NYK") || "BOS"; S.trade = { teams: [p.team, other === p.team ? "BOS" : other], moves: { [p.key]: other === p.team ? "BOS" : other }, picks: [] }; T.store.set("trade", S.trade); location.hash = "trade"; };
    T.card("player", { p, color: T.teamColor(p.team) }).then((img) => {
      const box = $("#pshare"); if (!box) return;
      const tweet = `${p.name}: ${f1(p.tvi)} TVI\n#${p.rank} in the NBA · ${p.tier}\n${p.contractPct >= 3 ? "Outplaying his contract." : p.contractPct <= -3 ? "Getting paid more than he gives back." : "Paid about what he's worth."}\n\nAgree? 👇`;
      box.innerHTML = `<div class="g2" style="align-items:center"><div>${T.shareBlock(img, tweet, `tvi-${p.slug}.png`, T.CFG.SITE_URL + "#player-" + p.slug)}</div><div><p class="mute">The card is 1200×675, the size X shows in full. Post it with the text, or copy the link to his page.</p></div></div>`;
    });
  },
};

// ------------------------------------------------------------------ compare
V.compare = {
  title: () => "Compare",
  render() {
    const ps = S.compare.map((s) => S.bySlug[s]).filter(Boolean);
    const per$ = (p) => (p.salary ? p.tvi / (p.salary / 1e6) : null);
    const rows = [
      ["TVI", (p) => p.tvi, f1, 1], ["Rank", (p) => p.rank, (v) => "#" + v, -1], ["Percentile", (p) => p.pctile, (v) => v + "th", 1],
      ["Salary", (p) => p.salary, money, -1], ["TVI fair value", (p) => fair(p), money, 1], ["TVI per $1M", per$, (v) => v.toFixed(1), 1],
      ["Contract mult.", (p) => p.contractPct, (v) => sgn(v) + "%", 1], ["Years left", (p) => (p.contract ? p.contract.yearsLeft : null), (v) => v, 0],
      ["Money left", (p) => (p.contract ? p.contract.remaining : null), money, -1], ["Age", (p) => p.age, (v) => v, -1], ["7-day move", (p) => p.d7, (v) => sgn(v), 1],
      ["Points", (p) => p.stats.PTS, f1, 1], ["Rebounds", (p) => p.stats.TRB, f1, 1], ["Assists", (p) => p.stats.AST, f1, 1],
      ["TS%", (p) => p.stats["TS%"], (v) => (v * 100).toFixed(1) + "%", 1], ["BPM", (p) => p.stats.BPM, (v) => sgn(v), 1],
    ].concat(E.PILLARS.map(([k, l]) => [l, (p) => p[k], f1, 1]));
    const best = (fn, dir) => { if (!dir) return null; const v = ps.map(fn).filter((x) => x != null); return v.length ? (dir > 0 ? Math.max(...v) : Math.min(...v)) : null; };
    return `<section class="band"><div class="wrap">
    <div class="head"><div><p class="crumbs"><a href="#home">Home</a> / Compare</p><h1>Compare players</h1><p class="mute" style="margin-bottom:0">Up to four. Who gives a team more for the money?</p></div>
      ${ps.length > 1 ? `<button class="btn pri" id="cshare">Share comparison</button>` : ""}</div>
    <div class="tools"><input id="cq" class="grow" list="cplayers" placeholder="Type a player's name" aria-label="Add a player"><datalist id="cplayers">${S.players.map((p) => `<option value="${esc(p.name)}">`).join("")}</datalist>
      <button class="btn pri" id="cadd">Add</button>${ps.length ? `<button class="btn" id="cclear">Clear</button>` : ""}</div>
    ${ps.length ? `<div class="g4" style="margin-bottom:18px">${ps.map((p, i) => `<div class="card" style="border-top:3px solid ${T.CMP_COLORS[i]};padding:14px">${T.who(p)}<div style="display:flex;justify-content:space-between;align-items:end;margin-top:10px"><b style="font-size:30px;font-stretch:72%;font-weight:900">${f1(p.tvi)}</b><button class="btn sm ghost" data-rm="${esc(p.slug)}">Remove</button></div></div>`).join("")}</div>
    <div class="g12"><div class="card s5"><h3>Pillar shape</h3><div class="fig radar" id="cradar"><svg></svg></div></div>
    <div class="card s7"><h3>TVI this season</h3><div class="fig h220" id="cline"><svg></svg></div><div class="legend">${ps.map((p, i) => `<span><i class="chip" style="background:${T.CMP_COLORS[i]}"></i>${esc(p.name)}</span>`).join("")}</div></div></div>
    <div class="tbl scroll" style="margin-top:18px"><table><thead><tr><th class="l"></th>${ps.map((p, i) => `<th><i class="chip" style="background:${T.CMP_COLORS[i]}"></i>${esc(lastName(p.name))}</th>`).join("")}</tr></thead><tbody>
    ${rows.map(([l, fn, fmt, dir]) => { const b = ps.length > 1 ? best(fn, dir) : null; return `<tr><td class="l">${l}</td>${ps.map((p) => { const v = fn(p); return `<td${v != null && v === b ? ' style="font-weight:800;color:var(--up)"' : ""}>${v == null ? "—" : fmt(v)}</td>`; }).join("")}</tr>`; }).join("")}
    </tbody></table></div>
    ${ps.length > 1 ? `<div class="card" style="margin-top:18px"><h3>The verdict</h3><div id="cverdict"></div></div>` : ""}`
    : `<div class="card"><p class="mute" style="margin-top:0">Add players above, or tap "Add to compare" on any player page. Quick starts:</p><div class="btns">${[[0, 1], [2, 3], [4, 5]].map(([a, b]) => { const t = top(); return `<button class="btn sm" data-quick="${esc(t[a].slug)},${esc(t[b].slug)}">${esc(lastName(t[a].name))} vs ${esc(lastName(t[b].name))}</button>`; }).join("")}</div></div>`}
    </div></section>`;
  },
  after() {
    const ps = S.compare.map((s) => S.bySlug[s]).filter(Boolean);
    const save = () => { T.store.set("compare", S.compare); T.rerender(); };
    const add = () => { const v = $("#cq").value.trim().toLowerCase(); if (!v) return; const p = S.players.find((x) => x.name.toLowerCase() === v) || S.players.find((x) => x.name.toLowerCase().includes(v)); if (!p) { T.toast("No qualified player by that name"); return; } if (!S.compare.includes(p.slug)) { S.compare = S.compare.concat(p.slug).slice(-4); save(); } };
    $("#cadd").onclick = add; $("#cq").onkeydown = (e) => { if (e.key === "Enter") add(); };
    const cl = $("#cclear"); if (cl) cl.onclick = () => { S.compare = []; save(); };
    $$("[data-rm]").forEach((b) => (b.onclick = () => { S.compare = S.compare.filter((s) => s !== b.dataset.rm); save(); }));
    $$("[data-quick]").forEach((b) => (b.onclick = () => { S.compare = b.dataset.quick.split(","); save(); }));
    if (!ps.length) return;
    T.radar($("#cradar"), ps);
    T.lineChart($("#cline"), ps.map((p, i) => ({ data: S.hist[p.key] || [], color: T.CMP_COLORS[i] })).filter((s) => s.data.length > 1));
    if (ps.length > 1) {
      const byTvi = ps.slice().sort((a, b) => b.tvi - a.tvi), paid = ps.filter((p) => p.salary);
      const byVal = paid.slice().sort((a, b) => b.contractPct - a.contractPct);
      const invest = paid.slice().sort((a, b) => (b.tvi * (b.age <= 26 ? 1.15 : b.age >= 31 ? 0.85 : 1)) / (b.contract ? b.contract.remaining || b.salary : b.salary) - (a.tvi * (a.age <= 26 ? 1.15 : a.age >= 31 ? 0.85 : 1)) / (a.contract ? a.contract.remaining || a.salary : a.salary));
      const pricey = paid.slice().sort((a, b) => b.salary - a.salary)[0], cheap = paid.slice().sort((a, b) => a.salary - b.salary)[0];
      const lines = [
        `<b>Best player right now:</b> ${esc(byTvi[0].name)} (${f1(byTvi[0].tvi)} TVI).`,
        byVal.length ? `<b>Best value relative to his contract:</b> ${esc(byVal[0].name)} (contract multiplier ${sgn(byVal[0].contractPct)}%).` : "",
        invest.length ? `<b>Better investment for a franchise:</b> ${esc(invest[0].name)}, weighing TVI, age and the money still owed.` : "",
        pricey && cheap && pricey !== cheap ? `<b>Is the pricier player worth it?</b> ${esc(pricey.name)} costs ${money(pricey.salary - cheap.salary)} more than ${esc(cheap.name)} and gives ${pricey.tvi >= cheap.tvi ? `${f1(pricey.tvi - cheap.tvi)} more` : `${f1(cheap.tvi - pricey.tvi)} less`} TVI. ${pricey.tvi - cheap.tvi > 8 ? "That gap can justify the money." : "That's not much for the extra money."}` : "",
      ].filter(Boolean);
      $("#cverdict").innerHTML = `<ul class="clean">${lines.map((l) => `<li>${l}</li>`).join("")}</ul><p class="xs mute">Analysis, not a prediction.</p>`;
      $("#cshare").onclick = () => T.shareDialog("Share this comparison", "compare", { title: ps.map((p) => lastName(p.name)).join(" vs "), players: ps },
        `${ps.map((p) => p.name).join(" vs ")}\n\n${ps.map((p) => `${p.name}: ${f1(p.tvi)} TVI · ${money(p.salary)}`).join("\n")}\n\nWho you taking? 👇`, "tvi-compare.png", T.shareLink("compare", S.compare));
    }
  },
};

// ------------------------------------------------------------------ method
V.method = {
  title: () => "How TVI works",
  render: () => `<section class="band"><div class="wrap" style="max-width:900px">
  <p class="crumbs"><a href="#home">Home</a> / How TVI works</p><h1>How TVI works</h1>
  <p class="lede">TVI (Total Value Index) puts every qualified NBA player on a 0–100 scale. It's built from five pillars, then adjusted for what the player is paid.</p>
  <div class="card" style="margin:20px 0"><p class="disp" style="font-size:clamp(20px,3vw,28px);margin:0">TVI = (0.20·P1 + 0.30·P2 + 0.10·P3 + 0.15·P4 + 0.10·P5) × (1 ± up to 15%)</p><p class="xs mute" style="margin:8px 0 0">Weights add to 85 and get scaled to 100.</p></div>
  <div class="tbl"><table class="stack"><thead><tr><th class="l">Pillar</th><th>Weight</th><th class="l">What feeds it</th><th class="l">Type</th></tr></thead><tbody>
  ${E.PILLARS.map(([k, l, w, d]) => `<tr><td class="l"><b>${l}</b></td><td>${w}</td><td class="l" style="white-space:normal">${d}</td><td class="l">${k === "market" ? `<span class="tag warn">Estimated</span>` : `<span class="tag up">Verified stats</span>`}</td></tr>`).join("")}</tbody></table></div>
  <h2 style="margin-top:32px">How the score is built</h2>
  <ol class="clean"><li>Every stat becomes a percentile among qualified players (about 5 minutes per team game).</li>
  <li>Each pillar averages its stats' percentiles, then gets re-ranked so it spreads 0–100.</li>
  <li>The pillars are combined with the weights above.</li>
  <li>The contract adjustment compares the player's value percentile with his salary percentile. Outplaying his deal adds up to 15%, being overpaid takes off up to 15%.</li>
  <li>Early in the season, numbers blend with last season until a player reaches 25 games. Playoff Impact uses last postseason until this one has enough players.</li></ol>
  <h2 style="margin-top:32px">Scale</h2>
  <div class="g4" style="margin-top:12px">${[["85+", "All-time season"], ["75+", "Elite"], ["65+", "Star"], ["55+", "Solid starter"]].map(([a, b]) => `<div class="kpi"><span>${b}</span><b>${a}</b></div>`).join("")}</div>
  <p class="sm mute">About 50 is league average among qualified players.</p>
  <h2 style="margin-top:32px">What's verified, estimated and ours</h2>
  <ul class="clean"><li><span class="tag up">Verified</span> box score and advanced stats, salaries and contract years: Basketball-Reference, refreshed every morning.</li>
    <li><span class="tag up">Verified</span> ${esc(S.season)} cap, tax, aprons and exceptions: NBA league office.</li>
    <li><span class="tag warn">Estimated</span> Off-Court Market Value (a manual 0–100 score), ${esc(S.next)} cap lines (league projection), luxury tax bills.</li>
    <li><span class="tag lead">TVI Hoops</span> pillar scores, TVI, fair value, Team TVI, front-office grades, trade grades.</li></ul>
  <p class="sm mute">Want to argue with the weights? <a href="#lab">Try your own in the TVI Lab.</a></p>
  </div></section>`,
};

// ------------------------------------------------------------------ lab
const DEF_W = Object.fromEntries(E.PILLARS.map(([k, , w]) => [k, w]));
V.lab = {
  title: () => "TVI Lab",
  render() {
    const st = T.store.get("lab", { w: DEF_W, adj: 15 });
    return `<section class="band"><div class="wrap">
    <p class="crumbs"><a href="#home">Home</a> / TVI Lab</p><h1>TVI Lab</h1><p class="lede">Change how much each pillar counts and watch the rankings move. This doesn't change the official TVI.</p>
    <div class="g12" style="align-items:start">
      <div class="card s4" style="position:sticky;top:110px"><h3>Your weights</h3>
        ${E.PILLARS.map(([k, l]) => `<label class="lab" style="margin:10px 0">${l} <span><b id="wv-${k}">${st.w[k]}</b></span><input type="range" min="0" max="50" step="1" value="${st.w[k]}" data-w="${k}" aria-label="${l} weight"></label>`).join("")}
        <label class="lab" style="margin:10px 0">Contract adjustment (max ±%) <span><b id="wv-adj">${st.adj}</b></span><input type="range" min="0" max="30" step="1" value="${st.adj}" id="adj" aria-label="Contract adjustment"></label>
        <div class="btns"><button class="btn sm" id="lreset">Reset to official</button><button class="btn sm pri" id="lshare">Share my top 10</button></div></div>
      <div class="s8"><div class="tbl scroll"><table class="stack"><thead><tr><th>#</th><th class="l">Player</th><th>Your TVI</th><th>Official</th><th>Rank move</th></tr></thead><tbody id="lbody"></tbody></table></div>
        <p class="xs mute">Uses the same math as the daily pipeline. With the official weights it matches the published TVI to within rounding.</p></div>
    </div></div></section>`;
  },
  after() {
    const st = T.store.get("lab", { w: { ...DEF_W }, adj: 15 });
    let lastTop = [];
    const draw = () => {
      const res = E.recompute(S.players, st.w, st.adj / 100).sort((a, b) => b.tvi - a.tvi);
      lastTop = res.slice(0, 10);
      $("#lbody").innerHTML = res.slice(0, 40).map((r, i) => { const mv = r.p.rank - (i + 1); return `<tr><td>${i + 1}</td><td class="l name"><a href="${T.pHref(r.p)}">${esc(r.p.name)}</a> <span class="xs mute">${T.teamAbbr(r.p.team)}</span></td><td class="tvi">${f1(r.tvi)}</td><td>${f1(r.p.tvi)}</td><td>${mv ? `<span class="${mv > 0 ? "up" : "down"}">${mv > 0 ? "▲" : "▼"} ${Math.abs(mv)}</span>` : `<span class="mute">—</span>`}</td></tr>`; }).join("");
      T.store.set("lab", st);
    };
    $$("[data-w]").forEach((r) => (r.oninput = () => { st.w[r.dataset.w] = +r.value; $("#wv-" + r.dataset.w).textContent = r.value; draw(); }));
    $("#adj").oninput = (e) => { st.adj = +e.target.value; $("#wv-adj").textContent = e.target.value; draw(); };
    $("#lreset").onclick = () => { T.store.set("lab", { w: { ...DEF_W }, adj: 15 }); T.rerender(); };
    $("#lshare").onclick = () => T.shareDialog("Share your TVI", "list", { title: "My TVI Top 10", subtitle: E.PILLARS.map(([k, l]) => `${l.split(" ")[0]} ${st.w[k]}`).join(" · ") + ` · contract ±${st.adj}%`,
      rows: lastTop.map((r) => ({ label: r.p.name, sub: T.teamAbbr(r.p.team), value: f1(r.tvi), color: T.teamColor(r.p.team) })) },
      `I rebuilt TVI my way:\n\n${lastTop.slice(0, 5).map((r, i) => `${i + 1}. ${r.p.name}`).join("\n")}\n\nBuild yours 👇`, "my-tvi.png", T.shareLink("lab", st));
    draw();
  },
};

// ------------------------------------------------------------------ data
V.data = {
  title: () => "Data & sources",
  render() {
    const noSal = S.players.filter((p) => p.salary == null).length;
    const days = Object.values(S.hist).reduce((a, h) => Math.max(a, h.length), 0);
    return `<section class="band"><div class="wrap" style="max-width:960px">
    <p class="crumbs"><a href="#home">Home</a> / Data</p><h1>Data &amp; sources</h1>
    <div class="kpis" style="margin:18px 0">
      <div class="kpi"><span>Last update</span><b>${T.dataDate()}</b><i>runs every morning</i></div>
      <div class="kpi"><span>TVI players</span><b>${S.players.length}</b><i>${noSal} without a salary</i></div>
      <div class="kpi"><span>Contracts</span><b>${T.hasPayroll() ? S.contracts.list.length : "—"}</b><i>${T.hasPayroll() ? S.contracts.seasons[0] + " to " + S.contracts.seasons[S.contracts.seasons.length - 1] : "not loaded"}</i></div>
      <div class="kpi"><span>History</span><b>${days}</b><i>daily snapshots</i></div></div>
    <div class="tbl"><table class="stack"><thead><tr><th class="l">Dataset</th><th class="l">Source</th><th class="l">Season</th><th class="l">Type</th></tr></thead><tbody>
      <tr><td class="l">Stats, pillars, TVI</td><td class="l">Basketball-Reference → TVI pipeline</td><td class="l">${esc(S.season)}</td><td class="l"><span class="tag up">Verified</span> + <span class="tag lead">TVI</span></td></tr>
      <tr><td class="l">Contracts and options</td><td class="l">Basketball-Reference contracts page</td><td class="l">${esc(S.season)} onward</td><td class="l"><span class="tag up">Verified</span></td></tr>
      <tr><td class="l">${esc(S.season)} cap, tax, aprons, exceptions</td><td class="l">NBA league office</td><td class="l">${esc(S.season)}</td><td class="l"><span class="tag up">Official</span></td></tr>
      <tr><td class="l">${esc(S.next)} cap and tax</td><td class="l">League projection (reported Sept. 2026); aprons/exceptions indexed</td><td class="l">${esc(S.next)}</td><td class="l"><span class="tag warn">Projected</span></td></tr>
      <tr><td class="l">Off-Court Market Value</td><td class="l">Manual scores in data/market_value.csv</td><td class="l">—</td><td class="l"><span class="tag warn">Estimated</span></td></tr>
    </tbody></table></div>
    <h2 style="margin-top:30px">Limits</h2>
    <ul class="clean"><li>Payrolls are player salaries on Basketball-Reference's contracts page, including waived players still being paid. Cap holds, exceptions already used and some dead money aren't included, so official team salary can differ.</li>
    <li>Restricted vs. unrestricted free agency, trade restrictions on recently signed players and draft pick ownership aren't tracked.</li>
    <li>Player photos aren't shown because we don't have licensed images.</li></ul>
    <h2 style="margin-top:30px">How to update</h2>
    <ul class="clean"><li><b>Formula:</b> edit weights in <code>config.py</code>, commit. The next morning's run uses them.</li>
    <li><b>Market value:</b> edit <code>data/market_value.csv</code> (0–100 per player).</li>
    <li><b>Cap rules:</b> each July, update <code>RULES</code> at the top of <code>docs/engine.js</code>.</li>
    <li><b>Community:</b> paste your Supabase keys into <code>docs/config.js</code>.</li></ul>
    <div class="card" style="margin-top:24px"><h3>Preview a data file</h3><p class="sm mute" style="margin-top:-4px">Drop in a <code>tvi_latest.csv</code> (same columns as the pipeline's) to see the whole site with it. This only changes what you see in this tab.</p>
      <input type="file" id="imp" accept=".csv,text/csv" class="field" style="padding:10px;width:100%;max-width:100%"><p id="impmsg" class="sm"></p></div>
    <p class="sm mute" style="margin-top:18px">Raw files: <a href="data/tvi_latest.csv">tvi_latest.csv</a> · <a href="data/contracts.csv">contracts.csv</a> · <a href="data/tvi_history.csv">tvi_history.csv</a></p>
    </div></section>`;
  },
  after() {
    $("#imp").onchange = async (e) => {
      const f = e.target.files[0]; if (!f) return;
      const text = await f.text(), rows = E.parseCSV(text);
      const need = ["Player", "Team", "TVI"].filter((k) => !(rows[0] && k in rows[0]));
      if (need.length) { $("#impmsg").innerHTML = `<span class="down">Missing columns: ${need.join(", ")}</span>`; return; }
      const hist = await fetch("data/tvi_history.csv").then((r) => (r.ok ? r.text() : "")).catch(() => "");
      const con = await fetch("data/contracts.csv").then((r) => (r.ok ? r.text() : "")).catch(() => "");
      await T.load([text, hist, JSON.stringify(S.meta), con]);
      T.renderTicker();
      $("#impmsg").innerHTML = `<span class="up">Loaded ${rows.length} rows. Every page now uses your file until you refresh.</span>`;
    };
  },
};
}
