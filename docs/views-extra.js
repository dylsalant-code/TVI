/* Community hub, TVI Market, Cap Challenge. */
{
const T = window.TVI, { E, S, V, $, $$, esc, money, f1, sgn, lastName } = T;
const ago = (iso) => { const s = (Date.now() - new Date(iso).getTime()) / 1000; return s < 60 ? "just now" : s < 3600 ? Math.floor(s / 60) + "m ago" : s < 86400 ? Math.floor(s / 3600) + "h ago" : Math.floor(s / 86400) + "d ago"; };
const KIND = { debate: "Debate", trade: "Trade", ranking: "Fan top 10" };

// ------------------------------------------------------------------ daily debate (built from data)
function dailyDebate() {
  const rnd = T.seeded("debate-" + T.today()), P = S.players, top = P.slice().sort((a, b) => b.tvi - a.tvi);
  const qs = [];
  qs.push({ q: "Who finishes the season #1 in TVI?", o: top.slice(0, 4).map((p) => p.name) });
  const value = P.filter((p) => p.salary && p.tvi >= 65).sort((a, b) => b.contractPct - a.contractPct);
  if (value.length >= 4) qs.push({ q: "Best contract in the NBA right now?", o: value.slice(0, 4).map((p) => p.name) });
  const over = P.filter((p) => p.salary >= 35e6).sort((a, b) => a.contractPct - b.contractPct);
  if (over.length >= 4) qs.push({ q: "Which max-money player is the worst value?", o: over.slice(0, 4).map((p) => p.name) });
  const ris = P.filter((p) => p.d7 != null && p.tvi >= 50).sort((a, b) => b.d7 - a.d7)[0];
  if (ris) qs.push({ q: `${ris.name} is up ${sgn(ris.d7)} TVI this week. Real or fluke?`, o: ["Real, he's that guy", "Fluke, he'll cool off"] });
  const young = T.teamList().map((k) => { const y = P.filter((p) => p.team === k && p.age != null && p.age <= 24).sort((a, b) => b.tvi - a.tvi).slice(0, 3); return { k, s: y.length === 3 ? y.reduce((a, p) => a + p.tvi, 0) : 0 }; }).sort((a, b) => b.s - a.s);
  qs.push({ q: "Best young core in the league?", o: young.slice(0, 4).map((t) => T.teamName(t.k)) });
  if (T.league) { const fo = T.league().slice().sort((a, b) => a.foRank - b.foRank); qs.push({ q: "Smartest front office in the NBA?", o: fo.slice(0, 4).map((r) => T.teamName(r.k)) }); }
  ["PG", "C", "SF"].forEach((pos) => { const t2 = P.filter((p) => p.pos === pos).sort((a, b) => b.tvi - a.tvi).slice(0, 2); if (t2.length === 2) qs.push({ q: `${t2[0].name} or ${t2[1].name}?`, o: t2.map((p) => p.name) }); });
  return qs[Math.floor(rnd() * qs.length)];
}

// ------------------------------------------------------------------ composer
function authBox(after) {
  const c = S.comm, me = c.me();
  if (c.mode === "live" && !me) return `<h3>Sign in to post</h3><p class="sm mute">We'll email you a one-tap sign-in link. No password.</p>
    <div class="tools"><input class="field grow" type="email" id="aemail" placeholder="you@email.com" aria-label="Email" autocomplete="email"><button class="btn pri" id="asend">Send link</button></div><p id="amsg" class="sm"></p>`;
  if (!me || !me.handle) return `<h3>Pick a handle</h3><p class="sm mute">${c.mode === "preview" ? "Preview mode: posts save on this device until the community goes live." : "This is the name other fans see."}</p>
    <div class="tools"><input class="field grow" id="ahandle" placeholder="hoopsbrain_23" aria-label="Handle" maxlength="20"><button class="btn pri" id="asave">Save</button></div><p id="amsg" class="sm"></p>`;
  return "";
}
function bindAuth(after) {
  const send = $("#asend"); if (send) send.onclick = async () => { try { await S.comm.signIn($("#aemail").value.trim()); $("#amsg").innerHTML = `<span class="up">Check your email for the link.</span>`; } catch (e) { $("#amsg").innerHTML = `<span class="down">${esc(e.message)}</span>`; } };
  const sv = $("#asave"); if (sv) sv.onclick = async () => { try { await S.comm.setHandle($("#ahandle").value.trim()); after && after(); } catch (e) { $("#amsg").innerHTML = `<span class="down">${esc(e.message)}</span>`; } };
}
function composeThread(kind, preset = {}) {
  const me = S.comm.me();
  if (!me || !me.handle) { T.openDialog(authBox()); bindAuth(() => composeThread(kind, preset)); return; }
  const opts = preset.options || ["", ""];
  T.openDialog(`<h3>${kind === "trade" ? "Post this trade" : kind === "ranking" ? "Your top 10" : "Start a debate"}</h3>
    <label class="lab">Title<input class="field" id="ctitle" maxlength="140" value="${esc(preset.title || "")}" placeholder="${kind === "ranking" ? "My top 10 right now" : "Ask the league something"}"></label>
    ${kind === "ranking" ? `<p class="sm mute" style="margin:10px 0 4px">Pick 10 players in order.</p><datalist id="cpl">${S.players.map((p) => `<option value="${esc(p.name)}">`).join("")}</datalist>
      <div class="g2" style="gap:6px">${Array.from({ length: 10 }, (_, i) => `<input class="field" list="cpl" data-rk="${i}" placeholder="${i + 1}." aria-label="Rank ${i + 1}">`).join("")}</div>` : ""}
    <label class="lab" style="margin-top:10px">${kind === "ranking" ? "Why (optional)" : "Details (optional)"}<textarea class="field" id="cbody" maxlength="2000">${esc(preset.body || "")}</textarea></label>
    ${kind !== "ranking" ? `<p class="sm mute" style="margin:10px 0 4px">Poll options (optional, up to 4)</p><div class="g2" style="gap:6px">${[0, 1, 2, 3].map((i) => `<input class="field" data-po="${i}" maxlength="80" value="${esc(opts[i] || "")}" placeholder="Option ${i + 1}">`).join("")}</div>` : ""}
    <p id="cmsg" class="sm"></p><div class="btns"><button class="btn pri" id="cpost">Post</button></div>`);
  $("#cpost").onclick = async () => {
    const title = $("#ctitle").value.trim(), body = $("#cbody").value.trim();
    let payload = preset.payload || {}, options = [];
    if (kind === "ranking") {
      const names = $$("[data-rk]").map((i) => i.value.trim()).filter(Boolean);
      const ps = names.map((n) => S.players.find((p) => p.name.toLowerCase() === n.toLowerCase())).filter(Boolean);
      if (ps.length < 10 || new Set(ps.map((p) => p.key)).size < 10) { $("#cmsg").innerHTML = `<span class="down">Pick 10 different players from the list.</span>`; return; }
      payload = { ranking: ps.map((p) => p.key) };
    } else options = $$("[data-po]").map((i) => i.value.trim()).filter(Boolean);
    if (title.length < 4) { $("#cmsg").innerHTML = `<span class="down">Give it a title (4+ characters).</span>`; return; }
    try { const id = await S.comm.createThread({ kind, title, body, payload, options }); T.closeDialog(); location.hash = "thread-" + id; }
    catch (e) { $("#cmsg").innerHTML = `<span class="down">${esc(e.message)}</span>`; }
  };
}
T.composeThread = composeThread;

// fan consensus: Borda count across all fan top-10s
function consensus(rows) {
  const pts = {};
  rows.filter((r) => r.kind === "ranking" && r.payload && Array.isArray(r.payload.ranking)).forEach((r) => r.payload.ranking.forEach((key, i) => (pts[key] = (pts[key] || 0) + (10 - i))));
  return Object.entries(pts).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([key, v]) => ({ p: S.byKey[key], v })).filter((x) => x.p);
}

const CM = { tab: "trending" };
V.community = {
  title: () => "Community",
  render() {
    const c = S.comm, me = c.me(), d = dailyDebate();
    return `<section class="band"><div class="wrap">
    <div class="head"><div><p class="crumbs"><a href="#home">Home</a> / Community</p><h1>Community</h1><p class="mute" style="margin-bottom:0">Debates, polls, trade takes and fan rankings. Keep it about basketball.</p></div>
      <div class="btns" style="margin:0"><button class="btn pri" data-new="debate">Start a debate</button><button class="btn" data-new="ranking">Post your top 10</button><a class="btn" href="#trade">Post a trade</a></div></div>
    ${c.mode === "preview" ? `<div class="notice" style="margin-bottom:16px"><b>Preview mode.</b> Posts and votes save on this device only. To open the community to everyone, the site owner adds Supabase keys (see Data &amp; sources).</div>` : ""}
    <div class="g12" style="align-items:start">
      <div class="s8"><div class="seg" role="group" aria-label="Feed">${[["trending", "Trending"], ["new", "New"], ["debate", "Debates"], ["trade", "Trade board"], ["ranking", "Fan top 10s"]].map(([k, l]) => `<button data-ctab="${k}" aria-pressed="${CM.tab === k}">${l}</button>`).join("")}</div>
        <div class="card" style="margin-top:12px" id="feed"><p class="mute">Loading…</p></div></div>
      <div class="s4" style="display:grid;gap:16px">
        <div class="card"><div class="kick"><h3>Daily debate</h3><span class="xs mute">${esc(T.today())}</span></div><p style="font-weight:650;margin-top:0">${esc(d.q)}</p>
          <div class="poll" id="dpoll">${d.o.map((o, i) => `<button class="popt" data-dv="${i}"><span>${esc(o)}</span><b></b></button>`).join("")}</div>
          <div class="btns"><button class="btn sm" id="dpost">Open it up for replies</button><a class="btn sm" href="${T.xIntent(d.q + "\n\nVote 👇 #NBA")}" target="_blank" rel="noopener">Ask on X</a></div></div>
        <div class="card"><h3>Fan consensus top 10</h3><div id="cons"><p class="mute">Loading…</p></div></div>
        ${me && me.handle ? `<div class="card"><h3>Signed in</h3><p class="sm">@${esc(me.handle)}${me.is_admin && c.mode === "live" ? ` <span class="tag lead">Admin</span>` : ""}</p>${c.mode === "live" ? `<button class="btn sm" id="signout">Sign out</button>` : ""}</div>` : `<div class="card" id="authbox">${authBox()}</div>`}
        ${me && me.is_admin && c.mode === "live" ? `<div class="card"><h3>Moderation</h3><div id="mod"><p class="mute">Loading reports…</p></div></div>` : ""}
      </div></div></div></section>`;
  },
  after() {
    const c = S.comm, d = dailyDebate();
    bindAuth(() => T.rerender());
    $$("[data-new]").forEach((b) => (b.onclick = () => composeThread(b.dataset.new)));
    $$("[data-ctab]").forEach((b) => (b.onclick = () => { CM.tab = b.dataset.ctab; $$("[data-ctab]").forEach((x) => x.setAttribute("aria-pressed", x === b)); loadFeed(); }));
    const so = $("#signout"); if (so) so.onclick = async () => { await c.signOut(); T.rerender(); };
    // daily poll: votes kept per device, so everyone can play even before the community is live
    const key = "daily-" + T.today(), votes = T.store.get(key, null);
    const showDaily = (v) => { $$("#dpoll .popt").forEach((b) => { const mine = v === +b.dataset.dv; b.setAttribute("aria-pressed", mine); b.querySelector("b").textContent = v == null ? "" : mine ? "Your pick" : ""; }); };
    showDaily(votes);
    $$("#dpoll .popt").forEach((b) => (b.onclick = () => { T.store.set(key, +b.dataset.dv); showDaily(+b.dataset.dv); T.toast("Vote saved. Open it up for replies to see what everyone thinks."); }));
    $("#dpost").onclick = () => composeThread("debate", { title: d.q, options: d.o, payload: { daily: T.today() } });
    let all = [];
    const loadFeed = async () => {
      const box = $("#feed"); if (!box) return;
      try {
        all = await c.feed({});
        let rows = all;
        if (["debate", "trade", "ranking"].includes(CM.tab)) rows = all.filter((r) => r.kind === CM.tab);
        if (CM.tab === "trending") rows = rows.map((r) => { const hrs = (Date.now() - new Date(r.created_at).getTime()) / 36e5; return { ...r, hot: ((r.score || 0) + 0.5 * (r.comment_count || 0) + 0.3 * (r.poll_count || 0) + 1) / Math.pow(hrs + 2, 1.3) }; }).sort((a, b) => b.hot - a.hot);
        box.innerHTML = rows.length ? rows.map((r) => `<div class="thread"><div class="vote"><button data-up="${esc(r.id)}" aria-label="Upvote">▲</button><b>${r.score || 0}</b><button data-down="${esc(r.id)}" aria-label="Downvote">▼</button></div>
          <div><h3 style="font-size:18px;margin:0 0 4px"><a href="#thread-${esc(r.id)}">${esc(r.title)}</a></h3>
          <p class="xs mute" style="margin:0"><span class="tag">${KIND[r.kind] || esc(r.kind)}</span> @${esc(r.handle)} · ${ago(r.created_at)} · ${r.comment_count || 0} replies${r.poll_count ? ` · ${r.poll_count} votes` : ""}</p>
          ${r.body ? `<p class="sm" style="margin:6px 0 0;color:var(--ink2)">${esc(r.body.slice(0, 220))}${r.body.length > 220 ? "…" : ""}</p>` : ""}</div></div>`).join("")
          : `<div class="empty"><p>Nothing here yet.</p><button class="btn pri" data-new2="debate">Be the first to post</button></div>`;
        const b2 = box.querySelector("[data-new2]"); if (b2) b2.onclick = () => composeThread("debate");
        const cons = consensus(all);
        $("#cons").innerHTML = cons.length ? `<div class="mini">${cons.map((x, i) => `<a href="${T.pHref(x.p)}">${T.who(x.p, `#${i + 1} fans · #${x.p.rank} TVI`)}<span class="v">${x.v}</span></a>`).join("")}</div><p class="xs mute">Points: 10 for a #1 pick down to 1 for #10.</p>` : `<p class="mute">No fan top 10s yet.</p><button class="btn sm" data-new3="ranking">Post yours</button>`;
        const b3 = $("[data-new3]"); if (b3) b3.onclick = () => composeThread("ranking");
      } catch (e) { box.innerHTML = `<p class="down">Couldn't load the feed: ${esc(e.message)}</p>`; }
    };
    $("#feed").onclick = async (e) => {
      const u = e.target.closest("[data-up]"), dn = e.target.closest("[data-down]");
      if (!u && !dn) return;
      try { await c.voteThread((u || dn).dataset.up || (u || dn).dataset.down, u ? 1 : -1); loadFeed(); } catch (err) { T.toast(err.message); }
    };
    loadFeed();
    const mod = $("#mod");
    if (mod) c.reports().then((rs) => {
      mod.innerHTML = rs.length ? `<div class="mini">${rs.map((r) => `<div><span class="sm"><b>${esc(r.target_type)}</b> ${esc(r.reason || "no reason")}<span class="xs mute" style="display:block">${ago(r.created_at)}</span></span><span class="v"><button class="btn sm" data-hide="${esc(r.target_type)}|${esc(r.target_id)}">Hide</button> <button class="btn sm ghost" data-delt="${esc(r.target_type)}|${esc(r.target_id)}">Delete</button></span></div>`).join("")}</div>` : `<p class="mute">No reports.</p>`;
      mod.onclick = async (e) => { const h = e.target.closest("[data-hide]"), dl = e.target.closest("[data-delt]"); try { if (h) { const [t, id] = h.dataset.hide.split("|"); await c.setHidden(t, id, true); T.toast("Hidden"); } if (dl) { const [t, id] = dl.dataset.delt.split("|"); await c.remove(t, id); T.toast("Deleted"); } } catch (err) { T.toast(err.message); } };
    }).catch(() => (mod.innerHTML = `<p class="mute">Couldn't load reports.</p>`));
  },
};

V.thread = {
  title: () => "Community",
  render() { return `<section class="band"><div class="wrap" style="max-width:860px"><p class="crumbs"><a href="#community">Community</a></p><div id="th"><p class="mute">Loading…</p></div></div></section>`; },
  after(id) {
    const c = S.comm;
    const draw = async () => {
      let d; try { d = await c.thread(id); } catch (e) { $("#th").innerHTML = `<p class="down">${esc(e.message)}</p>`; return; }
      if (!d) { $("#th").innerHTML = `<h1>Post not found</h1><p class="mute">It may have been removed.</p>`; return; }
      const t = d.thread, me = c.me(), total = d.options.reduce((a, o) => a + (o.votes || 0), 0);
      const pl = t.payload || {};
      const extra = t.kind === "trade" && pl.summary ? `<div class="g2" style="margin:12px 0">${pl.summary.map((s) => `<div class="card" style="border-top:3px solid ${T.teamColor(s.team)};padding:14px"><b>${esc(T.teamName(s.team))} get</b><ul class="clean sm">${(s.gets || []).map((g) => `<li>${esc(g)}</li>`).join("") || "<li>Nothing</li>"}</ul></div>`).join("")}</div><button class="btn sm" id="loadtrade">Open in Trade Machine</button>`
        : t.kind === "ranking" && Array.isArray(pl.ranking) ? `<ol style="margin:12px 0">${pl.ranking.map((key) => { const p = S.byKey[key]; return p ? `<li style="margin:4px 0"><a href="${T.pHref(p)}">${esc(p.name)}</a> <span class="mute sm">TVI #${p.rank}</span></li>` : ""; }).join("")}</ol>` : "";
      $("#th").innerHTML = `<div class="thread" style="border:0"><div class="vote"><button id="vup" aria-pressed="${d.myVote === 1}" aria-label="Upvote">▲</button><b>${t.score || 0}</b><button id="vdn" aria-pressed="${d.myVote === -1}" aria-label="Downvote">▼</button></div>
        <div><h1 style="font-size:clamp(28px,4vw,40px)">${esc(t.title)}</h1><p class="sm mute"><span class="tag">${KIND[t.kind] || esc(t.kind)}</span> @${esc(t.handle)} · ${ago(t.created_at)}</p>
        ${t.body ? `<p style="white-space:pre-wrap">${esc(t.body)}</p>` : ""}${extra}
        ${d.options.length ? `<div class="poll">${d.options.map((o) => { const pct = total ? Math.round((100 * (o.votes || 0)) / total) : 0, mine = d.myPoll === o.id; return `<button class="popt" data-opt="${esc(o.id)}" aria-pressed="${mine}">${d.myPoll ? `<i style="width:${pct}%"></i>` : ""}<span>${esc(o.label)}${mine ? " ✓" : ""}</span><b>${d.myPoll ? pct + "%" : ""}</b></button>`; }).join("")}<p class="xs mute">${total} vote${total === 1 ? "" : "s"}${d.myPoll ? "" : " · vote to see results"}</p></div>` : ""}
        <div class="btns"><a class="btn sm" href="${T.xIntent(t.title + " 👇", T.CFG.SITE_URL + "#thread-" + t.id)}" target="_blank" rel="noopener">Share on X</a><button class="btn sm ghost" data-report="thread|${esc(t.id)}">Report</button>${me && (me.is_admin || me.id === t.author) ? `<button class="btn sm ghost" data-del="thread|${esc(t.id)}">Delete</button>` : ""}</div></div></div>
        <div class="card" style="margin-top:16px"><h3>${d.comments.length} repl${d.comments.length === 1 ? "y" : "ies"}</h3>
          ${d.comments.map((cm) => `<div class="comment"><p class="xs mute" style="margin:0">@${esc(cm.handle)} · ${ago(cm.created_at)} <button class="btn sm ghost" style="min-height:26px;padding:0 6px" data-report="comment|${esc(cm.id)}">Report</button>${me && (me.is_admin || me.id === cm.author) ? `<button class="btn sm ghost" style="min-height:26px;padding:0 6px" data-del="comment|${esc(cm.id)}">Delete</button>` : ""}</p><p style="margin:4px 0 0;white-space:pre-wrap">${esc(cm.body)}</p></div>`).join("")}
          ${me && me.handle ? `<label class="lab" style="margin-top:12px">Your reply<textarea class="field" id="rbody" maxlength="1000"></textarea></label><div class="btns"><button class="btn pri" id="rsend">Reply</button></div><p id="rmsg" class="sm"></p>` : `<div style="margin-top:12px" id="authbox">${authBox()}</div>`}</div>`;
      bindAuth(draw);
      const vote = async (v) => { try { await c.voteThread(t.id, v); draw(); } catch (e) { T.toast(e.message); } };
      $("#vup").onclick = () => vote(1); $("#vdn").onclick = () => vote(-1);
      $$("[data-opt]").forEach((b) => (b.onclick = async () => { try { await c.votePoll(t.id, b.dataset.opt); draw(); } catch (e) { T.toast(e.message); } }));
      $$("[data-report]").forEach((b) => (b.onclick = async () => { const [ty, rid] = b.dataset.report.split("|"); try { await c.report(ty, rid, "Reported from site"); T.toast("Reported. Thanks."); } catch (e) { T.toast(e.message); } }));
      $$("[data-del]").forEach((b) => (b.onclick = async () => { const [ty, rid] = b.dataset.del.split("|"); try { await c.remove(ty, rid); if (ty === "thread") location.hash = "community"; else draw(); } catch (e) { T.toast(e.message); } }));
      const lt = $("#loadtrade"); if (lt) lt.onclick = () => { if (pl.trade) { S.trade = pl.trade; T.store.set("trade", S.trade); location.hash = "trade"; } };
      const rs = $("#rsend"); if (rs) rs.onclick = async () => { const body = $("#rbody").value.trim(); if (!body) return; try { await c.comment(t.id, body); draw(); } catch (e) { $("#rmsg").innerHTML = `<span class="down">${esc(e.message)}</span>`; } };
    };
    draw();
  },
};

// ------------------------------------------------------------------ TVI Market
const MK = { win: "d7" };
V.market = {
  title: () => "TVI Market",
  render() {
    const watch = T.store.get("watch", []);
    const highs = S.players.filter((p) => p.range && S.hist[p.key] && S.hist[p.key].length > 10 && p.tvi >= p.range.hi - 0.05 && p.tvi >= 50).sort((a, b) => b.tvi - a.tvi).slice(0, 8);
    return `<section class="band"><div class="wrap">
    <p class="crumbs"><a href="#home">Home</a> / TVI Market</p><h1>TVI Market</h1><p class="lede">Player value, traded like a stock. Just for fun: no money, no betting, no prizes.</p>
    <div class="g12" style="margin-top:6px">
      <div class="card s8"><div class="kick"><h3>TVI 100 index</h3><span class="xs mute">Average TVI of the top 100 players each day</span></div><div class="fig h220" id="midx"><svg></svg></div></div>
      <div class="card s4"><h3>At season highs</h3>${highs.length ? `<div class="mini">${highs.map((p) => `<a href="${T.pHref(p)}">${T.who(p, `${T.teamAbbr(p.team)} · high ${f1(p.range.hi)}`)}<span class="v">${f1(p.tvi)}</span></a>`).join("")}</div>` : `<p class="mute">Nobody is at a season high today.</p>`}</div>
    </div>
    <div class="head" style="margin-top:26px"><h2>Movers</h2><div class="seg" role="group" aria-label="Window">${[["d1", "1 day"], ["d7", "7 days"], ["d30", "30 days"]].map(([k, l]) => `<button data-win="${k}" aria-pressed="${MK.win === k}">${l}</button>`).join("")}</div></div>
    <div class="g2" id="movers"></div>
    <div class="card" style="margin-top:18px"><div class="kick"><h3>Your watchlist</h3><span class="xs mute">Saved on this device · tracks TVI since you added each player</span></div>
      <div class="tools"><input class="field grow" id="wadd" list="wlist" placeholder="Add a player" aria-label="Add a player"><datalist id="wlist">${S.players.map((p) => `<option value="${esc(p.name)}">`).join("")}</datalist><button class="btn pri" id="wbtn">Add</button></div>
      ${watch.length ? `<div class="tbl scroll"><table class="stack"><thead><tr><th class="l">Player</th><th>Added at</th><th>Now</th><th>Change</th><th class="l">Trend</th><th></th></tr></thead><tbody>${watch.map((w, i) => { const p = S.byKey[w.key]; if (!p) return ""; const ch = p.tvi - w.at; return `<tr><td class="l name">${T.pLink(p)}</td><td>${f1(w.at)} <span class="xs mute">${esc(w.on)}</span></td><td class="tvi">${f1(p.tvi)}</td><td class="${ch >= 0 ? "up" : "down"}">${sgn(ch)}</td><td class="l">${T.spark((S.hist[p.key] || []).filter((x) => x[0] >= w.on))}</td><td><button class="btn sm ghost" data-wrm="${i}">Remove</button></td></tr>`; }).join("")}</tbody></table></div>
        <p class="sm">Watchlist change: <b class="${watch.reduce((a, w) => a + ((S.byKey[w.key] || {}).tvi - w.at || 0), 0) >= 0 ? "up" : "down"}">${sgn(watch.reduce((a, w) => a + (((S.byKey[w.key] || {}).tvi ?? w.at) - w.at), 0))}</b> TVI total</p>` : `<p class="mute">Add players you think are about to pop.</p>`}</div>
    </div></section>`;
  },
  after() {
    const dates = Array.from(new Set(Object.values(S.hist).flatMap((h) => h.map((x) => x[0])))).sort();
    const idx = dates.map((d) => { const v = Object.values(S.hist).map((h) => (h.find((x) => x[0] === d) || [])[1]).filter((x) => x != null).sort((a, b) => b - a).slice(0, 100); return [d, v.length ? v.reduce((a, b) => a + b, 0) / v.length : null]; }).filter((x) => x[1] != null);
    T.lineChart($("#midx"), [{ data: idx, color: "var(--lead2)" }]);
    const drawMovers = () => {
      const k = MK.win, rows = S.players.filter((p) => p[k] != null && p.tvi >= 40);
      const up = rows.slice().sort((a, b) => b[k] - a[k]).slice(0, 10), dn = rows.slice().sort((a, b) => a[k] - b[k]).slice(0, 10);
      const tbl = (arr, title) => `<div class="card"><h3>${title}</h3><div class="mini">${arr.map((p) => `<a href="${T.pHref(p)}">${T.who(p, `${T.teamAbbr(p.team)} · TVI ${f1(p.tvi)}`)}<span class="v" style="display:flex;gap:12px;align-items:center">${T.spark((S.hist[p.key] || []).slice(-31), 90, 26)}<span class="${p[k] >= 0 ? "up" : "down"}">${sgn(p[k])}</span></span></a>`).join("")}</div></div>`;
      $("#movers").innerHTML = tbl(up, "Gainers") + tbl(dn, "Losers");
    };
    $$("[data-win]").forEach((b) => (b.onclick = () => { MK.win = b.dataset.win; $$("[data-win]").forEach((x) => x.setAttribute("aria-pressed", x === b)); drawMovers(); }));
    drawMovers();
    $("#wbtn").onclick = () => { const v = $("#wadd").value.trim().toLowerCase(); const p = S.players.find((x) => x.name.toLowerCase() === v) || S.players.find((x) => v && x.name.toLowerCase().includes(v)); if (!p) { T.toast("Pick a player from the list"); return; } const w = T.store.get("watch", []); if (!w.some((x) => x.key === p.key)) { w.push({ key: p.key, at: p.tvi, on: T.today() }); T.store.set("watch", w); } T.rerender(); };
    $$("[data-wrm]").forEach((b) => (b.onclick = () => { const w = T.store.get("watch", []); w.splice(+b.dataset.wrm, 1); T.store.set("watch", w); T.rerender(); }));
  },
};

// ------------------------------------------------------------------ Cap Challenge
const POS = ["PG", "SG", "SF", "PF", "C"];
function challenge() {
  const rnd = T.seeded("cap-" + T.today());
  const budget = (60 + Math.floor(rnd() * 11) * 5) * 1e6; // $60M–$110M
  const pool = Object.fromEntries(POS.map((pos) => [pos, S.players.filter((p) => p.pos === pos && p.salary > 0).sort((a, b) => b.tvi - a.tvi)]));
  return { budget, pool };
}
function optimal(budget, pool) { // knapsack over positions, $0.1M units
  const U = 1e5, B = Math.floor(budget / U);
  let dp = new Map([[0, { s: 0, pick: [] }]]);
  for (const pos of POS) {
    const next = new Map();
    for (const [used, st] of dp) for (const p of pool[pos]) {
      const u = used + Math.ceil(p.salary / U); if (u > B) continue;
      const s = st.s + p.tvi, cur = next.get(u);
      if (!cur || cur.s < s) next.set(u, { s, pick: st.pick.concat(p) });
    }
    // keep only states that beat every cheaper state
    const keys = Array.from(next.keys()).sort((a, b) => a - b); let best = -1; dp = new Map();
    for (const k of keys) { const v = next.get(k); if (v.s > best) { best = v.s; dp.set(k, v); } }
  }
  let out = null; for (const v of dp.values()) if (!out || v.s > out.s) out = v;
  return out;
}
V.challenge = {
  title: () => "Cap Challenge",
  render() {
    const { budget, pool } = challenge(), pick = T.store.get("ch-" + T.today(), {});
    return `<section class="band"><div class="wrap">
    <p class="crumbs"><a href="#home">Home</a> / Cap Challenge</p><h1>Cap Challenge</h1>
    <p class="lede">Build the best starting five you can for <b style="color:var(--ink)">${money(budget)}</b> or less. One player per position. Score = total TVI. New budget every day.</p>
    <div class="g12" style="align-items:start">
      <div class="card s7">${POS.map((pos) => `<label class="lab" style="margin:10px 0">${pos}<select class="field" data-slot="${pos}"><option value="">Pick a ${pos}</option>${pool[pos].map((p) => `<option value="${esc(p.key)}"${pick[pos] === p.key ? " selected" : ""}>${esc(p.name)} · ${f1(p.tvi)} · ${money(p.salary)}</option>`).join("")}</select></label>`).join("")}</div>
      <div class="s5" style="position:sticky;top:110px"><div class="card"><h3>Your five</h3><div id="chsum"></div></div></div>
    </div></div></section>`;
  },
  after() {
    const { budget, pool } = challenge(), key = "ch-" + T.today(), pick = T.store.get(key, {});
    const draw = () => {
      const ps = POS.map((pos) => pool[pos].find((p) => p.key === pick[pos])).filter(Boolean);
      const cost = ps.reduce((a, p) => a + p.salary, 0), score = ps.reduce((a, p) => a + p.tvi, 0), over = cost > budget;
      const done = ps.length === 5 && !over;
      let res = "";
      if (done) {
        const opt = optimal(budget, pool), pct = opt ? (100 * score) / opt.s : 100;
        res = `<div class="status ${pct >= 99.9 ? "valid" : pct >= 90 ? "unverified" : "invalid"}" style="margin-top:12px">${pct >= 99.9 ? "Perfect lineup" : `${pct.toFixed(1)}% of the best possible`}</div>
          <details style="margin-top:10px"><summary class="sm">Show the best possible five (${f1(opt.s)})</summary><div class="mini">${opt.pick.map((p) => `<a href="${T.pHref(p)}">${T.who(p, `${p.pos} · ${money(p.salary)}`)}<span class="v">${f1(p.tvi)}</span></a>`).join("")}</div></details>
          <div class="btns"><button class="btn pri" id="chshare">Share my score</button></div>`;
        T.store.set(key, pick);
        res += `<p class="xs mute">Your pick is saved for today.</p>`;
        setTimeout(() => { const b = $("#chshare"); if (b) b.onclick = () => T.shareDialog("Share your lineup", "list", { title: `Cap Challenge: ${f1(score)} TVI`, subtitle: `${T.today()} · budget ${money(budget)} · spent ${money(cost)} · ${pct.toFixed(1)}% of perfect`, rows: ps.map((p) => ({ label: p.name, sub: `${p.pos} · ${money(p.salary)}`, value: f1(p.tvi), color: T.teamColor(p.team) })) },
          `Today's TVI Cap Challenge (${money(budget)}):\n\n${ps.map((p) => `${p.pos} ${p.name}`).join("\n")}\n\n${f1(score)} TVI, ${pct.toFixed(1)}% of perfect. Beat it 👇`, "tvi-cap-challenge.png", T.CFG.SITE_URL + "#challenge"); }, 0);
      }
      $("#chsum").innerHTML = `${ps.length ? `<div class="mini">${ps.map((p) => `<div>${T.who(p, `${p.pos} · ${money(p.salary)}`)}<span class="v">${f1(p.tvi)}</span></div>`).join("")}</div>` : `<p class="mute">Pick a player at each spot.</p>`}
        <div class="kpis" style="margin-top:12px"><div class="kpi"><span>Spent</span><b class="${over ? "down" : ""}">${money(cost)}</b><i>of ${money(budget)}</i></div><div class="kpi"><span>Score</span><b>${f1(score)}</b><i>${ps.length}/5 picked</i></div></div>
        ${over ? `<p class="down sm">Over budget by ${money(cost - budget)}.</p>` : ""}${res}`;
    };
    $$("[data-slot]").forEach((s) => (s.onchange = () => { pick[s.dataset.slot] = s.value; T.store.set(key, pick); draw(); }));
    draw();
  },
};
T.optimalFive = optimal;
}
