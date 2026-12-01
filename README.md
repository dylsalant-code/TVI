# TVI — Total Value Index (auto-updating)

## TVI Hoops website (`docs/`)

The site at `https://YOUR-USERNAME.github.io/TVI/` is a static app GitHub Pages serves straight from `docs/`.
It reads the files `tvi.py` writes to `docs/data/` every morning, so it updates itself.

| Page | What it does |
|---|---|
| Home | Big Board, salary-vs-value map, risers/fallers, bargains, trade ideas, league payrolls |
| Rankings / Players | Sortable, filterable TVI table; every contracted player |
| Player pages | Stats, pillars, TVI history, contract by year, fair value, comps, share card |
| Teams | Front-office grades, team dashboards (strengths, spending, commitments) |
| Cap Sheets | All 30 payrolls vs. cap/tax/aprons, team sheets with options, simulated sheet after a trade |
| Trade Machine | 2–4 teams, picks, salary matching, aprons, Stepien Rule, TVI grade, trade finder |
| Front Office | 2027 offseason sim: options, re-signings, trades, free agents, waivers, extensions |
| Free Agency | 2027 class, contract builder, fair value, which teams can afford a deal |
| Contracts | Best/worst value, max deals, commitments, upcoming FAs, extension candidates |
| Community | Debates, polls, trade board, fan top 10s (Supabase; see SETUP-COMMUNITY.md) |
| Market / Cap Challenge / Lab | TVI stock ticker + watchlist, daily budget puzzle, re-weight TVI yourself |

Files: `docs/index.html` (layout + styles), `docs/engine.js` (all math: cap rules, trades, signings, TVI recompute),
`docs/core.js` (data, charts, share cards, routing), `docs/views-*.js` (pages), `docs/community.js` (Supabase),
`docs/config.js` (site URL + community keys). The pipeline never touches these; its old simple table is `docs/classic.html`.

**Each July:** update `RULES` at the top of `docs/engine.js` with the new cap numbers.

**Tests:** `python tests/test_offline.py` (pipeline) and `node tests/test_engine.js` (cap/trade/TVI math).

## One-time setup (~10 min)
1. Create a free GitHub account and a new **public** repo called `tvi`.
2. Upload everything in this folder (keep the `.github` folder — it's the scheduler).
3. Repo **Settings → Pages** → Source: "Deploy from a branch" → `main` / `/docs` → Save.
4. **Actions** tab → enable workflows → "Update TVI" → **Run workflow** to test it now.
5. Your page lives at `https://YOUR-USERNAME.github.io/TVI/`

Want it in Google Sheets? Put this in cell A1 and it stays synced:
`=IMPORTDATA("https://raw.githubusercontent.com/YOUR-USERNAME/tvi/main/data/tvi_latest.csv")`

## How the season handles itself
- **Season switch:** flips to the new season automatically in October (2026-27 → 2027-28 next fall).
- **Early season:** blends last season's pillar scores until a player has 25 games (`BLEND_GAMES`).
- **Playoff Impact:** uses last year's playoffs until enough players qualify in this year's.
- **Contracts:** pulled daily from Basketball-Reference's contracts page.
- **Off-Court Market Value:** the only manual part — edit `data/market_value.csv` (0-100)
  whenever you want. New players get added automatically at 50.

## Tweaking the formula
All weights and stat choices live in `config.py`. Change a number, commit, done.

## Testing without internet
`python tests/test_offline.py` runs the whole pipeline on fake data.
