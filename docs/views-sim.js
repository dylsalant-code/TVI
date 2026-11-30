/* Trade Machine, Front Office simulator, Free Agency + contract simulator. */
{
const T = window.TVI, { E, S, V, $, $$, esc, money, f1, sgn, lastName } = T;
const nextAmt = (p) => (p.contract ? E.seasonAmount(p.contract, S.next) : 0);

// ================================================================== TRADE MACHINE
function tradeObj() {
  const TR = S.trade, sides = TR.teams.map((t) => ({ team: t, out: [], in: [], picksOut: [], picksIn: [] }));
  const people = T.everyone();
  Object.entries(TR.moves || {}).forEach(([key, dest]) => {
    const p = people.find((x) => x.key === key && TR.teams.includes(x.team)); if (!p) return;
    const from = sides.find((s) => s.team === p.team), to = sides.find((s) => s.team === dest);
    if (from && to && from !== to) { from.out.push(p); to.in.push(p); }
  });
  (TR.picks || []).forEach((k) => { const from = sides.find((s) => s.team === k.team), to = sides.find((s) => s.team === k.to); if (from && to && from !== to) { from.picksOut.push(k); to.picksIn.push(k); } });
  return { sides };
}
const pickLabel = (k) => `${k.year} ${k.round === 1 ? "1st" : "2nd"} (${T.teamAbbr(k.team)})`;
function saveTrade() { T.store.set("trade", S.trade); }

V.trade = {
  title: () => "Trade Machine",
  render() {
    const TR = S.trade;
    TR.teams = (TR.teams || []).filter((t, i, a) => E.TEAMS[t] && a.indexOf(t) === i); TR.moves = TR.moves || {}; TR.picks = TR.picks || [];
    while (TR.teams.length < 2) TR.teams.push(T.teamList().find((t) => !TR.teams.includes(t)));
    const sel = (i) => `<select class="field" data-tsel="${i}" aria-label="Team ${i + 1}" style="width:100%">${T.teamList().map((k) => `<option value="${k}"${k === TR.teams[i] ? " selected" : ""}${TR.teams.includes(k) && k !== TR.teams[i] ? " disabled" : ""}>${esc(T.teamName(k))}</option>`).join("")}</select>`;
    const saved = T.store.get("trades", []);
    const firstDraft = +S.season.slice(0, 4) + 1;
    return `<section class="band"><div class="wrap">
    <div class="head"><div><p class="crumbs"><a href="#home">Home</a> / Trade Machine</p><h1>Trade Machine</h1>
      <p class="mute" style="margin-bottom:0">Tap players to move them. Checks ${esc(S.season)} salary matching, the aprons and the Stepien Rule, then grades the deal on TVI.</p></div>
      <div class="btns" style="margin:0">${TR.teams.length < 4 ? `<button class="btn" id="addteam">Add a team</button>` : ""}${TR.teams.length > 2 ? `<button class="btn" id="rmteam">Remove last team</button>` : ""}<button class="btn" id="finder">Trade finder</button><button class="btn ghost" id="treset">Reset</button></div></div>
    <div class="tteams">${TR.teams.map((t, i) => `<div class="card" style="border-top:3px solid ${T.teamColor(t)};padding:14px">${sel(i)}
      <div class="xs mute" style="display:flex;justify-content:space-between;margin-top:8px"><span>${T.hasPayroll() ? `Payroll ${money(T.payrollOf(t))}` : ""}</span><span>${T.hasPayroll() ? T.posTagCap(T.payrollOf(t)) : ""}</span></div>
      <div class="troster" data-team="${t}"></div>
      <details style="margin-top:10px"><summary class="sm">Add a draft pick</summary>
        <div class="tools" style="margin:8px 0 0"><select data-pyear="${t}" aria-label="Year">${Array.from({ length: 7 }, (_, j) => firstDraft + j).map((y) => `<option>${y}</option>`).join("")}</select>
        <select data-pround="${t}" aria-label="Round"><option value="1">1st round</option><option value="2">2nd round</option></select>
        <select data-pto="${t}" aria-label="To">${TR.teams.filter((x) => x !== t).map((x) => `<option value="${x}">→ ${T.teamAbbr(x)}</option>`).join("")}</select>
        <button class="btn sm" data-addpick="${t}">Add</button></div></details>
      <div class="btns" style="margin-top:8px">${TR.picks.filter((k) => k.team === t).map((k) => `<span class="tag lead">${esc(pickLabel(k))} → ${T.teamAbbr(k.to)} <button data-rmpick="${TR.picks.indexOf(k)}" aria-label="Remove pick" style="border:0;background:none;color:inherit;cursor:pointer;padding:0 0 0 4px">✕</button></span>`).join("")}</div>
      </div>`).join("")}</div>
    <div class="g12" style="margin-top:18px;align-items:start"><div class="s6" id="tresult"></div><div class="s6" id="tgrade"></div></div>
    <div class="card" style="margin-top:18px"><div class="kick"><h3>Saved trades</h3><span class="xs mute">On this device</span></div>
      ${saved.length ? `<div class="mini">${saved.map((s, i) => `<div><span><b>${esc(s.label)}</b><span class="xs mute" style="display:block">${esc(s.when)}</span></span><span class="v"><button class="btn sm" data-load="${i}">Load</button> <button class="btn sm ghost" data-del="${i}">Delete</button></span></div>`).join("")}</div>` : `<p class="mute">Nothing saved yet.</p>`}</div>
    </div></section>`;
  },
  after() {
    const TR = S.trade;
    const draw = () => {
      saveTrade();
      $$(".troster").forEach((box) => {
        const team = box.dataset.team, roster = T.rosterBase(team);
        box.innerHTML = roster.length ? roster.map((p) => {
          const dest = TR.moves[p.key], others = TR.teams.filter((x) => x !== team);
          return `<div class="trow${dest ? " moving" : ""}" role="button" tabindex="0" data-key="${esc(p.key)}" aria-pressed="${!!dest}">
            <span class="who">${T.avatar(p, "sm")}<span><b>${esc(p.name)}</b><span class="sub">${p.tvi == null ? "Not TVI-qualified" : "TVI " + f1(p.tvi)}${p.age ? " · " + p.age : ""}${p.contract ? " · " + p.contract.yearsLeft + "y" : ""}</span></span></span>
            <span class="s">${money(p.salary)}</span>
            ${dest && others.length > 1 ? `<select class="dest" data-dest="${esc(p.key)}" aria-label="Send to">${others.map((o) => `<option value="${o}"${o === dest ? " selected" : ""}>→ ${T.teamAbbr(o)}</option>`).join("")}</select>` : `<span class="s ${dest ? "lead" : "mute"}">${dest ? "→ " + T.teamAbbr(dest) : "+"}</span>`}</div>`;
        }).join("") : `<p class="empty">No players on file.</p>`;
      });
      const trade = tradeObj();
      const ev = E.evaluateTrade(trade, { R: S.R, payroll: T.hasPayroll() ? S.payroll : null });
      const an = E.analyzeTrade(trade, T.rosterBase, nextAmt);
      const anyMove = Object.keys(TR.moves).length > 0 || TR.picks.length > 0;
      const label = { valid: "Passes every rule we check", invalid: "Not a legal trade", unverified: "Works on salary, can't fully verify" }[ev.status];
      if (!anyMove) { $("#tresult").innerHTML = `<div class="card"><h3>Make a move</h3><p class="mute">Tap players on any team to send them out. With three or four teams, pick where each one goes. Or open the trade finder to see what it would take to land someone.</p></div>`; $("#tgrade").innerHTML = ""; return; }
      $("#tresult").innerHTML = `<div class="card"><div class="status ${ev.status}">${label}</div>
        ${ev.sides.map((s) => `<div style="margin-top:16px;padding-top:14px;border-top:1px solid var(--line)"><div class="kick" style="margin:0"><h3><i class="chip" style="background:${T.teamColor(s.team)}"></i>${esc(T.teamName(s.team))}</h3><a class="more" href="#cap-${T.teamAbbr(s.team).toLowerCase()}" data-simcap>Simulated cap sheet →</a></div>
          <p class="sm" style="margin:6px 0 2px">Sends ${money(s.outSal)} · takes ${money(s.inSal)}${s.allowed != null && Number.isFinite(s.allowed) ? ` · can take back up to <b>${money(s.allowed)}</b>` : s.allowed === Infinity ? " · room to absorb" : ""}</p>
          ${s.basis ? `<p class="xs mute" style="margin:0">Rule: ${esc(s.basis)}</p>` : ""}
          ${s.after != null ? `<p class="xs mute" style="margin:2px 0 0">Payroll ${money(s.before)} → ${money(s.after)} · ${esc(s.posBefore.label)} → <b>${esc(s.posAfter.label)}</b></p>${T.capBar(s.after)}` : ""}
          ${s.problems.length ? `<ul class="clean down">${s.problems.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
          ${s.notes.length ? `<ul class="clean sm warn">${s.notes.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
          ${s.unknowns.length ? `<ul class="clean sm mute">${s.unknowns.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}</div>`).join("")}
        ${ev.overall.problems.map((x) => `<p class="down">${esc(x)}</p>`).join("")}
        <details style="margin-top:14px"><summary class="sm">What we don't check yet</summary><ul class="clean sm mute">${ev.notChecked.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></details></div>`;
      const short = an.slice().sort((a, b) => b.teamDelta - a.teamDelta)[0], long = an.slice().sort((a, b) => b.longTerm - a.longTerm)[0];
      $("#tgrade").innerHTML = `<div class="card"><h3>TVI trade analysis</h3>
        ${an.map((a) => `<div style="margin:14px 0;padding-bottom:12px;border-bottom:1px solid var(--line)"><div class="kick" style="margin:0"><b><i class="chip" style="background:${T.teamColor(a.team)}"></i>${esc(T.teamName(a.team))}</b><b class="${a.teamDelta >= 0 ? "up" : "down"}" style="font-size:20px">${sgn(a.teamDelta)}</b></div>
          <div class="g2" style="gap:6px 14px;margin-top:6px;font-size:13.5px">
            <span class="mute">Team TVI</span><span class="right">${f1(a.teamBefore)} → <b>${f1(a.teamAfter)}</b></span>
            <span class="mute">TVI in / out</span><span class="right">${f1(a.tviIn)} / ${f1(a.tviOut)}</span>
            <span class="mute">Long-term value</span><span class="right ${a.longTerm >= 0 ? "up" : "down"}">${sgn(a.longTerm)}</span>
            <span class="mute">Salary now</span><span class="right">${a.salaryDelta >= 0 ? "+" : ""}${money(a.salaryDelta)}</span>
            <span class="mute">${esc(S.next)} money</span><span class="right">${a.futureDelta == null ? "—" : (a.futureDelta >= 0 ? "+" : "") + money(a.futureDelta)}</span>
            <span class="mute">Contract efficiency</span><span class="right">${a.effIn == null ? "—" : sgn(a.effIn) + "%"} in vs ${a.effOut == null ? "—" : sgn(a.effOut) + "%"} out</span>
            <span class="mute">Age</span><span class="right">${a.ageIn == null || a.ageOut == null ? "—" : `${a.ageIn.toFixed(1)} in vs ${a.ageOut.toFixed(1)} out`}</span></div></div>`).join("")}
        <p><b>Now:</b> ${esc(T.teamName(short.team))} ${short.teamDelta > 0.05 ? "win" : "come out about even"} this on Team TVI. <b>Long term:</b> ${esc(T.teamName(long.team))} get the better future value.</p>
        <p class="xs mute">Short term = change in Team TVI (top-8 average). Long term weights younger players up and 30+ players down. Analysis, not a prediction.</p>
        <div class="btns"><button class="btn pri" id="tshare">Share card</button><button class="btn" id="tsave">Save</button><button class="btn" id="tpost">Post to community</button></div></div>`;
      $("#tsave").onclick = () => {
        const lbl = trade.sides.map((s) => `${T.teamAbbr(s.team)} get ${s.in.map((p) => lastName(p.name)).concat(s.picksIn.map(pickLabel)).join(", ") || "nothing"}`).join(" · ");
        const list = T.store.get("trades", []); list.unshift({ label: lbl, when: new Date().toLocaleString(), state: JSON.parse(JSON.stringify(TR)) });
        T.store.set("trades", list.slice(0, 15)); T.toast("Trade saved"); T.rerender();
      };
      const gets = (s) => s.in.map((p) => `${p.name} (${p.tvi == null ? "—" : f1(p.tvi)})`).concat(s.picksIn.map(pickLabel));
      $("#tshare").onclick = () => {
        const sides = trade.sides.map((s, i) => ({ name: T.teamName(s.team), color: T.teamColor(s.team), gets: gets(s), delta: an[i].teamDelta }));
        T.shareDialog("Share this trade", "trade", { title: "Would you do this trade?", sides, foot: `TVI Hoops · ${label} · ${S.season} rules · data ${T.dataDate()}`, color: T.teamColor(short.team) },
          `TRADE 🚨\n\n${trade.sides.map((s) => `${T.teamAbbr(s.team)} get: ${gets(s).map((g) => g.replace(/ \(.*\)$/, "")).join(", ") || "nothing"}`).join("\n")}\n\nTVI says ${T.teamAbbr(short.team)} win it. Who says no? 👇`, "tvi-trade.png", T.shareLink("trade", TR));
      };
      $("#tpost").onclick = () => T.composeThread("trade", { title: `${trade.sides.map((s) => T.teamAbbr(s.team)).join("–")} trade: who wins?`, payload: { trade: JSON.parse(JSON.stringify(TR)), status: ev.status, summary: trade.sides.map((s) => ({ team: s.team, gets: gets(s) })) }, options: trade.sides.map((s) => `${T.teamName(s.team)} win`).concat(["Fair for everyone"]) });
    };
    const toggle = (key) => {
      if (TR.moves[key]) delete TR.moves[key];
      else { const p = T.everyone().find((x) => x.key === key && TR.teams.includes(x.team)); if (p) TR.moves[key] = TR.teams.find((t) => t !== p.team); }
      draw();
    };
    const app = $("#app");
    app.onclick = (e) => {
      if (e.target.closest(".dest")) return;
      const row = e.target.closest(".trow"); if (row) return toggle(row.dataset.key);
      const ap = e.target.closest("[data-addpick]");
      if (ap) { const t = ap.dataset.addpick; const k = { team: t, year: +$(`[data-pyear="${t}"]`).value, round: +$(`[data-pround="${t}"]`).value, to: $(`[data-pto="${t}"]`).value }; if (!TR.picks.some((x) => x.team === k.team && x.year === k.year && x.round === k.round)) TR.picks.push(k); saveTrade(); T.rerender(); return; }
      const rp = e.target.closest("[data-rmpick]"); if (rp) { TR.picks.splice(+rp.dataset.rmpick, 1); saveTrade(); T.rerender(); return; }
      const ld = e.target.closest("[data-load]"); if (ld) { const s = T.store.get("trades", [])[+ld.dataset.load]; if (s) { S.trade = s.state; saveTrade(); T.rerender(); } return; }
      const dl = e.target.closest("[data-del]"); if (dl) { const l = T.store.get("trades", []); l.splice(+dl.dataset.del, 1); T.store.set("trades", l); T.rerender(); return; }
      if (e.target.closest("[data-simcap]")) T.store.set("capview", "sim");
    };
    app.onkeydown = (e) => { const row = e.target.closest && e.target.closest(".trow"); if (row && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); toggle(row.dataset.key); } };
    app.onchange = (e) => {
      if (e.target.dataset.dest) { TR.moves[e.target.dataset.dest] = e.target.value; draw(); }
      if (e.target.dataset.tsel != null) {
        const i = +e.target.dataset.tsel, old = TR.teams[i]; TR.teams[i] = e.target.value;
        const keep = new Set(TR.teams.flatMap((t) => T.rosterBase(t).map((p) => p.key)));
        Object.keys(TR.moves).forEach((k) => { if (TR.moves[k] === old || !keep.has(k)) delete TR.moves[k]; });
        TR.picks = TR.picks.filter((k) => TR.teams.includes(k.team) && TR.teams.includes(k.to));
        saveTrade(); T.rerender();
      }
    };
    const at = $("#addteam"); if (at) at.onclick = () => { TR.teams.push(T.teamList().find((t) => !TR.teams.includes(t))); saveTrade(); T.rerender(); };
    const rt = $("#rmteam"); if (rt) rt.onclick = () => { const gone = TR.teams.pop(); const keys = new Set(T.rosterBase(gone).map((p) => p.key)); Object.keys(TR.moves).forEach((k) => { if (keys.has(k) || TR.moves[k] === gone) delete TR.moves[k]; }); TR.picks = TR.picks.filter((k) => k.team !== gone && k.to !== gone); saveTrade(); T.rerender(); };
    $("#treset").onclick = () => { TR.moves = {}; TR.picks = []; saveTrade(); T.rerender(); };
    $("#finder").onclick = openFinder;
    draw();
  },
};

function openFinder() {
  const buyer = S.trade.teams[0];
  T.openDialog(`<h3>Trade finder</h3><p class="sm mute">Pick a player you want. We'll find the cheapest packages (by TVI given up) that pass ${esc(S.season)} salary matching.</p>
    <div class="tools"><select id="fbuyer" class="field" aria-label="Your team">${T.teamList().map((k) => `<option value="${k}"${k === buyer ? " selected" : ""}>${esc(T.teamName(k))}</option>`).join("")}</select>
    <input id="ftarget" class="field grow" list="fplayers" placeholder="Player you want" aria-label="Target player"><datalist id="fplayers">${S.players.filter((p) => p.salary).map((p) => `<option value="${esc(p.name)}">`).join("")}</datalist>
    <button class="btn pri" id="fgo">Find</button></div><div id="fres"></div>`);
  $("#fgo").onclick = () => {
    const b = $("#fbuyer").value, v = $("#ftarget").value.trim().toLowerCase();
    const t = S.players.find((p) => p.name.toLowerCase() === v) || S.players.find((p) => p.name.toLowerCase().includes(v));
    if (!t || !v) { $("#fres").innerHTML = `<p class="down">Pick a player from the list.</p>`; return; }
    if (t.team === b) { $("#fres").innerHTML = `<p class="down">He's already on that team.</p>`; return; }
    const pk = E.findPackages(t, b, T.rosterBase(b), { R: S.R, payroll: T.hasPayroll() ? S.payroll : null }, 6);
    $("#fres").innerHTML = pk.length ? `<div class="mini">${pk.map((x, i) => `<div><span><b>${x.combo.map((p) => esc(p.name)).join(" + ")}</b><span class="xs mute" style="display:block">${money(x.combo.reduce((a, p) => a + (p.salary || 0), 0))} out · TVI given up ${f1(x.combo.reduce((a, p) => a + (p.tvi || 0), 0))} · ${x.ev.status === "valid" ? "passes" : "can't fully verify"}</span></span><span class="v"><button class="btn sm" data-pk="${i}">Load</button></span></div>`).join("")}</div>`
      : `<p class="mute">No package of up to three players matches his ${money(t.salary)} salary. Try another team.</p>`;
    $$("[data-pk]").forEach((btn) => (btn.onclick = () => { const x = pk[+btn.dataset.pk]; S.trade = { teams: [b, t.team], moves: Object.fromEntries(x.combo.map((p) => [p.key, t.team]).concat([[t.key, b]])), picks: [] }; saveTrade(); T.closeDialog(); T.rerender(); }));
  };
}

// ================================================================== FRONT OFFICE (2027 offseason)
const FO_DEF = (team) => ({ team, opts: {}, resign: {}, sign: [], waive: [], ext: {}, trades: [] });
function foLoad() { const st = T.store.get("fo", null); return st && st.team && E.TEAMS[st.team] ? Object.assign(FO_DEF(st.team), st) : FO_DEF("NYK"); }
function seasonsAfter(s, n) { const out = [s]; for (let i = 1; i < n; i++) out.push(E.nextSeason(out[i - 1])); return out; }

function foModel(st) {
  const R2 = S.R2, k = st.team, N = S.next, N2 = E.nextSeason(N);
  const people = T.everyone();
  const byKey = (key) => people.find((p) => p.key === key);
  const roster = [], gone = [], notes = [];
  const yearAmt = (p, s) => (p.contract ? E.seasonAmount(p.contract, s) : 0);
  // 1. players under contract for next season (options decided)
  T.rosterBase(k).forEach((p) => {
    if (!p.contract) return;
    const amt = yearAmt(p, N);
    const opt = p.contract.options.find((o) => o.season === N);
    if (!amt) { gone.push({ p, why: "expiring" }); return; }
    if (opt && st.opts[p.key] === "out") { gone.push({ p, why: opt.opt === "PO" ? "opted out" : "option declined" }); return; }
    roster.push({ p, now: amt, later: yearAmt(p, N2), how: opt ? (opt.opt === "PO" ? "Player option in" : "Team option picked up") : "Under contract" });
  });
  // 2. waivers (dead money stays on the books)
  const dead = (S.dead[k] || []).map((c) => ({ name: c.name, now: E.seasonAmount(c, N), later: E.seasonAmount(c, N2) }));
  st.waive.forEach((key) => { const i = roster.findIndex((r) => r.p.key === key); if (i >= 0) { const r = roster.splice(i, 1)[0]; dead.push({ name: r.p.name, now: r.now, later: r.later, waived: true }); } });
  // 3. re-sign own free agents (Bird rights)
  Object.entries(st.resign).forEach(([key, d]) => { const p = byKey(key); if (!p) return; const sched = E.contractSchedule(d.salary, d.years, 8); roster.push({ p, now: sched[0], later: sched[1] || 0, how: `Re-signed ${d.years}y`, own: true }); });
  // 4. trades
  st.trades.forEach((tr) => {
    tr.out.forEach((key) => { const i = roster.findIndex((r) => r.p.key === key); if (i >= 0) roster.splice(i, 1); });
    tr.in.forEach((key) => { const p = byKey(key); if (p) roster.push({ p, now: yearAmt(p, N), later: yearAmt(p, N2), how: `Trade with ${T.teamAbbr(tr.partner)}` }); });
  });
  // 5. extensions for players whose deals end after next season
  Object.entries(st.ext).forEach(([key, d]) => { const r = roster.find((x) => x.p.key === key); if (r) { r.later = d.salary; r.how += ` · extended ${d.years}y`; } });
  // 6. free-agent signings, in order, with the tool that fits at that moment
  let payroll = roster.reduce((a, r) => a + r.now, 0) + dead.reduce((a, d) => a + d.now, 0);
  let hardCap = null;
  const signed = st.sign.map((sg) => {
    const p = byKey(sg.key); if (!p) return null;
    const tools = E.signingTools(payroll, R2, { own: p.team === k });
    const tool = tools.find((t) => t.max >= sg.salary);
    const sched = E.contractSchedule(sg.salary, sg.years, p.team === k ? 8 : 5);
    const ok = !!tool;
    if (tool && /Non-taxpayer|Bi-annual/.test(tool.tool)) hardCap = hardCap || "1st apron";
    if (tool && /Taxpayer MLE/.test(tool.tool)) hardCap = "2nd apron";
    if (ok) { payroll += sched[0]; roster.push({ p, now: sched[0], later: sched[1] || 0, how: `Signed ${sg.years}y · ${tool.tool}` }); }
    return { p, sg, ok, tool, best: tools[0] };
  }).filter(Boolean);
  const later = roster.reduce((a, r) => a + r.later, 0) + dead.reduce((a, d) => a + d.later, 0);
  const pos = E.capPosition(payroll, R2);
  if (hardCap === "1st apron" && payroll > R2.apron1) notes.push("You used the non-taxpayer MLE or bi-annual, which hard-caps you at the 1st apron. You're over it, so this isn't allowed.");
  if (hardCap === "2nd apron" && payroll > R2.apron2) notes.push("You used the taxpayer MLE, which hard-caps you at the 2nd apron. You're over it, so this isn't allowed.");
  if (roster.length > 15) notes.push(`Roster is ${roster.length}. Teams can carry 15 standard contracts.`);
  if (roster.length < 13) notes.push(`Roster is ${roster.length}. Teams need at least 13 (minimum deals can fill it).`);
  if (payroll < R2.minimum) notes.push(`Below the ${money(R2.minimum)} salary floor.`);
  const tvi = E.teamTVI(roster.map((r) => r.p));
  return { roster: roster.sort((a, b) => (b.p.tvi ?? -1) - (a.p.tvi ?? -1) || b.now - a.now), gone, dead, payroll, later, pos, signed, notes, tvi, hardCap, bill: E.taxBill(payroll, R2) };
}

function faPool() { // 2027 free agents: expiring deals + next-season player/team options
  return T.everyone().filter((p) => p.contract && (p.contract.lastSeason === S.season || p.contract.options.some((o) => o.season === S.next)))
    .map((p) => { const o = p.contract.options.find((x) => x.season === S.next); return Object.assign(p, { faType: p.contract.lastSeason === S.season ? "Free agent" : o.opt === "PO" ? "Player option" : o.opt === "TO" ? "Team option" : "Option" }); })
    .sort((a, b) => (b.tvi ?? -1) - (a.tvi ?? -1));
}
const scaleNext = (v) => (v == null ? null : (v * S.R2.cap) / S.R.cap);

V.frontoffice = {
  title: () => "Front Office",
  render() {
    if (!T.hasPayroll() || !S.R2) return `<section class="band"><div class="wrap"><h1>Front Office</h1><div class="notice">The simulator needs contracts.csv, which the daily update publishes.</div></div></section>`;
    const st = foLoad(), k = st.team, m = foModel(st), R2 = S.R2, N = S.next;
    const own = m.gone.filter((g) => !st.resign[g.p.key]);
    const opts = T.rosterBase(k).filter((p) => p.contract && p.contract.options.some((o) => o.season === N));
    const exts = m.roster.filter((r) => r.p.contract && r.p.contract.lastSeason === N && r.p.team === k);
    const saved = T.store.get("fosaved", []);
    return `<section class="band"><div class="wrap" style="--team:${T.teamColor(k)}">
    <div class="head"><div><p class="crumbs"><a href="#home">Home</a> / Front Office</p><h1>Front Office: the ${esc(N)} offseason</h1>
      <p class="mute" style="margin-bottom:0">You're the GM. Decide options, re-sign your guys, make trades and chase free agents. Every move hits next year's books.</p></div>
      <select class="field" id="foteam" aria-label="Your team">${T.teamList().map((t) => `<option value="${t}"${t === k ? " selected" : ""}>${esc(T.teamName(t))}</option>`).join("")}</select></div>
    <div class="notice" style="margin-bottom:16px">${esc(N)} cap ${money(R2.cap)} and tax ${money(R2.tax)} are the league's projection. Aprons (${money(R2.apron1)} / ${money(R2.apron2)}) and exceptions are indexed estimates. Cap holds aren't modeled.</div>
    <div class="g12" style="align-items:start">
      <div class="s7" style="display:grid;gap:16px">
        <div class="card"><h3>1 · Option decisions</h3>
          ${opts.length ? `<div class="mini actions">${opts.map((p) => { const o = p.contract.options.find((x) => x.season === N); const out = st.opts[p.key] === "out"; return `<div>${T.who(p, `${o.opt === "PO" ? "Player option" : "Team option"} · ${money(o.amount)} · TVI ${p.tvi == null ? "—" : f1(p.tvi)}`)}<span class="v"><div class="seg"><button data-opt="${esc(p.key)}" data-v="in" aria-pressed="${!out}">${o.opt === "PO" ? "Opts in" : "Pick up"}</button><button data-opt="${esc(p.key)}" data-v="out" aria-pressed="${out}">${o.opt === "PO" ? "Opts out" : "Decline"}</button></div></span></div>`; }).join("")}</div>` : `<p class="mute">No options for ${esc(N)}.</p>`}</div>
        <div class="card"><h3>2 · Your free agents</h3><p class="xs mute" style="margin-top:-6px">Bird rights let you go over the cap to keep them. Raises up to 8% a year.</p>
          ${own.length || Object.keys(st.resign).length ? `<div class="mini actions">${own.map((g) => { const f = scaleNext(E.fairSalary(g.p, S.players)); return `<div>${T.who(g.p, `${esc(g.why)} · was ${money(g.p.salary)} · fair ${money(f)}`)}<span class="v"><button class="btn sm" data-resign="${esc(g.p.key)}">Re-sign</button></span></div>`; }).join("")}
            ${Object.entries(st.resign).map(([key, d]) => { const p = T.everyone().find((x) => x.key === key); return p ? `<div>${T.who(p, `Re-signed: ${d.years}y, ${money(d.salary)} to start`)}<span class="v"><button class="btn sm ghost" data-unresign="${esc(key)}">Undo</button></span></div>` : ""; }).join("")}</div>` : `<p class="mute">Nobody's contract is up.</p>`}</div>
        <div class="card"><h3>3 · Trades</h3><p class="xs mute" style="margin-top:-6px">Uses ${esc(N)} salaries and projected rules.</p>
          <div class="tools"><select class="field" id="fopartner" aria-label="Trade partner">${T.teamList().filter((t) => t !== k).map((t) => `<option value="${t}">${esc(T.teamName(t))}</option>`).join("")}</select><button class="btn" id="fotrade">Build a trade</button></div>
          ${st.trades.length ? `<div class="mini">${st.trades.map((tr, i) => `<div><span><b>With ${esc(T.teamName(tr.partner))}</b><span class="xs mute" style="display:block">Out: ${tr.out.map((key) => esc((T.everyone().find((p) => p.key === key) || {}).name || key)).join(", ")} · In: ${tr.in.map((key) => esc((T.everyone().find((p) => p.key === key) || {}).name || key)).join(", ")}</span></span><span class="v"><button class="btn sm ghost" data-untrade="${i}">Undo</button></span></div>`).join("")}</div>` : ""}</div>
        <div class="card"><h3>4 · Free agents</h3><p class="xs mute" style="margin-top:-6px">Tools open to you right now: ${E.signingTools(m.payroll, R2).map((t) => `${esc(t.tool)} (${money(t.max)})`).join(", ")}</p>
          <div class="tools"><input class="field grow" id="fofa" list="fofalist" placeholder="Search the free-agent pool" aria-label="Free agent"><datalist id="fofalist">${faPool().filter((p) => p.team !== k).map((p) => `<option value="${esc(p.name)}">`).join("")}</datalist><button class="btn" id="fosign">Make an offer</button></div>
          ${m.signed.length ? `<div class="mini actions">${m.signed.map((x, i) => `<div>${T.who(x.p, `${x.sg.years}y, ${money(x.sg.salary)} to start · ${x.ok ? esc(x.tool.tool) : `<span class="down">Can't afford: best tool is ${esc(x.best.tool)} (${money(x.best.max)})</span>`}`)}<span class="v"><button class="btn sm ghost" data-unsign="${i}">Undo</button></span></div>`).join("")}</div>` : ""}</div>
        <div class="card"><h3>5 · Waive and extend</h3>
          <div class="tools"><select class="field grow" id="fowaive" aria-label="Waive a player">${m.roster.filter((r) => r.p.team === k && !st.resign[r.p.key]).map((r) => `<option value="${esc(r.p.key)}">${esc(r.p.name)} (${money(r.now)})</option>`).join("")}</select><button class="btn" id="fowbtn">Waive</button></div>
          ${st.waive.length ? `<p class="sm">Waived: ${st.waive.map((key, i) => `${esc((T.everyone().find((p) => p.key === key) || {}).name || key)} <button class="btn sm ghost" data-unwaive="${i}">Undo</button>`).join(" ")}</p>` : ""}
          <p class="xs mute">Waiving keeps the full salary on your books as dead money (stretch provision not modeled).</p>
          ${exts.length ? `<h3 style="margin-top:14px;font-size:16px">Extension candidates (deal ends after ${esc(N)})</h3><div class="mini actions">${exts.map((r) => `<div>${T.who(r.p, `${st.ext[r.p.key] ? `Extended: ${money(st.ext[r.p.key].salary)}/yr from ${E.nextSeason(N)}` : `fair value ${money(scaleNext(E.fairSalary(r.p, S.players)))}`}`)}<span class="v">${st.ext[r.p.key] ? `<button class="btn sm ghost" data-unext="${esc(r.p.key)}">Undo</button>` : `<button class="btn sm" data-ext="${esc(r.p.key)}">Extend</button>`}</span></div>`).join("")}</div>` : ""}</div>
      </div>
      <div class="s5" style="position:sticky;top:110px;display:grid;gap:16px">
        <div class="card"><div class="kick"><h3>${esc(T.teamName(k))} · ${esc(N)}</h3>${m.pos.level >= 3 ? `<span class="tag down">${m.pos.label}</span>` : `<span class="tag">${m.pos.label}</span>`}</div>
          ${T.capBar(m.payroll, R2)}
          <div class="kpis"><div class="kpi"><span>Payroll</span><b>${money(m.payroll)}</b><i>${money(R2.tax - m.payroll)} vs tax</i></div>
            <div class="kpi"><span>Team TVI</span><b>${f1(m.tvi)}</b><i>was ${f1(E.teamTVI(T.rosterBase(k)))}</i></div>
            <div class="kpi"><span>Tax bill</span><b>${money(m.bill)}</b><i>estimate</i></div>
            <div class="kpi"><span>Roster</span><b>${m.roster.length}</b><i>${E.nextSeason(N)}: ${money(m.later)}</i></div></div>
          ${m.notes.length ? `<ul class="clean sm warn">${m.notes.map((n) => `<li>${esc(n)}</li>`).join("")}</ul>` : `<p class="sm up" style="margin-bottom:0">No rule problems.</p>`}
          <div class="btns"><button class="btn pri" id="foshare">Share my offseason</button><button class="btn" id="fosave">Save</button><button class="btn ghost" id="foreset">Start over</button></div></div>
        <div class="card"><h3>${esc(N)} roster</h3><div class="scroll"><table><tbody>${m.roster.map((r) => `<tr><td class="l name">${T.pLink(r.p)}<span class="xs mute" style="display:block">${esc(r.how)}</span></td><td class="tvi">${r.p.tvi == null ? "—" : f1(r.p.tvi)}</td><td>${money(r.now)}</td></tr>`).join("")}
          ${m.dead.filter((d) => d.now).map((d) => `<tr><td class="l mute">${esc(d.name)}<span class="xs" style="display:block">${d.waived ? "Waived (dead money)" : "Dead money"}</span></td><td></td><td class="mute">${money(d.now)}</td></tr>`).join("")}
          <tr class="total"><td class="l">Total</td><td></td><td>${money(m.payroll)}</td></tr></tbody></table></div></div>
        ${saved.length ? `<div class="card"><h3>Saved offseasons</h3><div class="mini">${saved.map((s, i) => `<div><span><b>${esc(T.teamName(s.state.team))}</b><span class="xs mute" style="display:block">${esc(s.when)} · ${money(s.payroll)} · TVI ${f1(s.tvi)}</span></span><span class="v"><button class="btn sm" data-foload="${i}">Load</button></span></div>`).join("")}</div></div>` : ""}
      </div>
    </div></div></section>`;
  },
  after() {
    if (!T.hasPayroll() || !S.R2) return;
    const st = foLoad(), k = st.team, save = () => { T.store.set("fo", st); T.rerender(); };
    $("#foteam").onchange = (e) => { T.store.set("fo", FO_DEF(e.target.value)); T.rerender(); };
    const app = $("#app");
    app.onclick = (e) => {
      const t = e.target.closest("button"); if (!t) return;
      const d = t.dataset;
      if (d.opt) { st.opts[d.opt] = d.v; save(); }
      else if (d.resign) contractDialog(d.resign, true, (sal, yrs) => { st.resign[d.resign] = { salary: sal, years: yrs }; save(); });
      else if (d.unresign) { delete st.resign[d.unresign]; save(); }
      else if (d.untrade != null) { st.trades.splice(+d.untrade, 1); save(); }
      else if (d.unsign != null) { st.sign.splice(+d.unsign, 1); save(); }
      else if (d.unwaive != null) { st.waive.splice(+d.unwaive, 1); save(); }
      else if (d.ext) contractDialog(d.ext, true, (sal, yrs) => { st.ext[d.ext] = { salary: sal, years: yrs }; save(); }, "Extension (starts " + E.nextSeason(S.next) + ")");
      else if (d.unext) { delete st.ext[d.unext]; save(); }
      else if (d.foload != null) { const s = T.store.get("fosaved", [])[+d.foload]; if (s) { T.store.set("fo", s.state); T.rerender(); } }
    };
    $("#fosign").onclick = () => { const v = $("#fofa").value.trim().toLowerCase(); const p = faPool().find((x) => x.name.toLowerCase() === v) || faPool().find((x) => v && x.name.toLowerCase().includes(v)); if (!p) { T.toast("Pick someone from the free-agent pool"); return; } if (st.sign.some((s) => s.key === p.key)) { T.toast("Already signed"); return; } contractDialog(p.key, false, (sal, yrs) => { st.sign.push({ key: p.key, salary: sal, years: yrs }); save(); }); };
    $("#fowbtn").onclick = () => { const key = $("#fowaive").value; if (key && !st.waive.includes(key)) { st.waive.push(key); save(); } };
    $("#fotrade").onclick = () => foTradeDialog(st, $("#fopartner").value, save);
    $("#foreset").onclick = () => { T.store.set("fo", FO_DEF(k)); T.rerender(); };
    $("#fosave").onclick = () => { const m = foModel(st); const l = T.store.get("fosaved", []); l.unshift({ when: new Date().toLocaleString(), state: JSON.parse(JSON.stringify(st)), payroll: m.payroll, tvi: m.tvi }); T.store.set("fosaved", l.slice(0, 10)); T.toast("Offseason saved"); T.rerender(); };
    $("#foshare").onclick = () => {
      const m = foModel(st), before = E.teamTVI(T.rosterBase(k));
      const moves = [].concat(m.signed.filter((x) => x.ok).map((x) => `Signed ${x.p.name}`), Object.keys(st.resign).map((key) => `Re-signed ${(T.everyone().find((p) => p.key === key) || {}).name}`), st.trades.map((tr) => `Traded with ${T.teamAbbr(tr.partner)}`), st.waive.map((key) => `Waived ${(T.everyone().find((p) => p.key === key) || {}).name}`)).filter(Boolean);
      T.shareDialog("Share your offseason", "big", { title: `My ${T.teamName(k)} ${S.next} offseason`, value: `TVI ${f1(m.tvi)}`, color: T.teamColor(k), lines: [`Team TVI ${sgn(m.tvi - before)} · payroll ${money(m.payroll)} · ${m.pos.label}`, moves.slice(0, 3).join(" · ") || "Ran it back"], foot: `TVI Hoops Front Office · ${S.next} projected rules` },
        `I ran the ${T.teamName(k)} ${S.next} offseason 🧠\n\n${moves.slice(0, 4).join("\n") || "Ran it back."}\n\nTeam TVI ${f1(before)} → ${f1(m.tvi)}. Payroll ${money(m.payroll)}.\n\nBetter GM than me? 👇`, "tvi-offseason.png", T.shareLink("fo", st));
    };
  },
};

function contractDialog(key, own, done, title) {
  const p = T.everyone().find((x) => x.key === key); if (!p) return;
  const R2 = S.R2, f = scaleNext(E.fairSalary(p, S.players)), maxS = E.maxSalary(R2, 10);
  const start = Math.round(Math.min(maxS, Math.max(R2.minSalary, f || p.salary || R2.minSalary)) / 1e5) * 1e5;
  T.openDialog(`<h3>${esc(title || (own ? "Re-sign" : "Offer"))}: ${esc(p.name)}</h3>
    <p class="sm mute">TVI ${p.tvi == null ? "—" : f1(p.tvi)} · age ${p.age ?? "—"} · fair value ${money(f)} (${esc(S.next)} dollars)</p>
    <label class="lab">First-year salary <b id="cdv">${money(start)}</b><input type="range" id="cds" min="${R2.minSalary}" max="${maxS}" step="100000" value="${start}"></label>
    <label class="lab" style="margin-top:10px">Years<select class="field" id="cdy">${[1, 2, 3, 4, 5].map((y) => `<option${y === 3 ? " selected" : ""}>${y}</option>`).join("")}</select></label>
    <p class="sm" id="cdinfo"></p><div class="btns"><button class="btn pri" id="cdok">Confirm</button></div>`);
  const upd = () => { const s = +$("#cds").value, y = +$("#cdy").value; $("#cdv").textContent = money(s); const sch = E.contractSchedule(s, y, own ? 8 : 5); const r = f ? f / s : null; $("#cdinfo").innerHTML = `Total ${money(sch.reduce((a, b) => a + b, 0))} · ${r == null ? "" : r >= 1.1 ? `<span class="up">Bargain</span>` : r >= 0.9 ? "Fair" : `<span class="down">Overpay</span>`}`; };
  $("#cds").oninput = upd; $("#cdy").oninput = upd; upd();
  $("#cdok").onclick = () => { done(+$("#cds").value, +$("#cdy").value); T.closeDialog(); };
}
function foTradeDialog(st, partner, save) {
  const k = st.team, m = foModel(st), R2 = S.R2;
  const mine = m.roster.filter((r) => r.p.team === k && r.now > 0), theirs = T.rosterBase(partner).filter((p) => nextAmt(p) > 0);
  T.openDialog(`<h3>Trade with ${esc(T.teamName(partner))}</h3><p class="sm mute">${esc(S.next)} salaries · projected matching rules</p>
    <div class="g2"><div><b class="sm">You send</b>${mine.map((r) => `<label class="sm" style="display:flex;gap:8px;padding:6px 0;border-bottom:1px solid var(--line)"><input type="checkbox" data-o="${esc(r.p.key)}"> <span style="flex:1">${esc(r.p.name)}</span><span>${money(r.now)}</span></label>`).join("")}</div>
    <div><b class="sm">You get</b>${theirs.map((p) => `<label class="sm" style="display:flex;gap:8px;padding:6px 0;border-bottom:1px solid var(--line)"><input type="checkbox" data-i="${esc(p.key)}"> <span style="flex:1">${esc(p.name)}</span><span>${money(nextAmt(p))}</span></label>`).join("")}</div></div>
    <p id="ftres" class="sm"></p><div class="btns"><button class="btn pri" id="ftok" disabled>Make the trade</button></div>`);
  const check = () => {
    const outs = $$("[data-o]:checked").map((c) => c.dataset.o), ins = $$("[data-i]:checked").map((c) => c.dataset.i);
    const P = (key, amt) => { const p = T.everyone().find((x) => x.key === key); return { ...p, salary: amt }; };
    const outP = outs.map((key) => P(key, (mine.find((r) => r.p.key === key) || {}).now || 0)), inP = ins.map((key) => P(key, nextAmt(T.everyone().find((x) => x.key === key))));
    const pay = { [k]: m.payroll, [partner]: T.payrollOf(partner, S.next) };
    const ev = E.evaluateTrade({ sides: [{ team: k, out: outP, in: inP }, { team: partner, out: inP, in: outP }] }, { R: R2, payroll: pay });
    const probs = ev.sides.flatMap((s) => s.problems.map((x) => `${T.teamAbbr(s.team)}: ${x}`)).concat(ev.overall.problems);
    $("#ftres").innerHTML = (outs.length || ins.length) ? (probs.length ? `<span class="down">${probs.map(esc).join("<br>")}</span>` : `<span class="up">Salaries work.</span> You send ${money(ev.sides[0].outSal)}, get ${money(ev.sides[0].inSal)}.`) : "";
    $("#ftok").disabled = !(outs.length || ins.length) || probs.length > 0;
    return { outs, ins };
  };
  $("#dlgBody").onchange = check;
  $("#ftok").onclick = () => { const { outs, ins } = check(); st.trades.push({ partner, out: outs, in: ins }); T.closeDialog(); save(); };
}

// ================================================================== FREE AGENCY
const FA_STATE = { pos: "", type: "", q: "", minTvi: 0, sel: null };
V.freeagency = {
  title: () => "Free Agency",
  render() {
    if (!T.hasPayroll() || !S.R2) return `<section class="band"><div class="wrap"><h1>Free Agency</h1><div class="notice">Free agency needs contracts.csv, which the daily update publishes.</div></div></section>`;
    const st = FA_STATE, R2 = S.R2, year = +S.season.slice(0, 4) + 1;
    const pool = faPool();
    return `<section class="band"><div class="wrap">
    <p class="crumbs"><a href="#home">Home</a> / Free Agency</p><h1>${year} Free Agency</h1>
    <p class="lede">Everyone whose deal is up after ${esc(S.season)}, plus players and teams holding ${esc(S.next)} options. Build a contract and see who could pay it.</p>
    <div class="kpis" style="margin:16px 0"><div class="kpi"><span>Free agents</span><b>${pool.filter((p) => p.faType === "Free agent").length}</b></div><div class="kpi"><span>Player options</span><b>${pool.filter((p) => p.faType === "Player option").length}</b></div><div class="kpi"><span>Team options</span><b>${pool.filter((p) => p.faType === "Team option").length}</b></div><div class="kpi"><span>${esc(S.next)} cap</span><b>${money(R2.cap)}</b><i>projected</i></div></div>
    <div class="g12" style="align-items:start">
      <div class="s7"><div class="tools"><input id="faq" type="search" placeholder="Search" aria-label="Search" value="${esc(st.q)}">
        <select id="fapos" aria-label="Position"><option value="">All positions</option>${["PG", "SG", "SF", "PF", "C"].map((p) => `<option${st.pos === p ? " selected" : ""}>${p}</option>`).join("")}</select>
        <select id="fatype" aria-label="Type"><option value="">All types</option>${["Free agent", "Player option", "Team option"].map((p) => `<option${st.type === p ? " selected" : ""}>${p}</option>`).join("")}</select></div>
        <div class="tbl scroll"><table class="stack"><thead><tr><th class="l">Player</th><th class="l">Team</th><th>Age</th><th>TVI</th><th>${esc(S.season)}</th><th>Fair ${esc(S.next)}</th><th class="l">Status</th></tr></thead><tbody id="fabody"></tbody></table></div>
        <p class="xs mute">Restricted vs. unrestricted status isn't tracked. Fair value = salary at the player's TVI value percentile, scaled to the ${esc(S.next)} cap.</p></div>
      <div class="s5" style="position:sticky;top:110px" id="fapanel"></div>
    </div></div></section>`;
  },
  after() {
    if (!T.hasPayroll() || !S.R2) return;
    const st = FA_STATE, R2 = S.R2;
    const draw = () => {
      const q = st.q.toLowerCase();
      const rows = faPool().filter((p) => (!q || p.name.toLowerCase().includes(q)) && (!st.pos || p.pos === st.pos) && (!st.type || p.faType === st.type));
      $("#fabody").innerHTML = rows.slice(0, 120).map((p) => `<tr data-fa="${esc(p.key)}" style="cursor:pointer${st.sel === p.key ? ";background:rgba(79,124,255,.12)" : ""}"><td class="l name"><a href="${T.pHref(p)}">${esc(p.name)}</a></td><td class="l">${T.teamAbbr(p.team)}</td><td>${p.age ?? "—"}</td><td class="tvi">${p.tvi == null ? "—" : f1(p.tvi)}</td><td>${money(p.salary)}</td><td>${p.tvi == null ? "—" : money(scaleNext(E.fairSalary(p, S.players)))}</td><td class="l">${p.faType === "Free agent" ? `<span class="tag">Free agent</span>` : p.faType === "Player option" ? `<span class="tag lead">Player opt.</span>` : `<span class="tag warn">Team opt.</span>`}</td></tr>`).join("") || `<tr><td colspan="7" class="empty">No one matches.</td></tr>`;
    };
    const panel = () => {
      const p = st.sel && T.everyone().find((x) => x.key === st.sel);
      if (!p) { $("#fapanel").innerHTML = `<div class="card"><h3>Contract builder</h3><p class="mute">Tap a player to build an offer, check its value and see which teams could sign him.</p></div>`; return; }
      const f = scaleNext(E.fairSalary(p, S.players)), maxS = E.maxSalary(R2, 10);
      const start = Math.round(Math.min(maxS, Math.max(R2.minSalary, f || p.salary || R2.minSalary)) / 1e5) * 1e5;
      $("#fapanel").innerHTML = `<div class="card"><div class="kick"><h3>${esc(p.name)}</h3>${T.tierTag(p)}</div>
        <p class="sm mute" style="margin-top:-6px">${esc(T.teamName(p.team))} · ${esc(p.pos || "—")} · age ${p.age ?? "—"} · TVI ${p.tvi == null ? "—" : f1(p.tvi)} · fair value <b>${money(f)}</b></p>
        <label class="lab">First-year salary <b id="fbv">${money(start)}</b><input type="range" id="fbs" min="${R2.minSalary}" max="${maxS}" step="100000" value="${start}"></label>
        <div class="g2" style="gap:10px;margin-top:8px"><label class="lab">Years<select class="field" id="fby">${[1, 2, 3, 4, 5].map((y) => `<option${y === 3 ? " selected" : ""}>${y}</option>`).join("")}</select></label>
          <label class="lab">Raises<select class="field" id="fbr"><option value="5">5% (other team)</option><option value="8">8% (own team, Bird)</option><option value="0">Flat</option></select></label></div>
        <div id="fbout" style="margin-top:12px"></div></div>`;
      const upd = () => {
        const sal = +$("#fbs").value, yrs = +$("#fby").value, raise = +$("#fbr").value;
        $("#fbv").textContent = money(sal);
        const sch = E.contractSchedule(sal, yrs, raise), tot = sch.reduce((a, b) => a + b, 0), ratio = f ? f / sal : null;
        const ageNote = p.age >= 31 && yrs >= 3 ? `<p class="xs warn">He's ${p.age}. Value usually drops in the back years of a long deal.</p>` : "";
        const levels = [0.5, 0.75, 1, 1.25, 1.5].map((x) => f * x).filter((v) => v >= R2.minSalary && v <= maxS);
        const teams = T.teamList().map((t) => {
          const pay = T.everyone().filter((x) => x.team === t && x.contract).reduce((a, x) => a + E.seasonAmount(x.contract, S.next), 0) + (S.dead[t] || []).reduce((a, c) => a + E.seasonAmount(c, S.next), 0) - (p.team === t ? 0 : 0);
          const tools = E.signingTools(pay, R2, { own: t === p.team }), tool = tools.find((x) => x.max >= sal);
          return { t, pay, tool };
        }).filter((x) => x.tool).sort((a, b) => a.pay - b.pay);
        $("#fbout").innerHTML = `<div class="kpis"><div class="kpi"><span>Total</span><b>${money(tot)}</b><i>${yrs} years</i></div><div class="kpi"><span>Value</span><b class="${ratio == null ? "" : ratio >= 1.1 ? "up" : ratio < 0.9 ? "down" : ""}">${ratio == null ? "—" : ratio >= 1.1 ? "Bargain" : ratio >= 0.9 ? "Fair" : "Overpay"}</b><i>${ratio == null ? "" : `${Math.round(ratio * 100)}% of fair`}</i></div></div>
          <p class="xs mute" style="margin:8px 0">By year: ${sch.map((v, i) => `${esc(seasonsAfter(S.next, yrs)[i])} ${money(v)}`).join(" · ")}</p>${ageNote}
          ${levels.length ? `<h3 style="font-size:15px;margin:12px 0 6px">Efficiency at other prices</h3>${T.hbars(levels.map((v) => ({ label: `<span class="n">${money(v)}</span>`, value: f / v, display: f / v >= 1.1 ? `<span class="up">Bargain</span>` : f / v >= 0.9 ? "Fair" : `<span class="down">Overpay</span>`, color: f / v >= 1.1 ? "var(--up)" : f / v >= 0.9 ? "var(--lead)" : "var(--down)" })), { max: 2 })}` : ""}
          <h3 style="font-size:15px;margin:14px 0 6px">Who could sign him at ${money(sal)}</h3>
          <div class="mini" style="max-height:260px;overflow:auto">${teams.map((x) => `<div><span><b><i class="chip" style="background:${T.teamColor(x.t)}"></i>${esc(T.teamName(x.t))}</b><span class="xs mute" style="display:block">${esc(x.tool.tool)} · ${money(x.pay)} committed</span></span><span class="v">${money(x.tool.max === Infinity ? sal : x.tool.max)}</span></div>`).join("") || `<p class="mute">Nobody, under the projected rules. Try a lower number.</p>`}</div>
          <p class="xs mute">Hypothetical. Uses projected ${esc(S.next)} rules and each team's committed ${esc(S.next)} salary with options picked up. Cap holds aren't modeled.</p>
          <div class="btns"><button class="btn sm" id="fbfo">Sign him in Front Office</button></div>`;
        $("#fbfo").onclick = () => { const fo = T.store.get("fo", null) || { team: teams[0] ? teams[0].t : "NYK" }; const st2 = Object.assign({ opts: {}, resign: {}, sign: [], waive: [], ext: {}, trades: [] }, fo); if (st2.team === p.team) st2.resign[p.key] = { salary: sal, years: yrs }; else st2.sign.push({ key: p.key, salary: sal, years: yrs }); T.store.set("fo", st2); location.hash = "frontoffice"; };
      };
      $("#fbs").oninput = upd; $("#fby").oninput = upd; $("#fbr").oninput = upd;
      if (p.team) $("#fbr").value = "5";
      upd();
    };
    $("#faq").oninput = (e) => { st.q = e.target.value; draw(); };
    $("#fapos").oninput = (e) => { st.pos = e.target.value; draw(); };
    $("#fatype").oninput = (e) => { st.type = e.target.value; draw(); };
    $("#fabody").onclick = (e) => { if (e.target.closest("a")) return; const tr = e.target.closest("[data-fa]"); if (!tr) return; st.sel = tr.dataset.fa; draw(); panel(); };
    if (!st.sel) { const first = faPool()[0]; if (first) st.sel = first.key; }
    draw(); panel();
  },
};
T.tradeObj = tradeObj; T.foModel = foModel; T.faPool = faPool;
}
