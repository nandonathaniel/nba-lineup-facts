"""
Enrich raw NBA strange/cursed lineup JSON files with:
- Exact NBA player IDs (for NBA CDN headshots) & ESPN IDs (fallback)
- Season-level per-game stats (MPG, PPG, GP) & positions via ESPN public stats API
- Final game scores, win/loss, margin, team records, & ESPN boxscore URLs
- Transparent Cursedness Score (0-100) + Pain Tier + Context Tags
- League-wide awards & insights (Most Cursed Franchises, Tank Commanders, Miracle Upsets)

Outputs:
- data/enriched-lineups.json
- web/public/data/lineups.json
"""

from __future__ import annotations

import glob
import json
import os
import re
import unicodedata
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime
from typing import Any

import requests
from nba_api.stats.static import players as nba_static_players

# ESPN uses slightly different abbreviations for a few NBA teams
ESPN_TO_NBA_ABBR = {
    "GS": "GSW",
    "NO": "NOP",
    "NY": "NYK",
    "SA": "SAS",
    "UTAH": "UTA",
    "WSH": "WAS",
    "PHO": "PHX",
}

NBA_TEAMS = {
    "ATL": "Atlanta Hawks",
    "BOS": "Boston Celtics",
    "BKN": "Brooklyn Nets",
    "CHA": "Charlotte Hornets",
    "CHI": "Chicago Bulls",
    "CLE": "Cleveland Cavaliers",
    "DAL": "Dallas Mavericks",
    "DEN": "Denver Nuggets",
    "DET": "Detroit Pistons",
    "GSW": "Golden State Warriors",
    "HOU": "Houston Rockets",
    "IND": "Indiana Pacers",
    "LAC": "Los Angeles Clippers",
    "LAL": "Los Angeles Lakers",
    "MEM": "Memphis Grizzlies",
    "MIA": "Miami Heat",
    "MIL": "Milwaukee Bucks",
    "MIN": "Minnesota Timberwolves",
    "NOP": "New Orleans Pelicans",
    "NYK": "New York Knicks",
    "OKC": "Oklahoma City Thunder",
    "ORL": "Orlando Magic",
    "PHI": "Philadelphia 76ers",
    "PHX": "Phoenix Suns",
    "POR": "Portland Trail Blazers",
    "SAC": "Sacramento Kings",
    "SAS": "San Antonio Spurs",
    "TOR": "Toronto Raptors",
    "UTA": "Utah Jazz",
    "WAS": "Washington Wizards",
}

# Approximate final 10 days of each regular season (for End-of-Season Rest tag)
SEASON_END_CUTOFF = {
    "2019-20": "2020-08-08",
    "2020-21": "2021-05-08",
    "2021-22": "2022-04-02",
    "2022-23": "2023-04-01",
    "2023-24": "2024-04-06",
    "2024-25": "2025-04-05",
    "2025-26": "2026-04-04",
}

# Known name aliases between NBA API and ESPN/static DB
NAME_ALIASES = {
    "nic claxton": "nicolas claxton",
    "gg jackson": "gg jackson ii",
    "gg jackson ii": "gg jackson",
    "kj martin": "kenyon martin jr",
    "kenyon martin jr": "kj martin",
    "pj washington": "p j washington",
    "pj tucker": "p j tucker",
    "oj anunoby": "og anunoby",
    "herb jones": "herbert jones",
    "xavier tillman sr": "xavier tillman",
    "xavier tillman": "xavier tillman sr",
    "robert williams": "robert williams iii",
    "kevin knox": "kevin knox ii",
    "troy brown": "troy brown jr",
    "gary trent": "gary trent jr",
    "wendell moore": "wendell moore jr",
    "patrick baldwin": "patrick baldwin jr",
    "craig porter": "craig porter jr",
    "brandon boston": "brandon boston jr",
    "david duke": "david duke jr",
    "kenneth lofton": "kenneth lofton jr",
    "ron harper": "ron harper jr",
    "marcus morris": "marcus morris sr",
    "kelly oubre": "kelly oubre jr",
    "trey murphy": "trey murphy iii",
    "derrick jones": "derrick jones jr",
    "lonnie walker": "lonnie walker iv",
    "gary payton": "gary payton ii",
    "otto porter": "otto porter jr",
    "michael porter": "michael porter jr",
    "jaren jackson": "jaren jackson jr",
    "wendell carter": "wendell carter jr",
    "larry nance": "larry nance jr",
    "dennis smith": "dennis smith jr",
    "nick smith": "nick smith jr",
    "vince williams": "vince williams jr",
    "scotty pippen": "scotty pippen jr",
    "aj green": "a j green",
    "aj griffin": "a j griffin",
    "aj lawson": "a j lawson",
    "jt thor": "j t thor",
    "dj wilson": "d j wilson",
    "ej liddell": "e j liddell",
    "jd davison": "j d davison",
    "kj simpson": "k j simpson",
    "rj barrett": "r j barrett",
    "rj hampton": "r j hampton",
    "tj mcconnell": "t j mcconnell",
    "tj warren": "t j warren",
    "mo bamba": "mohamed bamba",
    "svi mykhailiuk": "sviatoslav mykhailiuk",
    "nah shon hyland": "bones hyland",
    "bones hyland": "nah shon hyland",
    "cam thomas": "cameron thomas",
    "cam payne": "cameron payne",
    "cam reddish": "cameron reddish",
    "cam johnson": "cameron johnson",
    "jeff dowtin": "jeff dowtin jr",
    "greg brown": "greg brown iii",
    "duane washington": "duane washington jr",
    "charlie brown": "charlie brown jr",
    "danuel house": "danuel house jr",
    "terence davis": "terence davis ii",
    "john butler": "john butler jr",
    "tyty washington": "tyty washington jr",
    "dereck lively": "dereck lively ii",
    "andre jackson": "andre jackson jr",
    "ricky council": "ricky council iv",
    "terquavion smith": "terquavion smith",
    "alex sarr": "alexandre sarr",
    "bub carrington": "carlton carrington",
    "ron holland": "ronald holland ii",
    "tristan da silva": "tristan da silva",
}

SESSION = requests.Session()
SESSION.headers.update({"User-Agent": "nba-hall-of-pain-enricher/1.0"})


def normalize_name(name: str) -> str:
    nfkd = unicodedata.normalize("NFKD", name)
    ascii_str = "".join(c for c in nfkd if not unicodedata.combining(c))
    ascii_str = ascii_str.lower().replace("'", " ").replace(".", " ").replace("-", " ")
    ascii_str = re.sub(r"\s+", " ", ascii_str).strip()
    return ascii_str


def strip_suffix(norm_name: str) -> str:
    return re.sub(r"\s+(jr|sr|ii|iii|iv)$", "", norm_name).strip()


def build_nba_player_index() -> tuple[dict[str, int], dict[str, int]]:
    exact: dict[str, int] = {}
    nosuffix: dict[str, int] = {}
    # Prefer active players when names collide (e.g. Gary Payton vs Gary Payton II)
    all_players = sorted(
        nba_static_players.get_players(),
        key=lambda p: (0 if p.get("is_active") else 1, -p["id"]),
    )
    for p in all_players:
        norm = normalize_name(p["full_name"])
        if norm not in exact:
            exact[norm] = p["id"]
        ns = strip_suffix(norm)
        if ns not in nosuffix:
            nosuffix[ns] = p["id"]
    return exact, nosuffix


def lookup_nba_id(name: str, exact: dict[str, int], nosuffix: dict[str, int]) -> int | None:
    norm = normalize_name(name)
    if norm in exact:
        return exact[norm]
    alias = NAME_ALIASES.get(norm)
    if alias and alias in exact:
        return exact[alias]
    ns = strip_suffix(norm)
    if ns in exact:
        return exact[ns]
    if ns in nosuffix:
        return nosuffix[ns]
    if alias:
        ans = strip_suffix(alias)
        if ans in nosuffix:
            return nosuffix[ans]
    return None


def season_to_espn_year(season: str) -> int:
    # "2024-25" -> 2025
    start_year = int(season.split("-")[0])
    return start_year + 1


def date_to_season(date_str: str) -> str:
    dt = datetime.strptime(date_str, "%Y-%m-%d")
    # 2019-20 NBA Bubble ended in Oct 2020; regular season bubble games were Jul-Aug 2020
    if dt.year == 2020 and dt.month in (7, 8, 9):
        return "2019-20"
    if dt.month >= 10:
        return f"{dt.year}-{str(dt.year + 1)[-2:]}"
    return f"{dt.year - 1}-{str(dt.year)[-2:]}"


def fetch_espn_season_stats(season: str) -> dict[str, dict[str, Any]]:
    """Fetch season per-game stats (GP, MPG, PPG, pos, espn_id) for all players from ESPN."""
    espn_year = season_to_espn_year(season)
    stats_by_norm: dict[str, dict[str, Any]] = {}
    page = 1
    total_pages = 1

    while page <= total_pages:
        url = (
            f"https://site.web.api.espn.com/apis/common/v3/sports/basketball/nba/"
            f"statistics/byathlete?season={espn_year}&seasontype=2&limit=200&page={page}"
        )
        resp = SESSION.get(url, timeout=20)
        resp.raise_for_status()
        payload = resp.json()

        pagination = payload.get("pagination", {})
        total_pages = pagination.get("pages", 1)

        cat_indices: dict[str, dict[str, int]] = {}
        for cat in payload.get("categories", []):
            cat_indices[cat["name"]] = {n: i for i, n in enumerate(cat.get("names", []))}

        for item in payload.get("athletes", []):
            ath = item.get("athlete", {})
            name = ath.get("displayName", "")
            espn_id = ath.get("id")
            pos = ath.get("position", {}).get("abbreviation", "")

            gp = None
            mpg = None
            ppg = None
            for c in item.get("categories", []):
                cname = c["name"]
                totals = c.get("totals", [])
                idx_map = cat_indices.get(cname, {})
                if cname == "general":
                    if "gamesPlayed" in idx_map and idx_map["gamesPlayed"] < len(totals):
                        gp = _safe_float(totals[idx_map["gamesPlayed"]])
                    if "avgMinutes" in idx_map and idx_map["avgMinutes"] < len(totals):
                        mpg = _safe_float(totals[idx_map["avgMinutes"]])
                elif cname == "offensive":
                    if "avgPoints" in idx_map and idx_map["avgPoints"] < len(totals):
                        ppg = _safe_float(totals[idx_map["avgPoints"]])

            record = {
                "espn_id": str(espn_id) if espn_id else None,
                "name": name,
                "pos": simplify_pos(pos),
                "raw_pos": pos,
                "gp": int(round(gp)) if gp is not None else 0,
                "mpg": round(mpg, 1) if mpg is not None else 0.0,
                "ppg": round(ppg, 1) if ppg is not None else 0.0,
            }
            norm = normalize_name(name)
            stats_by_norm[norm] = record
            ns = strip_suffix(norm)
            if ns not in stats_by_norm:
                stats_by_norm[ns] = record

        page += 1

    print(f"  [{season}] Loaded {len(stats_by_norm)} player stat entries from ESPN")
    return stats_by_norm


def _safe_float(val: Any) -> float | None:
    try:
        return float(val)
    except (TypeError, ValueError):
        return None


def simplify_pos(pos: str) -> str:
    p = (pos or "").upper()
    if p in ("PG", "SG", "G"):
        return "G"
    if p in ("SF", "PF", "F"):
        return "F"
    if p == "C":
        return "C"
    return "F"


def normalize_espn_abbr(abbr: str) -> str:
    a = abbr.upper()
    return ESPN_TO_NBA_ABBR.get(a, a)


def fetch_scoreboard_for_date(date_str: str) -> tuple[str, dict[tuple[str, str], dict[str, Any]]]:
    """Fetch all NBA games on YYYY-MM-DD from ESPN scoreboard."""
    compact = date_str.replace("-", "")
    url = f"https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard?dates={compact}"
    games: dict[tuple[str, str], dict[str, Any]] = {}
    try:
        resp = SESSION.get(url, timeout=15)
        resp.raise_for_status()
        data = resp.json()
        for ev in data.get("events", []):
            eid = ev.get("id")
            comps = ev.get("competitions", [])
            if not comps:
                continue
            competitors = comps[0].get("competitors", [])
            if len(competitors) != 2:
                continue

            parsed = []
            for comp in competitors:
                abbr = normalize_espn_abbr(comp["team"]["abbreviation"])
                score = int(comp.get("score") or 0)
                winner = bool(comp.get("winner", False))
                rec = ""
                if comp.get("records"):
                    rec = comp["records"][0].get("summary", "")
                parsed.append({
                    "abbr": abbr,
                    "score": score,
                    "winner": winner,
                    "record": rec,
                    "home": comp.get("homeAway") == "home",
                })

            for i in (0, 1):
                t = parsed[i]
                o = parsed[1 - i]
                games[(t["abbr"], o["abbr"])] = {
                    "espn_event_id": str(eid),
                    "team_score": t["score"],
                    "opponent_score": o["score"],
                    "win": t["winner"] if (t["score"] != o["score"]) else (t["score"] > o["score"]),
                    "margin": t["score"] - o["score"],
                    "team_record": t["record"],
                    "opponent_record": o["record"],
                    "boxscore_url": f"https://www.espn.com/nba/boxscore/_/gameId/{eid}",
                }
    except Exception as e:
        print(f"  [warn] scoreboard fetch failed for {date_str}: {e}")
    return date_str, games


def fetch_indiana_pacers_cursed_games(
    season_stats: dict[str, dict[str, dict[str, Any]]],
    nba_exact: dict[str, int],
    nba_nosuffix: dict[str, int],
) -> list[dict[str, Any]]:
    """Fetch a few genuine Indiana Pacers late-season/rest cursed starting lineups so all 30/30 teams appear."""
    # Known Pacers rest / tanking dates across 2022-25
    candidate_dates = [
        ("2025-04-13", "2024-25"),
        ("2025-04-11", "2024-25"),
        ("2023-04-09", "2022-23"),
        ("2023-04-07", "2022-23"),
        ("2023-04-05", "2022-23"),
    ]
    found: list[dict[str, Any]] = []
    for date_str, season in candidate_dates:
        _, games = fetch_scoreboard_for_date(date_str)
        for (team, opp), ginfo in games.items():
            if team != "IND":
                continue
            eid = ginfo["espn_event_id"]
            try:
                summ = SESSION.get(
                    f"https://site.api.espn.com/apis/site/v2/sports/basketball/nba/summary?event={eid}",
                    timeout=15,
                ).json()
                bs = summ.get("boxscore", {}).get("players", [])
                for team_block in bs:
                    if normalize_espn_abbr(team_block["team"]["abbreviation"]) != "IND":
                        continue
                    athletes = team_block["statistics"][0]["athletes"]
                    starters = []
                    for a in athletes:
                        if a.get("starter"):
                            aname = a["athlete"]["displayName"]
                            apos = simplify_pos(a["athlete"].get("position", {}).get("abbreviation", "F"))
                            nid = lookup_nba_id(aname, nba_exact, nba_nosuffix)
                            starters.append([apos, aname, nid])
                    if len(starters) == 5:
                        # Check if genuinely fringe (avg_mpg < 23)
                        sstats = season_stats.get(season, {})
                        mpgs = []
                        for _, sname, _ in starters:
                            st = lookup_espn_stat(sname, sstats)
                            mpgs.append(st["mpg"] if st else 10.0)
                        if sum(mpgs) / 5.0 < 23.5:
                            # Determine home/away from competition
                            is_home = False
                            for comp in summ.get("header", {}).get("competitions", [{}])[0].get("competitors", []):
                                if normalize_espn_abbr(comp["team"]["abbreviation"]) == "IND":
                                    is_home = comp.get("homeAway") == "home"
                            found.append({
                                "team": "IND",
                                "opponent": opp,
                                "is_home": is_home,
                                "date": date_str,
                                "season": season,
                                "starters": starters,
                            })
            except Exception as e:
                print(f"  [warn] IND summary fetch failed for {date_str}: {e}")
    print(f"  Added {len(found)} Indiana Pacers lineups for full 30/30 franchise coverage")
    return found


def lookup_espn_stat(name: str, stats_map: dict[str, dict[str, Any]]) -> dict[str, Any] | None:
    norm = normalize_name(name)
    if norm in stats_map:
        return stats_map[norm]
    alias = NAME_ALIASES.get(norm)
    if alias and alias in stats_map:
        return stats_map[alias]
    ns = strip_suffix(norm)
    if ns in stats_map:
        return stats_map[ns]
    if alias:
        ans = strip_suffix(alias)
        if ans in stats_map:
            return stats_map[ans]
    return None


def compute_cursed_metrics(starters_enriched: list[dict[str, Any]]) -> dict[str, Any]:
    n = max(len(starters_enriched), 1)
    avg_mpg = round(sum(p["mpg"] for p in starters_enriched) / n, 1)
    combined_ppg = round(sum(p["ppg"] for p in starters_enriched), 1)
    avg_gp = round(sum(p["gp"] for p in starters_enriched) / n, 1)
    fringe_count = sum(1 for p in starters_enriched if p["mpg"] < 18.0 or p["gp"] < 25)
    two_way_count = sum(1 for p in starters_enriched if p["gp"] < 20)

    # Transparent 0-100 Cursedness Score
    # 1) Low-minute factor (0-45): typical NBA starter plays ~30.5 MPG
    mpg_score = max(0.0, min(1.0, (30.5 - avg_mpg) / 18.5)) * 45.0
    # 2) Low-scoring factor (0-35): typical starting 5 averages ~76 combined PPG
    ppg_score = max(0.0, min(1.0, (76.0 - combined_ppg) / 52.0)) * 35.0
    # 3) Obscurity / fringe roster factor (0-20): GP scarcity + fringe starter count
    gp_scarcity = max(0.0, min(1.0, (66.0 - avg_gp) / 48.0)) * 12.0
    fringe_bonus = (fringe_count / 5.0) * 8.0
    obscurity_score = gp_scarcity + fringe_bonus

    total = round(max(1.0, min(99.9, mpg_score + ppg_score + obscurity_score)), 1)

    if total >= 85:
        tier = "Certified Sicko Classic"
    elif total >= 72:
        tier = "Hall of Pain"
    elif total >= 58:
        tier = "Real Fan Test"
    else:
        tier = "Bench Mob Special"

    return {
        "cursed_score": total,
        "pain_tier": tier,
        "avg_mpg": avg_mpg,
        "combined_ppg": combined_ppg,
        "avg_gp": avg_gp,
        "fringe_count": fringe_count,
        "two_way_count": two_way_count,
        "score_breakdown": {
            "minutes_index": round(mpg_score, 1),
            "scoring_index": round(ppg_score, 1),
            "obscurity_index": round(obscurity_score, 1),
        },
    }


def assign_tags(entry: dict[str, Any]) -> list[str]:
    tags: list[str] = []
    date_str = entry["date"]
    season = entry["season"]
    win = entry.get("win")
    margin = entry.get("margin")
    cursed = entry["cursed_score"]

    # Era / timing tags
    if date_str.startswith("2020-07") or date_str.startswith("2020-08"):
        tags.append("The Bubble")
    elif date_str >= SEASON_END_CUTOFF.get(season, "9999-99-99"):
        tags.append("End-of-Season Rest")
    else:
        tags.append("Mid-Season Chaos")

    # Outcome tags
    if win is True:
        tags.append("Miracle W")
    elif margin is not None and margin <= -20:
        tags.append("Blowout Pain")

    # Roster tags
    if entry.get("two_way_count", 0) >= 2:
        tags.append("G-League Call-Up")
    if cursed >= 85:
        tags.append("Sicko Classic")

    # Tanking team check from team record
    rec = entry.get("team_record", "")
    if "-" in rec:
        parts = rec.split("-")
        if len(parts) == 2 and parts[0].isdigit() and parts[1].isdigit():
            w, l = int(parts[0]), int(parts[1])
            if (w + l) >= 35 and (w / (w + l)) < 0.30:
                tags.append("Tank Mode")

    return tags


def load_raw_lineups() -> list[dict[str, Any]]:
    """Merge and deduplicate all raw JSON files in data/. Prefer richer new-*.json entries."""
    by_key: dict[tuple[str, str], dict[str, Any]] = {}

    # Load older files first (starters as strings)
    legacy_files = sorted(
        p for p in glob.glob("data/*.json")
        if not os.path.basename(p).startswith(("new-", "enriched-"))
    )
    new_files = sorted(glob.glob("data/new-*.json"))

    for path in legacy_files + new_files:
        try:
            with open(path, "r", encoding="utf-8") as f:
                rows = json.load(f)
        except Exception as e:
            print(f"Skipping {path}: {e}")
            continue

        is_new = os.path.basename(path).startswith("new-")
        for row in rows:
            team = row.get("team")
            date_str = row.get("date")
            if not team or not date_str or team not in NBA_TEAMS:
                continue
            key = (team, date_str)
            # If already present from new-* file, keep it
            if key in by_key and not is_new:
                continue
            season = row.get("season") or date_to_season(date_str)
            starters_raw = row.get("starters", [])
            if len(starters_raw) != 5:
                continue

            normalized_starters = []
            for s in starters_raw:
                if isinstance(s, list) and len(s) >= 3:
                    normalized_starters.append([simplify_pos(s[0]), s[1], s[2]])
                elif isinstance(s, str):
                    normalized_starters.append(["", s, None])
            if len(normalized_starters) == 5:
                by_key[key] = {
                    "team": team,
                    "opponent": row["opponent"],
                    "is_home": bool(row.get("is_home", False)),
                    "date": date_str,
                    "season": season,
                    "starters": normalized_starters,
                }

    print(f"Merged {len(by_key)} unique raw lineups from data/*.json")
    return list(by_key.values())


def build_insights(lineups: list[dict[str, Any]]) -> dict[str, Any]:
    team_groups: dict[str, list[dict[str, Any]]] = defaultdict(list)
    player_appearances: Counter[tuple[str, int | None, str | None]] = Counter()
    player_teams: dict[str, set[str]] = defaultdict(set)
    season_counts: Counter[str] = Counter()

    for l in lineups:
        team_groups[l["team"]].append(l)
        season_counts[l["season"]] += 1
        for p in l["starters"]:
            player_appearances[(p["name"], p["nba_id"], p["espn_id"])] += 1
            player_teams[p["name"]].add(l["team"])

    franchises = []
    for abbr, items in team_groups.items():
        avg_c = round(sum(x["cursed_score"] for x in items) / len(items), 1)
        max_item = max(items, key=lambda x: x["cursed_score"])
        wins = sum(1 for x in items if x.get("win") is True)
        franchises.append({
            "team": abbr,
            "name": NBA_TEAMS[abbr],
            "count": len(items),
            "avg_cursed_score": avg_c,
            "max_cursed_score": max_item["cursed_score"],
            "miracle_wins": wins,
            "top_lineup_id": max_item["id"],
        })
    franchises.sort(key=lambda x: (-x["count"], -x["avg_cursed_score"]))

    tank_commanders = []
    for (pname, nid, eid), count in player_appearances.most_common(12):
        tank_commanders.append({
            "name": pname,
            "nba_id": nid,
            "espn_id": eid,
            "appearances": count,
            "teams": sorted(player_teams[pname]),
        })

    miracle_upsets = sorted(
        [l for l in lineups if l.get("win") is True],
        key=lambda x: (-x["cursed_score"], -(x.get("margin") or 0)),
    )[:10]

    worst_blowouts = sorted(
        [l for l in lineups if l.get("margin") is not None and l["margin"] < 0],
        key=lambda x: (x["margin"], -x["cursed_score"]),
    )[:10]

    return {
        "total_lineups": len(lineups),
        "total_franchises": len(team_groups),
        "seasons": sorted(season_counts.keys()),
        "season_counts": dict(sorted(season_counts.items())),
        "total_miracle_wins": sum(1 for l in lineups if l.get("win") is True),
        "avg_cursed_score": round(sum(l["cursed_score"] for l in lineups) / max(len(lineups), 1), 1),
        "most_cursed_franchises": franchises,
        "tank_commanders": tank_commanders,
        "miracle_upset_ids": [x["id"] for x in miracle_upsets],
        "worst_blowout_ids": [x["id"] for x in worst_blowouts],
    }


def main():
    print("1. Loading NBA static player ID index...")
    nba_exact, nba_nosuffix = build_nba_player_index()

    print("2. Merging raw lineup files...")
    raw_lineups = load_raw_lineups()

    seasons_needed = sorted({r["season"] for r in raw_lineups} | {"2022-23", "2024-25"})
    print(f"3. Fetching season stats from ESPN for {seasons_needed}...")
    season_stats: dict[str, dict[str, dict[str, Any]]] = {}
    for s in seasons_needed:
        try:
            season_stats[s] = fetch_espn_season_stats(s)
        except Exception as e:
            print(f"  [warn] failed stats for {s}: {e}")
            season_stats[s] = {}

    # Ensure Indiana Pacers (IND) is represented for 30/30 franchise coverage
    existing_teams = {r["team"] for r in raw_lineups}
    if "IND" not in existing_teams:
        print("4. Fetching Indiana Pacers cursed lineups for 30/30 franchise coverage...")
        ind_lineups = fetch_indiana_pacers_cursed_games(season_stats, nba_exact, nba_nosuffix)
        raw_lineups.extend(ind_lineups)

    unique_dates = sorted({r["date"] for r in raw_lineups})
    print(f"5. Fetching final game scores & records for {len(unique_dates)} dates from ESPN...")
    scoreboards: dict[str, dict[tuple[str, str], dict[str, Any]]] = {}
    with ThreadPoolExecutor(max_workers=10) as ex:
        futures = {ex.submit(fetch_scoreboard_for_date, d): d for d in unique_dates}
        done = 0
        for fut in as_completed(futures):
            d_str, games_map = fut.result()
            scoreboards[d_str] = games_map
            done += 1
            if done % 30 == 0 or done == len(unique_dates):
                print(f"  Fetched {done}/{len(unique_dates)} dates")

    print("6. Computing Cursedness Scores, tags, and enriching starters...")
    enriched: list[dict[str, Any]] = []
    pos_order = {"G": 0, "F": 1, "C": 2}
    missing_ids = 0
    matched_games = 0

    for row in raw_lineups:
        season = row["season"]
        sstats = season_stats.get(season, {})
        starters_out = []

        for pos, name, existing_id in row["starters"]:
            est = lookup_espn_stat(name, sstats)
            nid = existing_id or lookup_nba_id(name, nba_exact, nba_nosuffix)
            if nid is None:
                missing_ids += 1
            final_pos = pos or (est["pos"] if est else "F")
            mpg = est["mpg"] if est else 12.0
            ppg = est["ppg"] if est else 4.5
            gp = est["gp"] if est else 15
            espn_id = est["espn_id"] if est else None

            starters_out.append({
                "pos": final_pos,
                "name": name,
                "nba_id": nid,
                "espn_id": espn_id,
                "mpg": mpg,
                "ppg": ppg,
                "gp": gp,
                "is_fringe": bool(mpg < 18.0 or gp < 25),
            })

        starters_out.sort(key=lambda p: (pos_order.get(p["pos"], 3), -p["mpg"]))
        metrics = compute_cursed_metrics(starters_out)

        ginfo = scoreboards.get(row["date"], {}).get((row["team"], row["opponent"]))
        if ginfo:
            matched_games += 1

        lineup_id = f"{row['team'].lower()}-{row['date']}-{row['opponent'].lower()}"
        entry = {
            "id": lineup_id,
            "team": row["team"],
            "team_name": NBA_TEAMS[row["team"]],
            "opponent": row["opponent"],
            "opponent_name": NBA_TEAMS.get(row["opponent"], row["opponent"]),
            "is_home": row["is_home"],
            "date": row["date"],
            "season": season,
            "starters": starters_out,
            "team_score": ginfo["team_score"] if ginfo else None,
            "opponent_score": ginfo["opponent_score"] if ginfo else None,
            "win": ginfo["win"] if ginfo else None,
            "margin": ginfo["margin"] if ginfo else None,
            "team_record": ginfo["team_record"] if ginfo else None,
            "opponent_record": ginfo["opponent_record"] if ginfo else None,
            "boxscore_url": ginfo["boxscore_url"] if ginfo else None,
            **metrics,
        }
        entry["tags"] = assign_tags(entry)
        enriched.append(entry)

    # Sort highest cursed_score first
    enriched.sort(key=lambda x: (-x["cursed_score"], x["date"]))
    insights = build_insights(enriched)

    output = {
        "generated_at": datetime.utcnow().strftime("%Y-%m-%dT%H:%M:%SZ"),
        "methodology": {
            "description": (
                "Cursedness Score (0-100) measures how far a starting five deviates from a "
                "normal NBA starting lineup using season-level MPG (45%), combined PPG (35%), "
                "and roster obscurity / games played (20%)."
            ),
            "weights": {"minutes_index": 45, "scoring_index": 35, "obscurity_index": 20},
        },
        "insights": insights,
        "lineups": enriched,
    }

    os.makedirs("data", exist_ok=True)
    os.makedirs("web/public/data", exist_ok=True)

    for out_path in ("data/enriched-lineups.json", "web/public/data/lineups.json"):
        with open(out_path, "w", encoding="utf-8") as f:
            json.dump(output, f, indent=2, ensure_ascii=False)

    print(
        f"\nDone! Enriched {len(enriched)} lineups across {insights['total_franchises']} franchises.\n"
        f"  Matched game scores: {matched_games}/{len(enriched)}\n"
        f"  Starters missing NBA ID: {missing_ids}\n"
        f"  Top 3 Most Cursed:\n"
        + "\n".join(
            f"    {i+1}. [{x['cursed_score']}] {x['team']} ({x['date']}) vs {x['opponent']} "
            f"{'W' if x['win'] else 'L'} {x['team_score']}-{x['opponent_score']} — "
            + ", ".join(s['name'] for s in x['starters'])
            for i, x in enumerate(enriched[:5])
        )
    )


if __name__ == "__main__":
    main()
