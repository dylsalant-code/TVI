/* TVI Hoops engine. Pure functions only (no DOM) so every calculation can be
   unit-tested in Node: node tests/test_engine.js */
(function (root) {
  "use strict";

  // ================================================================ rules
  // 2026-27: official league figures (NBA, June 30 2026).
  // 2027-28: league projection (cap $176M, tax $213M, reported Sept 2026); aprons and
  // exceptions are derived by indexing 2026-27 amounts to the projected cap. Update each July.
  const RULES = {
    "2026-27": {
      season: "2026-27", projected: false,
      cap: 164961000, minimum: 148465000, tax: 200428000, apron1: 209015000, apron2: 221686000,
      ntmle: 15044000, tmle: 6064000, roomMle: 9366000, bae: 5477000,
      roomCushion: 100000, bandLow: 9096000, bandHigh: 35170000, bonus: 250000,
      minSalary: 1360000, vetMin: 3880000, maxRoster: 15,
      source: "NBA league office: cap, tax, aprons and exceptions. Trade-matching bands indexed from the 2023 CBA.",
    },
  };
  (function deriveNext() {
    const a = RULES["2026-27"], g = 176000000 / a.cap;
    const r = (v) => Math.round((v * g) / 1000) * 1000;
    RULES["2027-28"] = {
      season: "2027-28", projected: true,
      cap: 176000000, tax: 213000000, minimum: r(a.minimum),
      apron1: 213000000 + r(a.apron1 - a.tax), apron2: 213000000 + r(a.apron2 - a.tax),
      ntmle: r(a.ntmle), tmle: r(a.tmle), roomMle: r(a.roomMle), bae: r(a.bae),
      roomCushion: 100000, bandLow: r(a.bandLow), bandHigh: r(a.bandHigh), bonus: 250000,
      minSalary: r(a.minSalary), vetMin: r(a.vetMin), maxRoster: 15,
      source: "League projection (cap $176M, tax $213M). Aprons and exceptions indexed from 2026-27 amounts; not official.",
    };
  })();

  // ================================================================ teams
  // Basketball-Reference code -> [display code, name, accent colour]
  const TEAMS = {
    ATL: ["ATL", "Atlanta Hawks", "#e03a3e"], BOS: ["BOS", "Boston Celtics", "#1f9d5c"],
    BRK: ["BKN", "Brooklyn Nets", "#6b7078"], CHO: ["CHA", "Charlotte Hornets", "#00a3b4"],
    CHI: ["CHI", "Chicago Bulls", "#ce1141"], CLE: ["CLE", "Cleveland Cavaliers", "#a3174a"],
    DAL: ["DAL", "Dallas Mavericks", "#1d74d0"], DEN: ["DEN", "Denver Nuggets", "#e0ad1a"],
    DET: ["DET", "Detroit Pistons", "#c8102e"], GSW: ["GSW", "Golden State Warriors", "#f2b51f"],
    HOU: ["HOU", "Houston Rockets", "#d2163f"], IND: ["IND", "Indiana Pacers", "#e8a72b"],
    LAC: ["LAC", "LA Clippers", "#1d6fd8"], LAL: ["LAL", "Los Angeles Lakers", "#7d4cc4"],
    MEM: ["MEM", "Memphis Grizzlies", "#5d76a9"], MIA: ["MIA", "Miami Heat", "#d4224a"],
    MIL: ["MIL", "Milwaukee Bucks", "#3f8f3a"], MIN: ["MIN", "Minnesota Timberwolves", "#3d8fd0"],
    NOP: ["NOP", "New Orleans Pelicans", "#b4975a"], NYK: ["NYK", "New York Knicks", "#f58426"],
    OKC: ["OKC", "Oklahoma City Thunder", "#1b8ad1"], ORL: ["ORL", "Orlando Magic", "#0a7bc2"],
    PHI: ["PHI", "Philadelphia 76ers", "#2a6fd6"], PHO: ["PHX", "Phoenix Suns", "#e56020"],
    POR: ["POR", "Portland Trail Blazers", "#e03a3e"], SAC: ["SAC", "Sacramento Kings", "#8a63c8"],
    SAS: ["SAS", "San Antonio Spurs", "#6d7a82"], TOR: ["TOR", "Toronto Raptors", "#ce1141"],
    UTA: ["UTA", "Utah Jazz", "#e8a21c"], WAS: ["WAS", "Washington Wizards", "#e31837"],
  };
  const ALIAS = { BKN: "BRK", CHA: "CHO", PHX: "PHO", CHH: "CHO", NJN: "BRK" };
  const teamKey = (c) => { c = String(c || "").trim().toUpperCase(); return TEAMS[c] ? c : (ALIAS[c] || null); };

  // ================================================================ parsing
  function parseCSV(text) {
    const rows = []; let row = [], cell = "", q = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (q) {
        if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; }
        else cell += ch;
      } else if (ch === '"') q = true;
      else if (ch === ",") { row.push(cell); cell = ""; }
      else if (ch === "\n" || ch === "\r") {
        if (ch === "\r" && text[i + 1] === "\n") i++;
        row.push(cell); cell = ""; if (row.length > 1 || row[0] !== "") rows.push(row); row = [];
      } else cell += ch;
    }
    if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
    if (!rows.length) return [];
    const head = rows[0].map((h) => h.trim());
    return rows.slice(1).map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] === undefined ? "" : r[i]])));
  }
  const num = (v) => { if (v === null || v === undefined || v === "") return null; const n = Number(String(v).replace(/[$,%]/g, "")); return Number.isFinite(n) ? n : null; };
  const slug = (name) => String(name).normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const normName = (n) => slug(n).replace(/-(jr|sr|ii|iii|iv)$/, "");
  const nextSeason = (s) => { const y = +s.slice(0, 4) + 1; return `${y}-${String(y + 1).slice(2)}`; };

  // ================================================================ players
  const PILLARS = [
    ["production", "Raw Production", 20, "Points, rebounds, assists, steals and blocks per game"],
    ["efficiency", "Efficiency & Winning Impact", 30, "TS%, BPM, WS/48 and VORP"],
    ["availability", "Availability & Consistency", 10, "Share of games played and minutes per game"],
    ["playoffs", "Playoff Impact", 15, "Playoff WS, BPM and VORP"],
    ["market", "Off-Court Market Value", 10, "Manual 0–100 estimate. Not verified revenue"],
  ];
  const STATS = [["MP", "MIN"], ["PTS", "PTS"], ["TRB", "REB"], ["AST", "AST"], ["STL", "STL"], ["BLK", "BLK"], ["TS%", "TS%"], ["BPM", "BPM"], ["VORP", "VORP"], ["WS/48", "WS/48"]];

  const tier = (t) => t >= 85 ? "All-time season" : t >= 75 ? "Elite" : t >= 65 ? "Star" : t >= 55 ? "Solid starter" : t >= 45 ? "Rotation" : "Below average";

  // percentile rank, ties averaged (same as pandas rank(pct=True) * 100)
  function pctRank(values) {
    const n = values.length, sorted = values.slice().sort((a, b) => a - b);
    const lo = (v) => { let a = 0, b = n; while (a < b) { const m = (a + b) >> 1; if (sorted[m] < v) a = m + 1; else b = m; } return a; };
    const hi = (v) => { let a = 0, b = n; while (a < b) { const m = (a + b) >> 1; if (sorted[m] <= v) a = m + 1; else b = m; } return a; };
    return values.map((v) => { const l = lo(v), h = hi(v); return ((l + (h - l + 1) / 2) / n) * 100; });
  }

  function buildPlayers(rows) {
    const out = rows.map((r) => {
      const p = {
        name: r.Player, slug: slug(r.Player), key: normName(r.Player),
        team: teamKey(r.Team), rawTeam: r.Team, pos: r.Pos, age: num(r.Age), g: num(r.G),
        base: num(r.base), mult: num(r.contract_mult), salary: num(r.salary), tvi: num(r.TVI), rank: num(r.Rank),
        stats: {},
      };
      PILLARS.forEach(([k]) => (p[k] = num(r[k])));
      STATS.forEach(([k]) => { const v = num(r["s_" + k]); if (v != null) p.stats[k] = v; });
      p.tier = tier(p.tvi || 0);
      p.contractPct = p.mult == null ? null : (p.mult - 1) * 100;
      return p;
    }).filter((p) => p.name && p.tvi != null);
    const pc = pctRank(out.map((p) => p.tvi));
    out.forEach((p, i) => (p.pctile = Math.min(99, Math.round(pc[i]))));
    return out;
  }

  function buildHistory(rows) {
    const by = {};
    rows.forEach((r) => { const t = num(r.TVI); if (t == null) return; const k = normName(r.Player); (by[k] = by[k] || []).push([r.Date, t]); });
    Object.values(by).forEach((a) => a.sort((x, y) => (x[0] < y[0] ? -1 : 1)));
    return by;
  }
  function delta(hist, days) {
    if (!hist || hist.length < 2) return null;
    const last = hist[hist.length - 1];
    const cutoff = new Date(new Date(last[0] + "T00:00:00Z").getTime() - days * 864e5).toISOString().slice(0, 10);
    let ref = null; for (const h of hist) if (h[0] <= cutoff) ref = h;
    return ref ? Math.round((last[1] - ref[1]) * 10) / 10 : null;
  }
  const histRange = (h) => (h && h.length ? { hi: Math.max(...h.map((x) => x[1])), lo: Math.min(...h.map((x) => x[1])) } : null);

  // ================================================================ contracts
  function buildContracts(rows, season) {
    if (!rows || !rows.length) return null;
    const seasons = Object.keys(rows[0]).filter((k) => /^\d{4}-\d{2}$/.test(k));
    const list = rows.map((r) => {
      const years = seasons.map((s) => ({ season: s, amount: num(r[s]), opt: (r[s + " opt"] || "").trim() }));
      const c = { name: r.Player, key: normName(r.Player), team: teamKey(r.Team), years, guaranteed: num(r.Guaranteed) };
      return Object.assign(c, contractFacts(c, season));
    }).filter((c) => c.name && c.team);
    return { seasons, list };
  }
  function contractFacts(c, season) {
    const from = c.years.filter((y) => y.season >= season && y.amount != null);
    const current = (c.years.find((y) => y.season === season) || {}).amount ?? null;
    const last = from.length ? from[from.length - 1].season : null;
    return {
      current, yearsLeft: from.length, lastSeason: last,
      remaining: from.reduce((a, y) => a + y.amount, 0),
      freeAgentYear: last ? +last.slice(0, 4) + 1 : null,
      options: from.filter((y) => y.opt === "PO" || y.opt === "TO" || y.opt === "ETO").map((y) => ({ season: y.season, opt: y.opt, amount: y.amount })),
    };
  }
  const seasonAmount = (c, s) => { const y = c && c.years.find((z) => z.season === s); return y && y.amount != null ? y.amount : 0; };

  // ================================================================ cap
  function capPosition(payroll, R) {
    if (payroll == null) return { label: "Unknown", level: -1 };
    if (payroll > R.apron2) return { label: "Over 2nd apron", level: 4 };
    if (payroll > R.apron1) return { label: "Over 1st apron", level: 3 };
    if (payroll > R.tax) return { label: "Taxpayer", level: 2 };
    if (payroll > R.cap) return { label: "Over the cap", level: 1 };
    return { label: "Under the cap", level: 0 };
  }
  // Luxury tax bill estimate: non-repeater rates; brackets indexed from $5M at the 2023-24 cap
  function taxBill(payroll, R, repeater) {
    const over = payroll - R.tax; if (over <= 0) return 0;
    const step = Math.round((5e6 * R.cap) / 136021000 / 1000) * 1000;
    const rates = repeater ? [2.5, 2.75, 3.5, 4.25] : [1.5, 1.75, 2.5, 3.25];
    let left = over, bill = 0, i = 0;
    while (left > 0) { const chunk = Math.min(left, step); bill += chunk * (i < 4 ? rates[i] : rates[3] + 0.5 * (i - 3)); left -= chunk; i++; }
    return bill;
  }
  // What a team can offer a free agent (first-year salary), by cap position
  function signingTools(payroll, R, opts = {}) {
    const tools = [];
    const room = R.cap - payroll;
    if (opts.own) tools.push({ tool: "Bird rights (own free agent)", max: Infinity, note: "Can go over the cap to re-sign his own player" });
    if (room > 0) tools.push({ tool: "Cap space", max: room + R.roomMle, note: `${money(room)} of room, then the room exception` });
    if (room <= 0 && payroll < R.apron1) tools.push({ tool: "Non-taxpayer MLE", max: Math.min(R.ntmle, R.apron1 - payroll), note: "Hard-caps the team at the 1st apron" });
    if (room <= 0 && payroll < R.apron1 && !opts.usedBAE) tools.push({ tool: "Bi-annual exception", max: Math.min(R.bae, R.apron1 - payroll), note: "Hard-caps the team at the 1st apron" });
    if (payroll >= R.apron1 && payroll < R.apron2) tools.push({ tool: "Taxpayer MLE", max: Math.min(R.tmle, R.apron2 - payroll), note: "Hard-caps the team at the 2nd apron" });
    tools.push({ tool: "Minimum contract", max: R.vetMin, note: "Always available unless hard-capped" });
    tools.forEach((t) => (t.max = Math.max(0, t.max)));
    return tools.sort((a, b) => b.max - a.max);
  }
  const maxSalary = (R, yearsOfService) => Math.round(R.cap * (yearsOfService >= 10 ? 0.35 : yearsOfService >= 7 ? 0.3 : 0.25));
  function contractSchedule(first, years, raisePct) {
    const out = []; for (let i = 0; i < years; i++) out.push(Math.round(first * (1 + (raisePct / 100) * i)));
    return out;
  }

  // TVI-implied fair salary: the salary at the same league percentile as the player's value
  function fairSalary(player, players) {
    const paid = players.filter((p) => p.salary > 0 && p.base != null);
    if (!paid.length || player.base == null) return null;
    const below = paid.filter((p) => p.base < player.base).length, eq = paid.filter((p) => p.base === player.base).length;
    const q = (below + eq / 2) / paid.length;
    const sal = paid.map((p) => p.salary).sort((a, b) => a - b);
    const idx = Math.min(sal.length - 1, Math.max(0, q * (sal.length - 1)));
    const lo = Math.floor(idx), hi = Math.ceil(idx);
    return sal[lo] + (sal[hi] - sal[lo]) * (idx - lo);
  }

  // ================================================================ TVI recompute (methodology lab)
  // Mirrors tvi.py: base = weighted pillar average; multiplier = 1 + maxAdj * (pct(base) - pct(salary)) / 100
  function recompute(players, weights, maxAdj) {
    const total = Object.values(weights).reduce((a, b) => a + b, 0) || 1;
    const base = players.map((p) => PILLARS.reduce((a, [k]) => a + (p[k] || 0) * (weights[k] || 0), 0) / total);
    const paidIdx = players.map((p, i) => (p.salary > 0 ? i : -1)).filter((i) => i >= 0);
    const mult = players.map(() => 1);
    if (paidIdx.length > 10) {
      const pb = pctRank(paidIdx.map((i) => base[i])), ps = pctRank(paidIdx.map((i) => players[i].salary));
      paidIdx.forEach((i, j) => (mult[i] = 1 + (maxAdj * (pb[j] - ps[j])) / 100));
    }
    return players.map((p, i) => ({ p, base: base[i], mult: mult[i], tvi: Math.max(0, Math.min(100, base[i] * mult[i])) }));
  }

  // ================================================================ trades
  function matchAllowance(out, R) {
    if (out <= 0) return 0;
    if (out <= R.bandLow) return 2 * out + R.bonus;
    if (out <= R.bandHigh) return out + R.bandLow;
    return 1.25 * out + R.bonus;
  }

  const NOT_CHECKED = [
    "Recently signed or recently acquired player restrictions",
    "Who actually owns each draft pick (picks you add are assumed to be the team's own)",
    "Traded player exceptions and cash in trades",
    "Base-year compensation and sign-and-trades",
    "Hard caps a team already triggered earlier in the season",
    "Dead money and cap holds (payroll here is player salaries on the books)",
  ];

  // picks: [{team, year, round}], team = the team sending the pick
  function stepien(team, picksOut, R) {
    const firsts = picksOut.filter((k) => k.team === team && k.round === 1).map((k) => k.year).sort();
    const problems = [];
    for (let i = 1; i < firsts.length; i++) if (firsts[i] === firsts[i - 1] + 1) problems.push(`Stepien Rule: can't be without a 1st-round pick in back-to-back drafts (${firsts[i - 1]} and ${firsts[i]})`);
    const firstDraft = +R.season.slice(0, 4) + 1;
    picksOut.filter((k) => k.team === team && k.year > firstDraft + 6).forEach((k) => problems.push(`Picks can only be traded up to 7 drafts out (${k.year} is too far)`));
    return problems;
  }

  /* trade = { sides: [{team, out:[player], in:[player], picksOut:[pick], picksIn:[pick]}] }
     ctx = { R, payroll: {team: number} | null }
     status: "valid" (passes modeled rules) | "invalid" | "unverified" (something needed is missing) */
  function evaluateTrade(trade, ctx) {
    const R = ctx.R;
    const sides = trade.sides.map((s) => {
      const res = { team: s.team, outSal: 0, inSal: 0, problems: [], unknowns: [], notes: [] };
      const missing = [...s.out, ...s.in].filter((p) => p.salary == null);
      missing.forEach((p) => res.unknowns.push(`No salary on file for ${p.name}`));
      res.outSal = s.out.reduce((a, p) => a + (p.salary || 0), 0);
      res.inSal = s.in.reduce((a, p) => a + (p.salary || 0), 0);
      const before = ctx.payroll && ctx.payroll[s.team] != null ? ctx.payroll[s.team] : null;
      res.before = before;
      res.after = before == null ? null : before - res.outSal + res.inSal;
      res.posBefore = capPosition(before, R); res.posAfter = capPosition(res.after, R);
      const picksOut = s.picksOut || [];
      if (!s.out.length && !s.in.length && !picksOut.length && !(s.picksIn || []).length) { res.problems.push("This team isn't sending or getting anything"); return res; }

      let allowed, basis;
      if (res.after == null) {
        allowed = matchAllowance(res.outSal, R);
        basis = "standard matching (payroll unknown, so assumed over the cap and under the 1st apron)";
        res.unknowns.push("Payroll not loaded, so cap and apron position can't be confirmed");
      } else if (res.after <= R.cap) { allowed = Infinity; basis = "fits under the cap"; }
      else {
        const overApron = res.after > R.apron1;
        allowed = overApron ? res.outSal : matchAllowance(res.outSal, R);
        basis = overApron ? "ends above the 1st apron, so it can only take back 100% of what it sends" : "over-the-cap salary matching";
        if (before < R.cap) {
          const room = R.cap - before + res.outSal + R.roomCushion;
          if (room > allowed) { allowed = room; basis = "absorbs salary into cap room"; }
        }
      }
      res.allowed = allowed; res.basis = basis;
      res.problems.push(...stepien(s.team, picksOut, R));
      if (missing.length) return res;
      if (res.inSal > allowed + 0.5) res.problems.push(`Takes in ${money(res.inSal)} but can only take back ${money(allowed)}`);
      if (res.after != null && res.after > R.apron2) {
        if (s.out.length > 1) {
          const bigOut = Math.max(...s.out.map((p) => p.salary || 0)), bigIn = Math.max(0, ...s.in.map((p) => p.salary || 0));
          if (bigIn > bigOut) res.problems.push("Ends above the 2nd apron, so it can't combine salaries to match");
        }
        res.notes.push("Over the 2nd apron: its 1st-round pick 7 drafts out gets frozen, and it can't send cash");
      }
      if (res.after != null && res.after > R.apron1 && before != null && before < R.cap && res.inSal > res.outSal) res.notes.push("Using cap room to get here hard-caps the team at the 1st apron");
      return res;
    });
    const moving = trade.sides.filter((s) => s.out.length || (s.picksOut || []).length).length;
    const overall = { problems: [] };
    if (trade.sides.length < 2 || moving < 1) overall.problems.push("Add at least two teams and move something");
    const status = sides.some((s) => s.problems.length) || overall.problems.length ? "invalid" : sides.some((s) => s.unknowns.length) ? "unverified" : "valid";
    return { status, sides, overall, notChecked: NOT_CHECKED };
  }

  // Team TVI = average TVI of the top 8 TVI-qualified players on the roster
  function teamTVI(players) {
    const top = players.map((p) => p.tvi).filter((v) => v != null).sort((a, b) => b - a).slice(0, 8);
    return top.length ? top.reduce((a, b) => a + b, 0) / top.length : null;
  }

  function analyzeTrade(trade, rosterOf, nextSeasonOf) {
    return trade.sides.map((s) => {
      const roster = rosterOf(s.team), outKeys = new Set(s.out.map((p) => p.key));
      const after = roster.filter((p) => !outKeys.has(p.key)).concat(s.in);
      const before = teamTVI(roster), aft = teamTVI(after);
      const sum = (a, f) => a.reduce((x, p) => x + (f(p) || 0), 0);
      const ages = (a) => { const v = a.filter((p) => p.age != null); return v.length ? sum(v, (p) => p.age) / v.length : null; };
      const future = nextSeasonOf ? sum(s.in, nextSeasonOf) - sum(s.out, nextSeasonOf) : null;
      // long-term lens: value in minus value out, discounting 30+ and boosting 25-and-under
      const ageAdj = (p) => (p.tvi || 0) * (p.age == null ? 1 : p.age >= 33 ? 0.6 : p.age >= 30 ? 0.8 : p.age <= 25 ? 1.15 : 1);
      const effs = (a) => { const v = a.filter((p) => p.contractPct != null); return v.length ? sum(v, (p) => p.contractPct) / v.length : null; };
      return {
        team: s.team, tviIn: sum(s.in, (p) => p.tvi), tviOut: sum(s.out, (p) => p.tvi), teamBefore: before, teamAfter: aft,
        teamDelta: aft != null && before != null ? aft - before : 0, longTerm: sum(s.in, ageAdj) - sum(s.out, ageAdj),
        ageIn: ages(s.in), ageOut: ages(s.out),
        salaryDelta: sum(s.in, (p) => p.salary) - sum(s.out, (p) => p.salary), futureDelta: future,
        effIn: effs(s.in), effOut: effs(s.out),
      };
    });
  }

  // Trade finder: cheapest packages (by TVI given up) from fromRoster that legally match for target
  function findPackages(target, fromTeam, fromRoster, ctx, limit = 5) {
    const pool = fromRoster.filter((p) => p.salary > 0).slice(0, 15), out = [];
    const tryCombo = (combo) => {
      const tr = { sides: [{ team: fromTeam, out: combo, in: [target] }, { team: target.team, out: [target], in: combo }] };
      const ev = evaluateTrade(tr, ctx);
      if (ev.status !== "invalid") out.push({ combo, ev, cost: combo.reduce((a, p) => a + (p.tvi ?? 25), 0) });
    };
    for (let i = 0; i < pool.length; i++) {
      tryCombo([pool[i]]);
      for (let j = i + 1; j < pool.length; j++) {
        tryCombo([pool[i], pool[j]]);
        for (let k = j + 1; k < pool.length; k++) tryCombo([pool[i], pool[j], pool[k]]);
      }
    }
    return out.sort((a, b) => a.cost - b.cost).slice(0, limit);
  }

  const grade = (pct) => pct >= 90 ? "A" : pct >= 75 ? "A−" : pct >= 62 ? "B+" : pct >= 50 ? "B" : pct >= 38 ? "B−" : pct >= 25 ? "C+" : pct >= 12 ? "C" : "D";

  function money(n) {
    if (n === Infinity) return "No limit";
    if (n == null || !Number.isFinite(n)) return "—";
    const neg = n < 0; n = Math.abs(n);
    const s = n >= 1e9 ? "$" + (n / 1e9).toFixed(2) + "B" : n >= 1e6 ? "$" + (n / 1e6).toFixed(n >= 1e8 ? 0 : 1) + "M" : n >= 1e3 ? "$" + Math.round(n / 1e3) + "K" : "$" + Math.round(n);
    return (neg ? "−" : "") + s;
  }

  const api = { RULES, TEAMS, PILLARS, STATS, NOT_CHECKED, teamKey, parseCSV, num, slug, normName, nextSeason, tier, pctRank,
    buildPlayers, buildHistory, delta, histRange, buildContracts, contractFacts, seasonAmount, capPosition, taxBill, signingTools,
    maxSalary, contractSchedule, fairSalary, recompute, matchAllowance, stepien, evaluateTrade, teamTVI, analyzeTrade, findPackages, grade, money };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.TVIE = api;
})(typeof window !== "undefined" ? window : globalThis);
