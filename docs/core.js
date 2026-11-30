/* TVI Hoops core: data, league model, shared UI, charts, share cards, router. */
{
const E = window.TVIE, CFG = window.TVI_CONFIG || {};
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const money = E.money;
const f1 = (v) => (v == null || !Number.isFinite(+v) ? "—" : Number(v).toFixed(1));
const sgn = (v, d = 1) => (v == null || !Number.isFinite(v) ? "—" : (v > 0 ? "+" : v < 0 ? "−" : "±") + Math.abs(v).toFixed(d));
const lastName = (n) => { const w = String(n).split(" ").filter((x) => !/^(jr\.?|sr\.?|ii|iii|iv)$/i.test(x)); return w[w.length - 1] || n; };
const initials = (n) => { const w = String(n).split(" ").filter((x) => !/^(jr\.?|sr\.?|ii|iii|iv)$/i.test(x)); return ((w[0] || "")[0] || "") + ((w.length > 1 ? w[w.length - 1][0] : "") || ""); };
const store = {
  get(k, d) { try { const v = localStorage.getItem("tvih-" + k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem("tvih-" + k, JSON.stringify(v)); } catch {} },
};
const b64e = (o) => btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const b64d = (s) => { try { return JSON.parse(decodeURIComponent(escape(atob(s.replace(/-/g, "+").replace(/_/g, "/"))))); } catch { return null; } };

const S = {
  players: [], byKey: {}, bySlug: {}, hist: {}, contracts: null, people: {}, meta: {}, R: null, R2: null,
  season: "2026-27", next: "2027-28", payroll: {}, comm: null,
  compare: store.get("compare", []),
  trade: store.get("trade", { teams: ["NYK", "BOS"], moves: {}, picks: [] }),
};

// ================================================================ data
async function getText(path) { const r = await fetch(path, { cache: "no-cache" }); if (!r.ok) throw new Error(path + " (" + r.status + ")"); return r.text(); }
async function load(override) {
  const [latest, history, meta, contracts] = override || await Promise.all([
    getText("data/tvi_latest.csv"), getText("data/tvi_history.csv").catch(() => ""),
    getText("data/meta.json").catch(() => "{}"), getText("data/contracts.csv").catch(() => ""),
  ]);
  S.meta = JSON.parse(meta || "{}");
  S.season = S.meta.season || "2026-27"; S.next = E.nextSeason(S.season);
  S.R = E.RULES[S.season] || E.RULES["2026-27"]; S.R2 = E.RULES[S.next] || null;
  S.players = E.buildPlayers(E.parseCSV(latest));
  S.byKey = {}; S.bySlug = {};
  S.players.forEach((p) => { S.bySlug[p.slug] = p; S.byKey[p.key] = p; });
  const hrows = history ? E.parseCSV(history) : [];
  S.hist = E.buildHistory(hrows);
  const lastTeam = {}; hrows.forEach((r) => { const k = E.teamKey(r.Team); if (k) lastTeam[E.normName(r.Player)] = k; });
  S.players.forEach((p) => {
    p.d1 = E.delta(S.hist[p.key], 1); p.d7 = E.delta(S.hist[p.key], 7); p.d30 = E.delta(S.hist[p.key], 30);
    p.range = E.histRange(S.hist[p.key]);
    if (!p.team && lastTeam[p.key]) { p.team = lastTeam[p.key]; p.teamGuess = true; }
  });
  buildLeague(contracts ? E.buildContracts(E.parseCSV(contracts), S.season) : null);
}

function buildLeague(c) {
  S.contracts = c && c.list.length > 100 ? c : null;
  S.people = {}; S.payroll = {}; S.dead = {};
  S.players.forEach((p) => (S.people[p.key] = p));
  if (!S.contracts) return;
  const rowsByKey = {};
  S.contracts.list.forEach((r) => (rowsByKey[r.key] = rowsByKey[r.key] || []).push(r));
  Object.entries(rowsByKey).forEach(([key, rows]) => {
    const p = S.byKey[key];
    let active = p ? rows.find((r) => r.team === p.team) || null : rows.length === 1 ? rows[0] : rows.reduce((a, b) => ((b.current || 0) > (a.current || 0) ? b : a));
    if (p && !active && rows.length === 1 && !p.team) active = rows[0];
    rows.forEach((r) => {
      if (r === active) return;
      r.dead = true; (S.dead[r.team] = S.dead[r.team] || []).push(r);
    });
    if (!active) return;
    if (p) { p.contract = active; if (p.salary == null) p.salary = active.current; }
    else S.people[key] = { name: active.name, key, slug: E.slug(active.name), team: active.team, salary: active.current, tvi: null, untracked: true, contract: active, stats: {} };
  });
  S.contracts.list.forEach((r) => { if (r.current) S.payroll[r.team] = (S.payroll[r.team] || 0) + r.current; });
}

const everyone = () => Object.values(S.people);
function rosterBase(team) {
  return everyone().filter((p) => p.team === team && (!p.untracked || p.salary != null))
    .sort((a, b) => (b.tvi ?? -1) - (a.tvi ?? -1) || (b.salary || 0) - (a.salary || 0));
}
const payrollOf = (team, season) => {
  if (!S.contracts) return null;
  if (!season || season === S.season) return S.payroll[team] || 0;
  return S.contracts.list.filter((r) => r.team === team).reduce((a, r) => a + E.seasonAmount(r, season), 0);
};
const hasPayroll = () => !!S.contracts;

// ================================================================ team + player helpers
const teamName = (k) => (E.TEAMS[k] ? E.TEAMS[k][1] : "Unknown team");
const teamAbbr = (k) => (E.TEAMS[k] ? E.TEAMS[k][0] : "—");
const teamColor = (k) => (E.TEAMS[k] ? E.TEAMS[k][2] : "#5b6170");
const teamList = () => Object.keys(E.TEAMS).sort((a, b) => teamName(a).localeCompare(teamName(b)));
const teamHref = (k) => "#team-" + teamAbbr(k).toLowerCase();
const avatar = (p, cls = "") => `<span class="av ${cls}" style="--c:${teamColor(p.team)}" aria-hidden="true">${esc(initials(p.name))}</span>`;
const pHref = (p) => "#player-" + p.slug;
const pLink = (p) => `<a href="${pHref(p)}">${esc(p.name)}</a>`;
const who = (p, sub) => `<span class="who">${avatar(p)}<span><b>${esc(p.name)}</b><i>${sub == null ? `${teamAbbr(p.team)}${p.pos ? " · " + esc(p.pos) : ""}` : sub}</i></span></span>`;
const tierTag = (p) => (p.tvi == null ? `<span class="tag">Not TVI-qualified</span>` : `<span class="tag">${esc(p.tier)}</span>`);
const contractTag = (p) => p.contractPct == null || p.salary == null ? `<span class="tag">No salary</span>`
  : p.contractPct >= 3 ? `<span class="tag up">Outplaying deal</span>` : p.contractPct <= -3 ? `<span class="tag down">Overpaid</span>` : `<span class="tag">Fair deal</span>`;
const moveHTML = (d) => (d == null ? `<span class="mute">—</span>` : `<span class="${d > 0 ? "up" : d < 0 ? "down" : "mute"}">${sgn(d)}</span>`);
const optTag = (o) => (o === "PO" ? `<span class="tag lead">Player opt.</span>` : o === "TO" ? `<span class="tag warn">Team opt.</span>` : o === "ETO" ? `<span class="tag">Early term.</span>` : o ? `<span class="tag">${esc(o)}</span>` : "");
const dataDate = () => { const d = S.meta.updated ? new Date(S.meta.updated + "T12:00:00") : null; return d ? d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "—"; };
const capColor = (lvl) => (lvl >= 4 ? "var(--down)" : lvl === 3 ? "#ff8a4c" : lvl === 2 ? "var(--warn)" : lvl === 1 ? "var(--lead)" : "var(--up)");
const posTag = (pos) => `<span class="tag">${esc(pos)}</span>`;
function seeded(seed) { let h = 2166136261; for (const ch of String(seed)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return () => ((h = Math.imul(h ^ (h >>> 15), 2246822507), h = Math.imul(h ^ (h >>> 13), 3266489909), (h ^= h >>> 16) >>> 0) / 4294967296); }
const today = () => (S.meta.updated || new Date().toISOString().slice(0, 10));

function capBar(payroll, R = S.R) {
  const max = Math.max(R.apron2 * 1.12, payroll || 0);
  const at = (v) => ((v / max) * 100).toFixed(2) + "%";
  const pos = E.capPosition(payroll, R);
  return `<div class="capbar" role="img" aria-label="Payroll ${money(payroll)}: ${pos.label}"><i style="width:${at(payroll || 0)};background:${capColor(pos.level)}"></i>
    <u style="left:${at(R.cap)}" data-l="Cap"></u><u class="lo" style="left:${at(R.tax)}" data-l="Tax"></u>
    <u style="left:${at(R.apron1)}" data-l="1st apron"></u><u class="lo" style="left:${at(R.apron2)}" data-l="2nd apron"></u></div><p class="xs mute capkey">Lines, left to right: cap ${money(R.cap)}, tax ${money(R.tax)}, 1st apron ${money(R.apron1)}, 2nd apron ${money(R.apron2)}</p>`;
}
function hbars(rows, opts = {}) { // rows: [{label(html), value, display, color, mark}]
  const max = opts.max || Math.max(1, ...rows.map((r) => Math.abs(r.value || 0)));
  return `<div class="hbars">${rows.map((r) => `<div class="hb">${r.label}<span class="t"><i style="width:${Math.max(0, Math.min(100, ((r.value || 0) / max) * 100))}%;--c:${r.color || "var(--lead)"}"></i>${opts.mark ? `<u style="left:${(opts.mark / max) * 100}%"></u>` : ""}</span><b>${r.display}</b></div>`).join("")}</div>`;
}

// ================================================================ charts
function observe(el, draw) { if (!el) return; const ro = new ResizeObserver(() => { if (el.isConnected) draw(el.clientWidth, el.clientHeight); }); ro.observe(el); }

function valueMap(fig, pts, opts = {}) {
  if (!fig) return;
  const svg = fig.querySelector("svg"), tip = fig.querySelector(".tip");
  observe(fig, (W, H) => {
    if (!W) return;
    const m = { l: 38, r: 14, t: 12, b: 34 }, small = W < 520;
    const maxS = Math.max(60, Math.ceil(Math.max(...pts.map((p) => p.salary / 1e6), 1) / 10) * 10);
    const x = (s) => m.l + (s / 1e6 / maxS) * (W - m.l - m.r);
    const y = (t) => H - m.b - (t / 100) * (H - m.t - m.b);
    let g = "";
    [0, 25, 50, 75, 100].forEach((t) => { g += `<line x1="${m.l}" x2="${W - m.r}" y1="${y(t)}" y2="${y(t)}" stroke="var(--line)"/><text x="${m.l - 8}" y="${y(t) + 4}" text-anchor="end">${t}</text>`; });
    const step = small ? 20 : 10;
    for (let s = 0; s <= maxS; s += step) g += `<text x="${x(s * 1e6)}" y="${H - m.b + 18}" text-anchor="middle">$${s}M</text>`;
    g += `<text x="${W - m.r}" y="${H - 2}" text-anchor="end">Salary →</text><text x="${m.l + 4}" y="${m.t + 2}" class="lbl2">TVI</text>`;
    const hl = new Set((opts.highlight || []).map((p) => p.key)), label = new Set((opts.label || []).map((p) => p.key));
    const dots = pts.map((p, i) => {
      const c = hl.size ? (hl.has(p.key) ? "var(--lead2)" : "var(--line2)") : p.contractPct >= 3 ? "var(--up)" : p.contractPct <= -3 ? "var(--down)" : "#7c8290";
      const r = hl.has(p.key) ? 7 : label.has(p.key) ? 5.5 : 4.2;
      return `<circle data-i="${i}" cx="${x(p.salary).toFixed(1)}" cy="${y(p.tvi).toFixed(1)}" r="${r}" fill="${c}" fill-opacity="${hl.size && !hl.has(p.key) ? 0.5 : 0.85}" stroke="var(--bg)" stroke-width="1" style="cursor:pointer"/>`;
    });
    // highlighted dots drawn last so they sit on top
    const order = pts.map((p, i) => [hl.has(p.key) ? 1 : 0, i]).sort((a, b) => a[0] - b[0]).map((a) => dots[a[1]]).join("");
    const placed = [];
    const lbls = (small && !hl.size) ? "" : pts.filter((p) => label.has(p.key) || hl.has(p.key)).map((p) => {
      const lx = x(p.salary), ly = y(p.tvi), anchor = lx > W - 150 ? "end" : "start", dx = anchor === "end" ? -10 : 10;
      const txt = lastName(p.name), w = txt.length * 7.2 + 4, x0 = anchor === "end" ? lx + dx - w : lx + dx, box = [x0, ly - 10, x0 + w, ly + 8];
      if (placed.some((b) => box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1])) return "";
      placed.push(box);
      return `<text class="lbl" x="${lx + dx}" y="${ly + 4}" text-anchor="${anchor}">${esc(txt)}</text>`;
    }).join("");
    const fair = opts.fairLine ? (() => { // league median TVI per salary decile
      const sorted = pts.slice().sort((a, b) => a.salary - b.salary), n = sorted.length, seg = [];
      for (let i = 0; i < 10; i++) { const part = sorted.slice(Math.floor((i * n) / 10), Math.floor(((i + 1) * n) / 10)); if (!part.length) continue; const ms = part.reduce((a, p) => a + p.salary, 0) / part.length, mt = part.reduce((a, p) => a + p.tvi, 0) / part.length; seg.push([x(ms), y(mt)]); }
      return `<path d="${seg.map((s, i) => (i ? "L" : "M") + s[0].toFixed(1) + "," + s[1].toFixed(1)).join("")}" fill="none" stroke="var(--ink2)" stroke-dasharray="4 5" stroke-width="1.5" opacity=".6"/>`;
    })() : "";
    svg.innerHTML = g + fair + order + lbls;
    svg.onmousemove = svg.onclick = (ev) => {
      const i = ev.target.dataset && ev.target.dataset.i;
      if (i == null) { if (tip) tip.style.display = "none"; return; }
      const p = pts[+i];
      if (ev.type === "click") { location.hash = "player-" + p.slug; return; }
      if (!tip) return;
      tip.style.display = "block"; tip.style.left = ev.target.getAttribute("cx") + "px"; tip.style.top = ev.target.getAttribute("cy") + "px";
      tip.textContent = `${p.name} · TVI ${f1(p.tvi)} · ${money(p.salary)}`;
    };
    svg.onmouseleave = () => tip && (tip.style.display = "none");
  });
}

function lineChart(fig, seriesList, opts = {}) { // seriesList: [{data:[[date,v]], color, label}]
  if (!fig) return;
  const svg = fig.querySelector("svg");
  observe(fig, (W, H) => {
    const all = seriesList.flatMap((s) => s.data);
    if (!W || !all.length) return;
    const m = { l: 34, r: 12, t: 10, b: 24 };
    const dates = Array.from(new Set(all.map((d) => d[0]))).sort();
    const vals = all.map((d) => d[1]);
    let lo = Math.max(0, Math.floor(Math.min(...vals) / 5) * 5 - 5), hi = Math.min(100, Math.ceil(Math.max(...vals) / 5) * 5 + 5);
    if (hi - lo < 10) { lo = Math.max(0, lo - 5); hi = Math.min(100, hi + 5); }
    const xi = (d) => dates.indexOf(d), x = (i) => m.l + (i / Math.max(1, dates.length - 1)) * (W - m.l - m.r);
    const y = (v) => H - m.b - ((v - lo) / (hi - lo || 1)) * (H - m.t - m.b);
    let g = "";
    const step = (hi - lo) / 4;
    for (let k = 0; k <= 4; k++) { const v = lo + step * k; g += `<line x1="${m.l}" x2="${W - m.r}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${m.l - 6}" y="${y(v) + 4}" text-anchor="end">${Math.round(v)}</text>`; }
    const fmt = (d) => new Date(d + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" });
    g += `<text x="${m.l}" y="${H - 4}">${fmt(dates[0])}</text><text x="${W - m.r}" y="${H - 4}" text-anchor="end">${fmt(dates[dates.length - 1])}</text>`;
    seriesList.forEach((s, j) => {
      const d = s.data.map((pt, i) => `${i ? "L" : "M"}${x(xi(pt[0])).toFixed(1)},${y(pt[1]).toFixed(1)}`).join("");
      if (seriesList.length === 1) g += `<path d="${d}L${x(xi(s.data[s.data.length - 1][0]))},${H - m.b}L${x(xi(s.data[0][0]))},${H - m.b}Z" fill="${s.color}" fill-opacity=".12"/>`;
      g += `<path d="${d}" fill="none" stroke="${s.color}" stroke-width="2.4" stroke-linejoin="round"/>`;
      const last = s.data[s.data.length - 1];
      g += `<circle cx="${x(xi(last[0]))}" cy="${y(last[1])}" r="4" fill="${s.color}"/>`;
    });
    svg.innerHTML = g;
  });
}
function spark(data, w = 110, h = 30, color) {
  if (!data || data.length < 2) return "";
  const v = data.map((d) => d[1]), lo = Math.min(...v), hi = Math.max(...v), r = hi - lo || 1;
  const c = color || (v[v.length - 1] >= v[0] ? "var(--up)" : "var(--down)");
  const d = v.map((val, i) => `${i ? "L" : "M"}${((i / (v.length - 1)) * (w - 2) + 1).toFixed(1)},${(h - 2 - ((val - lo) / r) * (h - 4)).toFixed(1)}`).join("");
  return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true" style="display:block"><path d="${d}" fill="none" stroke="${c}" stroke-width="1.8"/></svg>`;
}

const CMP_COLORS = ["#5b88ff", "#ff6b57", "#2fd39a", "#f2b440"];
function radar(fig, players) {
  if (!fig) return;
  const svg = fig.querySelector("svg");
  observe(fig, (W, H) => {
    if (!W) return;
    const cx = W / 2, cy = H / 2 + 4, r = Math.min(W / 2 - 70, H / 2 - 34), n = E.PILLARS.length;
    const pt = (i, v) => { const a = -Math.PI / 2 + (i * 2 * Math.PI) / n; return [cx + Math.cos(a) * r * v / 100, cy + Math.sin(a) * r * v / 100]; };
    let g = "";
    [25, 50, 75, 100].forEach((v) => { g += `<polygon points="${E.PILLARS.map((_, i) => pt(i, v).join(",")).join(" ")}" fill="none" stroke="var(--line)"/>`; });
    const short = { production: "Production", efficiency: "Efficiency", availability: "Availability", playoffs: "Playoffs", market: "Market" };
    E.PILLARS.forEach(([k], i) => {
      const [x, y] = pt(i, 100), [lx, ly] = pt(i, 118);
      g += `<line x1="${cx}" y1="${cy}" x2="${x}" y2="${y}" stroke="var(--line)"/>`;
      g += `<text x="${lx}" y="${ly + 4}" text-anchor="${Math.abs(lx - cx) < 8 ? "middle" : lx > cx ? "start" : "end"}" class="lbl">${short[k]}</text>`;
    });
    players.forEach((p, j) => {
      g += `<polygon points="${E.PILLARS.map(([k], i) => pt(i, p[k] || 0).join(",")).join(" ")}" fill="${CMP_COLORS[j]}" fill-opacity=".13" stroke="${CMP_COLORS[j]}" stroke-width="2.2"/>`;
    });
    svg.innerHTML = g;
  });
}
function commitChart(fig, seasons, totals, R, R2) { // vertical bars with cap/tax lines for known seasons
  if (!fig) return;
  const svg = fig.querySelector("svg");
  observe(fig, (W, H) => {
    if (!W) return;
    const m = { l: 44, r: 10, t: 14, b: 26 }, max = Math.max(R.apron2 * 1.1, ...totals) || 1;
    const bw = (W - m.l - m.r) / seasons.length;
    const y = (v) => H - m.b - (v / max) * (H - m.t - m.b);
    let g = "";
    [0, 50e6, 100e6, 150e6, 200e6, 250e6].filter((v) => v <= max).forEach((v) => { g += `<line x1="${m.l}" x2="${W - m.r}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${m.l - 6}" y="${y(v) + 4}" text-anchor="end">${v ? "$" + v / 1e6 + "M" : "0"}</text>`; });
    seasons.forEach((s, i) => {
      const x0 = m.l + i * bw + bw * 0.18, w = bw * 0.64, rules = s === R.season ? R : R2 && s === R2.season ? R2 : null;
      const lvl = rules ? E.capPosition(totals[i], rules).level : 0;
      g += `<rect x="${x0}" y="${y(totals[i])}" width="${w}" height="${Math.max(0, H - m.b - y(totals[i]))}" rx="5" fill="${rules ? capColor(lvl) : "var(--line2)"}" opacity="${rules ? 0.9 : 0.8}"/>`;
      g += `<text x="${x0 + w / 2}" y="${H - 8}" text-anchor="middle">${s}</text>`;
      g += `<text x="${x0 + w / 2}" y="${y(totals[i]) - 6}" text-anchor="middle" class="lbl">${totals[i] ? "$" + Math.round(totals[i] / 1e6) + "M" : ""}</text>`;
      if (rules) [["cap", "Cap"], ["tax", "Tax"]].forEach(([k, l]) => { g += `<line x1="${x0 - 6}" x2="${x0 + w + 6}" y1="${y(rules[k])}" y2="${y(rules[k])}" stroke="var(--ink)" stroke-opacity=".5" stroke-dasharray="3 3"/>`; });
    });
    svg.innerHTML = g;
  });
}

// ================================================================ share cards (canvas)
async function card(kind, d) {
  try { await document.fonts.ready; } catch {}
  const c = document.createElement("canvas"); c.width = 1200; c.height = 675;
  const x = c.getContext("2d");
  const font = (w, s, st = "") => `${st} ${w} ${s}px Archivo, Arial, sans-serif`;
  const grad = x.createLinearGradient(0, 0, 1200, 675); grad.addColorStop(0, "#0d1016"); grad.addColorStop(1, "#08090b");
  x.fillStyle = grad; x.fillRect(0, 0, 1200, 675);
  const glow = x.createRadialGradient(150, 0, 0, 150, 0, 700); glow.addColorStop(0, hexA(d.color || "#4f7cff", 0.28)); glow.addColorStop(1, "rgba(0,0,0,0)");
  x.fillStyle = glow; x.fillRect(0, 0, 1200, 675);
  x.fillStyle = d.color || "#4f7cff"; x.fillRect(0, 0, 1200, 8);
  // logo
  x.fillStyle = "#4f7cff"; roundRect(x, 60, 44, 34, 34, 9); x.fill();
  x.strokeStyle = "#fff"; x.lineWidth = 3.4; x.lineCap = "round"; x.lineJoin = "round"; x.beginPath(); x.moveTo(67, 66); x.lineTo(73.5, 59); x.lineTo(78.5, 63.5); x.lineTo(87, 54); x.stroke();
  x.fillStyle = "#f4f3ef"; x.font = font(900, 28); x.fillText("TVI HOOPS", 106, 71);
  x.fillStyle = "#8a909b"; x.font = font(600, 22); x.textAlign = "right"; x.fillText("@" + (CFG.X_HANDLE || "TVI_HOOPS"), 1140, 70); x.textAlign = "left";
  const fit = (txt, w, max, min, weight = 900) => { let s = max; x.font = font(weight, s); while (x.measureText(txt).width > w && s > min) { s -= 2; x.font = font(weight, s); } return s; };
  const bar = (x0, y0, w, h, v, col) => { x.fillStyle = "#1d2127"; roundRect(x, x0, y0, w, h, h / 2); x.fill(); x.fillStyle = col; roundRect(x, x0, y0, Math.max(h, (w * Math.max(0, Math.min(100, v))) / 100), h, h / 2); x.fill(); };
  if (kind === "player") {
    const p = d.p;
    fit(p.name, 700, 78, 40); x.fillStyle = "#f4f3ef"; x.fillText(p.name, 60, 175);
    x.fillStyle = "#c8ccd4"; x.font = font(500, 28); x.fillText(`${teamName(p.team)} · ${p.pos || ""} · Age ${p.age ?? "—"} · ${money(p.salary)}`, 60, 222, 720);
    x.textAlign = "right"; x.fillStyle = "#f4f3ef"; x.font = font(900, 168); x.fillText(f1(p.tvi), 1140, 232);
    x.fillStyle = "#8a909b"; x.font = font(650, 25); x.fillText(`TVI · #${p.rank} of ${S.players.length}`, 1140, 274); x.textAlign = "left";
    E.PILLARS.forEach(([k, label], i) => {
      const y0 = 330 + i * 54; x.fillStyle = "#c8ccd4"; x.font = font(600, 24); x.fillText(label, 60, y0 + 21);
      bar(480, y0, 560, 24, p[k] || 0, d.color); x.fillStyle = "#f4f3ef"; x.font = font(800, 26); x.textAlign = "right"; x.fillText(f1(p[k]), 1140, y0 + 22); x.textAlign = "left";
    });
    x.fillStyle = "#8a909b"; x.font = font(500, 21); x.fillText(`${p.tier} · contract ${sgn(p.contractPct)}% · data ${dataDate()}`, 60, 636);
  } else if (kind === "list") {
    fit(d.title, 1080, 58, 34); x.fillStyle = "#f4f3ef"; x.fillText(d.title, 60, 160);
    if (d.subtitle) { x.fillStyle = "#8a909b"; x.font = font(500, 24); x.fillText(d.subtitle, 60, 200, 1080); }
    const rows = d.rows.slice(0, 10), cols = rows.length > 5 ? 2 : 1, perCol = Math.ceil(rows.length / cols), cw = cols === 2 ? 520 : 1080;
    rows.forEach((r, i) => {
      const col = Math.floor(i / perCol), row = i % perCol, x0 = 60 + col * 560, y0 = 250 + row * 72;
      x.fillStyle = r.color || "#4f7cff"; roundRect(x, x0, y0, 8, 52, 4); x.fill();
      x.fillStyle = "#8a909b"; x.font = font(700, 24); x.fillText(String(i + 1), x0 + 22, y0 + 36);
      x.fillStyle = "#f4f3ef"; x.font = font(700, 28); x.fillText(r.label, x0 + 60, y0 + 30, cw - 200);
      if (r.sub) { x.fillStyle = "#8a909b"; x.font = font(500, 19); x.fillText(r.sub, x0 + 60, y0 + 54, cw - 200); }
      x.textAlign = "right"; x.fillStyle = r.valueColor || "#f4f3ef"; x.font = font(850, 32); x.fillText(r.value, x0 + cw, y0 + 38); x.textAlign = "left";
    });
    x.fillStyle = "#8a909b"; x.font = font(500, 21); x.fillText(d.foot || `TVI Hoops · data ${dataDate()}`, 60, 640, 1080);
  } else if (kind === "trade") {
    fit(d.title, 1080, 56, 34); x.fillStyle = "#f4f3ef"; x.fillText(d.title, 60, 158);
    const n = d.sides.length, w = (1080 - (n - 1) * 28) / n;
    d.sides.forEach((s, i) => {
      const x0 = 60 + i * (w + 28);
      x.fillStyle = "#111317"; roundRect(x, x0, 190, w, 380, 18); x.fill();
      x.fillStyle = s.color; roundRect(x, x0, 190, w, 8, 4); x.fill();
      x.fillStyle = "#f4f3ef"; fit(s.name, w - 40, 32, 20, 800); x.fillText(s.name, x0 + 22, 245);
      x.fillStyle = "#8a909b"; x.font = font(700, 18); x.fillText("GETS", x0 + 22, 284);
      x.fillStyle = "#f4f3ef"; x.font = font(600, 25);
      s.gets.slice(0, 5).forEach((gg, j) => x.fillText(gg, x0 + 22, 322 + j * 36, w - 44));
      x.fillStyle = s.delta >= 0 ? "#2fd39a" : "#ff6457"; x.font = font(850, 30); x.fillText(`Team TVI ${sgn(s.delta)}`, x0 + 22, 546, w - 44);
    });
    x.fillStyle = "#8a909b"; x.font = font(500, 21); x.fillText(d.foot, 60, 636, 1080);
  } else if (kind === "compare") {
    fit(d.title, 1080, 52, 30); x.fillStyle = "#f4f3ef"; x.fillText(d.title, 60, 158);
    const ps = d.players, w = (1080 - (ps.length - 1) * 24) / ps.length;
    ps.forEach((p, i) => {
      const x0 = 60 + i * (w + 24);
      x.fillStyle = "#111317"; roundRect(x, x0, 190, w, 400, 18); x.fill();
      x.fillStyle = CMP_COLORS[i]; roundRect(x, x0, 190, w, 8, 4); x.fill();
      x.fillStyle = "#f4f3ef"; fit(p.name, w - 40, 30, 18, 800); x.fillText(p.name, x0 + 20, 240);
      x.fillStyle = "#8a909b"; x.font = font(500, 19); x.fillText(`${teamAbbr(p.team)} · ${money(p.salary)}`, x0 + 20, 270);
      x.fillStyle = "#f4f3ef"; x.font = font(900, 84); x.fillText(f1(p.tvi), x0 + 20, 370);
      x.fillStyle = "#8a909b"; x.font = font(600, 19); x.fillText("TVI", x0 + 20, 398);
      E.PILLARS.forEach(([k], j) => bar(x0 + 20, 425 + j * 30, w - 40, 14, p[k] || 0, CMP_COLORS[i]));
    });
    x.fillStyle = "#8a909b"; x.font = font(500, 21); x.fillText(d.foot || `Bars: production, efficiency, availability, playoffs, market · data ${dataDate()}`, 60, 636, 1080);
  } else if (kind === "big") { // one big statement + number
    fit(d.title, 1080, 64, 34); x.fillStyle = "#f4f3ef"; x.fillText(d.title, 60, 190);
    x.fillStyle = d.color || "#4f7cff"; x.font = font(900, 190); x.fillText(d.value, 60, 420, 1080);
    x.fillStyle = "#c8ccd4"; x.font = font(500, 28); (d.lines || []).forEach((l, i) => x.fillText(l, 60, 490 + i * 40, 1080));
    x.fillStyle = "#8a909b"; x.font = font(500, 21); x.fillText(d.foot || `TVI Hoops · data ${dataDate()}`, 60, 640, 1080);
  }
  return c.toDataURL("image/png");
}
function roundRect(x, a, b, w, h, r) { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); }
function hexA(hex, a) { const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex); return m ? `rgba(${parseInt(m[1], 16)},${parseInt(m[2], 16)},${parseInt(m[3], 16)},${a})` : `rgba(79,124,255,${a})`; }

function shareLink(kind, state) { return (CFG.SITE_URL || location.href.split("#")[0].split("?")[0]) + "?" + kind + "=" + b64e(state); }
function xIntent(text, url) { return "https://twitter.com/intent/tweet?text=" + encodeURIComponent(text) + (url ? "&url=" + encodeURIComponent(url) : ""); }
function shareBlock(img, tweet, file, link) {
  return `<div class="sharebox">${img ? `<img src="${img}" alt="Share card preview"><p class="xs mute" style="margin:8px 0 0">On a phone, press and hold the image to save it, then attach it to your post.</p>` : ""}
  <div class="btns"><a class="btn pri" href="${xIntent(tweet, link)}" target="_blank" rel="noopener">Post on X</a>
  ${img ? `<a class="btn" href="${img}" download="${esc(file)}">Download image</a>` : ""}
  <button class="btn" data-copy="${esc(tweet + (link ? "\n" + link : ""))}">Copy post</button>
  ${link ? `<button class="btn" data-copy="${esc(link)}">Copy link</button>` : ""}</div></div>`;
}
async function shareDialog(title, kind, data, tweet, file, link) {
  openDialog(`<h3>${esc(title)}</h3><p class="mute">Drawing your card…</p>`);
  const img = await card(kind, data);
  openDialog(`<h3>${esc(title)}</h3>${shareBlock(img, tweet, file, link)}`);
}

// ================================================================ dialog, toast, copy
function openDialog(html) { const body = $("#dlgBody"); body.onchange = body.oninput = body.onclick = null; body.innerHTML = html; const d = $("#dlg"); if (!d.open) { if (d.showModal) d.showModal(); else d.setAttribute("open", ""); } }
function closeDialog() { const d = $("#dlg"); if (d.close) d.close(); else d.removeAttribute("open"); }
let toastT; function toast(msg) { const t = $("#toast"); t.textContent = msg; t.style.display = "block"; clearTimeout(toastT); toastT = setTimeout(() => (t.style.display = "none"), 2400); }
document.addEventListener("click", async (ev) => {
  const b = ev.target.closest("[data-copy]"); if (!b) return;
  try { await navigator.clipboard.writeText(b.dataset.copy); toast("Copied"); }
  catch { openDialog(`<h3>Copy this</h3><textarea class="field" readonly>${esc(b.dataset.copy)}</textarea>`); }
});

// ================================================================ navigation, menu, search
const PAGES = [
  ["home", "Home", "Today's board, movers and bargains"], ["rankings", "TVI Rankings", "Every qualified player, sortable"],
  ["players", "Players", "Every player under contract"], ["teams", "Teams", "30 team dashboards and front-office grades"],
  ["trade", "Trade Machine", "Salary matching under the apron rules"], ["caps", "Cap Sheets", "Payrolls, options and future money"],
  ["compare", "Compare", "Up to four players side by side"], ["frontoffice", "Front Office", "Run a team through the 2027 offseason"],
  ["freeagency", "Free Agency", "2027 free agents and a contract builder"], ["contracts", "Contracts", "Best and worst deals in the league"],
  ["community", "Community", "Debates, polls, trade board, fan rankings"], ["market", "TVI Market", "Player values like a stock ticker"],
  ["challenge", "Cap Challenge", "Best starting five under a budget"], ["lab", "TVI Lab", "Change the weights, see a new ranking"],
  ["method", "How TVI works", "The formula, the pillars, the scale"], ["data", "Data & sources", "Freshness, sources and data import"],
];
function buildMenu() {
  $("#drop").innerHTML = PAGES.map(([k, l, d]) => `<a href="#${k}"><b>${l}</b><span>${d}</span></a>`).join("");
  const btn = $("#moreBtn"), drop = $("#drop");
  btn.onclick = (e) => { e.stopPropagation(); const open = !drop.classList.contains("open"); drop.classList.toggle("open", open); btn.setAttribute("aria-expanded", open); };
  document.addEventListener("click", (e) => { if (!e.target.closest("#drop")) { drop.classList.remove("open"); btn.setAttribute("aria-expanded", "false"); } });
  $("#searchBtn").onclick = openSearch;
  document.addEventListener("keydown", (e) => {
    const typing = /input|textarea|select/i.test((document.activeElement || {}).tagName || "");
    if ((e.key === "/" && !typing) || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k")) { e.preventDefault(); openSearch(); }
    if (e.key === "Escape") drop.classList.remove("open");
  });
  $("#dlgClose").onclick = closeDialog;
}
function openSearch() {
  openDialog(`<div class="pal"><input id="palq" type="search" placeholder="Search players, teams, tools…" aria-label="Search" autocomplete="off"><div class="res" id="palres"></div></div>`);
  const q = $("#palq"), res = $("#palres"); let sel = 0, items = [];
  const draw = () => {
    const t = q.value.trim().toLowerCase();
    const ppl = everyone().filter((p) => !t || p.name.toLowerCase().includes(t)).sort((a, b) => (b.tvi ?? -1) - (a.tvi ?? -1)).slice(0, t ? 12 : 6)
      .map((p) => ({ href: pHref(p), html: `${who(p, `${teamAbbr(p.team)} · ${p.tvi == null ? money(p.salary) : "TVI " + f1(p.tvi)}`)}<span class="tag">Player</span>` }));
    const tms = teamList().filter((k) => !t || teamName(k).toLowerCase().includes(t) || teamAbbr(k).toLowerCase() === t).slice(0, t ? 6 : 3)
      .map((k) => ({ href: teamHref(k), html: `<span class="who"><span class="av sm" style="--c:${teamColor(k)}">${teamAbbr(k)}</span><span><b>${esc(teamName(k))}</b></span></span><span class="tag">Team</span>` }));
    const tools = PAGES.filter(([k, l, d]) => !t || (l + " " + d).toLowerCase().includes(t)).slice(0, t ? 6 : 4)
      .map(([k, l, d]) => ({ href: "#" + k, html: `<span><b>${l}</b><span class="xs mute" style="display:block">${d}</span></span><span class="tag lead">Page</span>` }));
    items = ppl.concat(tms, tools); sel = Math.min(sel, Math.max(0, items.length - 1));
    res.innerHTML = items.length ? items.map((it, i) => `<a href="${it.href}" class="${i === sel ? "sel" : ""}">${it.html}</a>`).join("") : `<p class="empty">Nothing matches.</p>`;
  };
  q.oninput = () => { sel = 0; draw(); };
  q.onkeydown = (e) => {
    if (e.key === "ArrowDown") { sel = Math.min(items.length - 1, sel + 1); draw(); e.preventDefault(); }
    if (e.key === "ArrowUp") { sel = Math.max(0, sel - 1); draw(); e.preventDefault(); }
    if (e.key === "Enter" && items[sel]) { location.hash = items[sel].href.slice(1); closeDialog(); }
  };
  res.onclick = (e) => { if (e.target.closest("a")) closeDialog(); };
  draw(); setTimeout(() => q.focus(), 30);
}

function renderTicker() {
  const movers = S.players.filter((p) => p.d7 != null && p.tvi >= 40).sort((a, b) => Math.abs(b.d7) - Math.abs(a.d7)).slice(0, 22);
  const items = movers.map((p) => `<a href="${pHref(p)}"><b>${esc(p.name)}</b>${f1(p.tvi)} ${moveHTML(p.d7)}</a>`).join("");
  $("#tape").innerHTML = items + items;
}

// ================================================================ router
const V = {};
let current = null;
function route() {
  const h = decodeURIComponent((location.hash || "#home").slice(1));
  let name = h, arg = null;
  for (const pre of ["player", "team", "cap", "thread"]) if (h.startsWith(pre + "-")) { name = pre; arg = h.slice(pre.length + 1); }
  if (!V[name]) name = "home";
  const app = $("#app");
  app.onclick = app.onchange = app.oninput = app.onkeydown = app.onsubmit = null;
  try {
    app.innerHTML = `<div class="view">${V[name].render(arg)}</div>`;
    if (V[name].after) V[name].after(arg);
  } catch (err) {
    console.error(err);
    app.innerHTML = `<section class="band"><div class="wrap"><h1>Something broke</h1><p class="mute">${esc(err.message)}</p><a class="btn" href="#home">Back home</a></div></section>`;
  }
  const navKey = { player: "rankings", team: "teams", cap: "caps", thread: "community" }[name] || name;
  $$(".links a").forEach((a) => a.setAttribute("aria-current", a.getAttribute("href") === "#" + navKey ? "page" : "false"));
  const t = V[name].title ? V[name].title(arg) : null;
  document.title = t ? `${t} · TVI Hoops` : "TVI Hoops";
  current = name;
}
function rerender() { const y = window.scrollY; route(); window.scrollTo(0, y); }

// shared links (?trade=..., ?compare=..., ?fo=...) work on the public site
function readShared() {
  let q; try { q = new URLSearchParams(location.search); } catch { return; }
  const t = q.get("trade") && b64d(q.get("trade")); if (t && t.teams) { S.trade = t; if (!location.hash) location.hash = "trade"; }
  const c = q.get("compare") && b64d(q.get("compare")); if (Array.isArray(c)) { S.compare = c.slice(0, 4); if (!location.hash) location.hash = "compare"; }
  const f = q.get("fo") && b64d(q.get("fo")); if (f && f.team) { store.set("fo", f); if (!location.hash) location.hash = "frontoffice"; }
  const l = q.get("lab") && b64d(q.get("lab")); if (l && l.w) { store.set("lab", l); if (!location.hash) location.hash = "lab"; }
}

async function start() {
  buildMenu();
  try { await load(); }
  catch (err) { $("#app").innerHTML = `<div class="load">Couldn't load today's data (${esc(err.message)}). Try refreshing.</div>`; return; }
  readShared();
  renderTicker();
  $("#srcline").textContent = `Stats and contracts: Basketball-Reference, updated ${dataDate()}. Cap figures: NBA league office.`;
  S.comm = window.TVICommunity.create();
  S.comm.init().catch(() => null).then(() => { if (current === "community" || current === "thread") rerender(); });
  S.comm.onChange && S.comm.onChange(() => { if (current === "community" || current === "thread") rerender(); });
  window.addEventListener("hashchange", () => { route(); window.scrollTo(0, 0); });
  route();
}

window.TVI = { E, CFG, S, V, $, $$, esc, money, f1, sgn, lastName, initials, store, b64e, b64d, load, buildLeague, everyone, rosterBase, payrollOf, hasPayroll,
  teamName, teamAbbr, teamColor, teamList, teamHref, avatar, pHref, pLink, who, tierTag, contractTag, moveHTML, optTag, posTag, dataDate, capColor, capBar, hbars,
  seeded, today, observe, valueMap, lineChart, spark, radar, commitChart, CMP_COLORS, card, shareLink, xIntent, shareBlock, shareDialog, openDialog, closeDialog, toast,
  route, rerender, renderTicker, PAGES };
window.TVIStart = start;
}
