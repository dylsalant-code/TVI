"""Runs the full pipeline against fake Basketball-Reference pages (no internet).
Usage: python tests/test_offline.py"""
import datetime as dt
import shutil
import sys
import tempfile
from pathlib import Path

import numpy as np
import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import config
import tvi

rng = np.random.default_rng(7)
import itertools, string
NAMES = [f"{a}{b} {c}{d}son" for a, b, c, d in itertools.islice(itertools.product(string.ascii_uppercase, "aeiou", string.ascii_uppercase, "aeiou"), 300)] + ["Nikola Jokić", "Luka Dončić"]
config.SECONDS_BETWEEN_REQUESTS = 0


def fake_season(games):
    rows = []
    for n in NAMES:
        g = int(rng.integers(1, games + 1))
        rows.append(dict(Rk=1, Player=n, Age=int(rng.integers(19, 38)), Team="BOS", Pos="G", G=g,
                         MP=round(rng.uniform(5, 38), 1), PTS=round(rng.uniform(1, 32), 1),
                         TRB=round(rng.uniform(1, 13), 1), AST=round(rng.uniform(0, 10), 1),
                         STL=round(rng.uniform(0, 2), 1), BLK=round(rng.uniform(0, 2.5), 1),
                         **{"TS%": round(rng.uniform(.45, .68), 3), "WS/48": round(rng.uniform(-.05, .3), 3)},
                         WS=round(rng.uniform(-1, 15), 1), BPM=round(rng.uniform(-6, 12), 1),
                         VORP=round(rng.uniform(-1, 9), 1)))
    df = pd.DataFrame(rows)
    df["MP_total"] = (df["MP"] * df["G"]).round()
    # traded player: combined row first, then team rows; plus repeat header + league avg
    trade = df.iloc[[0]].copy(); trade["Team"] = "2TM"
    extra = df.iloc[[0]].copy(); extra["Team"] = "LAL"
    df = pd.concat([trade, df.iloc[1:], extra], ignore_index=True)
    return df


def per_game_html(df):
    t = df.drop(columns=["MP_total", "TS%", "WS/48", "WS", "BPM", "VORP"])
    hdr = pd.DataFrame([{c: c for c in t.columns}])
    t = pd.concat([t.iloc[:50], hdr, t.iloc[50:],
                   pd.DataFrame([{"Player": "League Average"}])], ignore_index=True)
    return "<!--" + t.to_html(index=False) + "-->"


def adv_html(df):
    t = df[["Rk", "Player", "Team", "G", "MP_total", "TS%", "WS", "WS/48", "BPM", "VORP"]]
    return t.rename(columns={"MP_total": "MP"}).to_html(index=False)


def contracts_html():
    """Mimics bbref's contracts page: two header rows, option colors as cell classes."""
    sal = rng.uniform(1e6, 55e6, len(NAMES))
    body = []
    for i, (n, s) in enumerate(zip(NAMES, sal)):
        opt = ' class="right salary-pl"' if i % 7 == 0 else ' class="right salary-tm"' if i % 11 == 0 else ' class="right"'
        body.append(f'<tr><th>{i+1}</th><td>{n}</td><td>{"BOS" if i % 2 else "LAL"}</td>'
                    f'<td class="right">${int(s):,}</td><td{opt}>${int(s*1.05):,}</td>'
                    f'<td class="right"></td><td class="right">${int(s*2):,}</td></tr>')
        if i == 50:
            body.append('<tr class="thead"><th>Rk</th><td>Player</td><td>Tm</td><td>2026-27</td><td>2027-28</td><td>2028-29</td><td>Guaranteed</td></tr>')
    return ('<table id="player-contracts"><thead><tr><th colspan="3"></th><th colspan="3">Salary</th><th></th></tr>'
            '<tr><th>Rk</th><th>Player</th><th>Tm</th><th>2026-27</th><th>2027-28</th><th>2028-29</th><th>Guaranteed</th></tr></thead>'
            '<tbody>' + "".join(body) + '</tbody></table>')


SEASONS = {2026: fake_season(82), 2027: fake_season(20)}
PLAYOFF = fake_season(20)


def fake_fetch(url):
    h = _fake(url)
    return h.replace("<!--", "").replace("-->", "") if h else None


def _fake(url):
    for y, df in SEASONS.items():
        if url.endswith(f"NBA_{y}_per_game.html"):
            return per_game_html(df)
        if url.endswith(f"leagues/NBA_{y}_advanced.html"):
            return adv_html(df)
    if url.endswith("playoffs/NBA_2026_advanced.html"):
        return adv_html(PLAYOFF.iloc[:180])
    if "contracts" in url:
        return contracts_html()
    return None  # 404


tmp = Path(tempfile.mkdtemp())
tvi.DATA, tvi.CACHE, tvi.HIST, tvi.DOCS = tmp / "data", tmp / "data/cache", tmp / "data/history", tmp / "docs"
tvi.fetch_html = fake_fetch
tvi.today = lambda: dt.date(2026, 11, 20)  # early 2026-27 season

tvi.main()
out = pd.read_csv(tvi.DATA / "tvi_latest.csv")
assert len(out) > 100, len(out)
assert out["TVI"].between(0, 100).all()
assert out["contract_mult"].between(0.85, 1.15).all()
assert out["Player"].is_unique

assert (tvi.DATA / "market_value.csv").exists() and (tvi.DOCS / "classic.html").exists()
assert not (tvi.DOCS / "index.html").exists(), "pipeline must never overwrite the TVI Hoops site"
assert out["salary"].notna().sum() > 100, "salary join broke"

con = pd.read_csv(tvi.DATA / "contracts.csv")
assert len(con) == len(NAMES), len(con)
assert {"Player", "Team", "2026-27", "2027-28", "2027-28 opt", "Guaranteed"} <= set(con.columns)
assert (con["2027-28 opt"] == "PO").sum() > 0 and (con["2027-28 opt"] == "TO").sum() > 0
assert con["2028-29"].isna().all() and con["Team"].isin(["BOS", "LAL"]).all()
for f in ["tvi_latest.csv", "contracts.csv", "tvi_history.csv", "meta.json"]:
    assert (tvi.DOCS / "data" / f).exists(), f
print(out.head(5).to_string(index=False))

# Offseason fallback: pretend it's Oct 5 2027 with no 2028 data yet
tvi.today = lambda: dt.date(2027, 10, 5)
tvi.main()
print("ALL TESTS PASSED")
shutil.rmtree(tmp)
