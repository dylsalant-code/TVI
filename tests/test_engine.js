// Unit tests for the site's calculation engine. Run: node tests/test_engine.js
const assert = require("assert");
const fs = require("fs"), path = require("path");
const E = require("../docs/engine.js");
const R = E.RULES["2026-27"], R2 = E.RULES["2027-28"];
const P = (name, salary, tvi = 50, age = 26, team = "BOS") => ({ name, key: E.normName(name), salary, tvi, age, team });
let n = 0; const t = (label, fn) => { fn(); n++; console.log("ok -", label); };

t("csv parser handles quotes, commas, CRLF", () => {
  const rows = E.parseCSV('Player,Team,Note\r\n"Jokić, Nikola",DEN,"say ""hi"""\r\nA,B,\n');
  assert.deepStrictEqual(rows[0], { Player: "Jokić, Nikola", Team: "DEN", Note: 'say "hi"' });
  assert.strictEqual(rows[1].Note, "");
});
t("team aliases map to bbref keys", () => {
  assert.strictEqual(E.teamKey("PHX"), "PHO"); assert.strictEqual(E.teamKey("BKN"), "BRK");
  assert.strictEqual(E.teamKey("2TM"), null); assert.strictEqual(Object.keys(E.TEAMS).length, 30);
});
t("2026-27 official figures", () => {
  assert.strictEqual(R.cap, 164961000); assert.strictEqual(R.tax, 200428000);
  assert.strictEqual(R.apron1, 209015000); assert.strictEqual(R.apron2, 221686000);
  assert.strictEqual(R.ntmle, 15044000); assert.strictEqual(R.tmle, 6064000); assert.strictEqual(R.roomMle, 9366000); assert.strictEqual(R.bae, 5477000);
});
t("2027-28 projection is derived and ordered", () => {
  assert.strictEqual(R2.cap, 176000000); assert.strictEqual(R2.tax, 213000000); assert.ok(R2.projected);
  assert.ok(R2.cap < R2.tax && R2.tax < R2.apron1 && R2.apron1 < R2.apron2);
  assert.ok(Math.abs(R2.ntmle - 16.05e6) < 0.1e6); // reported projection ~ $16.05M
});
t("matching bands", () => {
  assert.strictEqual(E.matchAllowance(5e6, R), 10.25e6);
  assert.strictEqual(E.matchAllowance(20e6, R), 20e6 + R.bandLow);
  assert.strictEqual(E.matchAllowance(40e6, R), 50.25e6);
  assert.strictEqual(E.matchAllowance(0, R), 0);
});
t("cap positions", () => {
  assert.strictEqual(E.capPosition(150e6, R).label, "Under the cap");
  assert.strictEqual(E.capPosition(190e6, R).label, "Over the cap");
  assert.strictEqual(E.capPosition(205e6, R).label, "Taxpayer");
  assert.strictEqual(E.capPosition(215e6, R).label, "Over 1st apron");
  assert.strictEqual(E.capPosition(230e6, R).label, "Over 2nd apron");
  assert.strictEqual(E.capPosition(null, R).level, -1);
});

const a = P("Alpha Guy", 30e6), b = P("Beta Guy", 38e6, 50, 26, "NYK"), c = P("Cee Guy", 10e6), d = P("Dee Guy", 8e6, 50, 26, "NYK");
const deal = (o1, i1) => ({ sides: [{ team: "BOS", out: o1, in: i1 }, { team: "NYK", out: i1, in: o1 }] });
t("over-cap team: valid within outgoing + band", () => {
  assert.strictEqual(E.evaluateTrade(deal([a], [b]), { R, payroll: { BOS: 180e6, NYK: 185e6 } }).status, "valid");
});
t("1st-apron team limited to 100% matching", () => {
  const r = E.evaluateTrade(deal([a], [b]), { R, payroll: { BOS: 205e6, NYK: 185e6 } });
  assert.strictEqual(r.status, "invalid"); assert.match(r.sides[0].basis, /1st apron/); assert.strictEqual(r.sides[0].allowed, 30e6);
});
t("2nd-apron team can't aggregate", () => {
  const big = P("Big Deal", 45e6, 60, 27, "NYK");
  const r = E.evaluateTrade({ sides: [{ team: "BOS", out: [a, c], in: [big] }, { team: "NYK", out: [big], in: [a, c] }] }, { R, payroll: { BOS: 260e6, NYK: 150e6 } });
  assert.ok(r.sides[0].problems.some((x) => /combine salaries/.test(x)));
});
t("cap-room team absorbs salary", () => {
  const r = E.evaluateTrade({ sides: [{ team: "BOS", out: [], in: [d] }, { team: "NYK", out: [d], in: [] }] }, { R, payroll: { BOS: 140e6, NYK: 185e6 } });
  assert.strictEqual(r.status, "valid");
});
t("no payroll => unverified, never valid", () => {
  assert.strictEqual(E.evaluateTrade(deal([a], [b]), { R, payroll: null }).status, "unverified");
});
t("missing salary => unverified", () => {
  assert.strictEqual(E.evaluateTrade(deal([a], [P("Unknown", null, 50, 26, "NYK")]), { R, payroll: { BOS: 180e6, NYK: 180e6 } }).status, "unverified");
});
t("over-limit is invalid even without payroll", () => {
  assert.strictEqual(E.evaluateTrade(deal([d], [b]), { R, payroll: null }).status, "invalid");
});
t("empty trade is invalid", () => {
  assert.strictEqual(E.evaluateTrade({ sides: [{ team: "BOS", out: [], in: [] }] }, { R, payroll: null }).status, "invalid");
});
t("Stepien Rule and 7-draft limit", () => {
  assert.strictEqual(E.stepien("BOS", [{ team: "BOS", year: 2027, round: 1 }, { team: "BOS", year: 2029, round: 1 }], R).length, 0);
  assert.strictEqual(E.stepien("BOS", [{ team: "BOS", year: 2027, round: 1 }, { team: "BOS", year: 2028, round: 1 }], R).length, 1);
  assert.strictEqual(E.stepien("BOS", [{ team: "BOS", year: 2027, round: 2 }, { team: "BOS", year: 2028, round: 2 }], R).length, 0);
  assert.strictEqual(E.stepien("BOS", [{ team: "BOS", year: 2034, round: 2 }], R).length, 1);
  const r = E.evaluateTrade({ sides: [{ team: "BOS", out: [], in: [], picksOut: [{ team: "BOS", year: 2027, round: 1, to: "NYK" }, { team: "BOS", year: 2028, round: 1, to: "NYK" }] }, { team: "NYK", out: [], in: [], picksIn: [{}] }] }, { R, payroll: { BOS: 180e6, NYK: 180e6 } });
  assert.strictEqual(r.status, "invalid");
});
t("simulation never mutates baseline players", () => {
  const before = JSON.stringify([a, b]);
  E.evaluateTrade(deal([a], [b]), { R, payroll: { BOS: 180e6, NYK: 180e6 } });
  E.analyzeTrade(deal([a], [b]), (tm) => (tm === "BOS" ? [a, c] : [b, d]), () => 1e6);
  assert.strictEqual(JSON.stringify([a, b]), before);
});
t("team TVI = top-8 average; analysis deltas", () => {
  const roster = [90, 80, 70, 60, 50, 40, 30, 20, 10].map((v, i) => P("P" + i, 1e6, v));
  assert.strictEqual(E.teamTVI(roster), 55);
  const star = P("Star", 40e6, 95, 24);
  const res = E.analyzeTrade({ sides: [{ team: "BOS", out: [roster[8]], in: [star] }] }, () => roster);
  assert.ok(res[0].teamDelta > 0 && res[0].longTerm > 0);
});
t("signing tools by cap position", () => {
  const names = (pay, o) => E.signingTools(pay, R, o).map((x) => x.tool);
  assert.ok(names(140e6).includes("Cap space"));
  assert.ok(names(180e6).includes("Non-taxpayer MLE") && names(180e6).includes("Bi-annual exception"));
  assert.ok(names(215e6).includes("Taxpayer MLE") && !names(215e6).includes("Non-taxpayer MLE"));
  assert.deepStrictEqual(names(230e6), ["Minimum contract"]);
  assert.strictEqual(E.signingTools(230e6, R, { own: true })[0].max, Infinity);
  assert.strictEqual(E.signingTools(205e6, R).find((x) => x.tool === "Non-taxpayer MLE").max, R.apron1 - 205e6); // capped by hard cap room
});
t("luxury tax bill", () => {
  assert.strictEqual(E.taxBill(R.tax - 1, R), 0);
  const step = Math.round((5e6 * R.cap) / 136021000 / 1000) * 1000;
  assert.strictEqual(E.taxBill(R.tax + step, R), step * 1.5);
  assert.strictEqual(E.taxBill(R.tax + 2 * step, R), step * 1.5 + step * 1.75);
});
t("contract facts", () => {
  const c = E.buildContracts([{ Player: "X Guy", Team: "BOS", "2026-27": "10", "2026-27 opt": "", "2027-28": "11", "2027-28 opt": "PO", "2028-29": "", "2028-29 opt": "", Guaranteed: "10" }], "2026-27").list[0];
  assert.strictEqual(c.yearsLeft, 2); assert.strictEqual(c.remaining, 21); assert.strictEqual(c.freeAgentYear, 2028);
  assert.deepStrictEqual(c.options.map((o) => o.opt), ["PO"]);
});
t("contract schedule and max salary", () => {
  assert.deepStrictEqual(E.contractSchedule(10e6, 3, 5), [10e6, 10.5e6, 11e6]);
  assert.strictEqual(E.maxSalary(R, 3), Math.round(R.cap * 0.25)); assert.strictEqual(E.maxSalary(R, 12), Math.round(R.cap * 0.35));
});
t("fair salary rises with value", () => {
  const ps = Array.from({ length: 50 }, (_, i) => ({ base: i, salary: (i + 1) * 1e6 }));
  assert.ok(E.fairSalary({ base: 40 }, ps) > E.fairSalary({ base: 10 }, ps));
});
t("trade finder only returns legal packages", () => {
  const target = P("Target", 30e6, 70, 27, "NYK");
  const roster = [P("S1", 5e6, 40), P("S2", 12e6, 45), P("S3", 20e6, 50), P("S4", 2e6, 30)];
  const pk = E.findPackages(target, "BOS", roster, { R, payroll: { BOS: 180e6, NYK: 180e6 } }, 10);
  assert.ok(pk.length > 0 && pk.every((x) => x.ev.status === "valid"));
});

// ---------------------------------------------------------------- real data
const docs = path.join(__dirname, "../docs/data");
t("real data loads cleanly", () => {
  const ps = E.buildPlayers(E.parseCSV(fs.readFileSync(path.join(docs, "tvi_latest.csv"), "utf8")));
  assert.ok(ps.length > 300); assert.ok(ps.every((p) => p.tvi >= 0 && p.tvi <= 100));
  assert.ok(ps.filter((p) => p.team).length >= ps.length - 3);
});
t("lab recompute reproduces the pipeline's TVI", () => {
  const ps = E.buildPlayers(E.parseCSV(fs.readFileSync(path.join(docs, "tvi_latest.csv"), "utf8")));
  const w = Object.fromEntries(E.PILLARS.map(([k, , wt]) => [k, wt]));
  const r = E.recompute(ps, w, 0.15);
  const max = Math.max(...r.map((x) => Math.abs(x.tvi - x.p.tvi)));
  assert.ok(max < 0.15, "max diff " + max);
});
if (fs.existsSync(path.join(docs, "contracts.csv"))) t("real contracts parse: 30 teams, options found", () => {
  const c = E.buildContracts(E.parseCSV(fs.readFileSync(path.join(docs, "contracts.csv"), "utf8")), "2026-27");
  assert.ok(c.list.length > 400); assert.strictEqual(new Set(c.list.map((x) => x.team)).size, 30);
  assert.ok(c.list.some((x) => x.options.some((o) => o.opt === "PO")) && c.list.some((x) => x.options.some((o) => o.opt === "TO")));
});

console.log(`\n${n} engine tests passed`);
