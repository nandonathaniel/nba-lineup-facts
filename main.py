"""
Collect historically strange / cursed NBA starting lineups for any regular season.

Supports two data sources:
  - espn (default): Fast, reliable ESPN public API (works cleanly for 2013-14 through 2025-26+)
  - nba: Official stats.nba.com via nba_api (slower, subject to rate limiting)

Usage:
  python main.py 2014-15                  # scrape 2014-15 via ESPN -> data/new-2014-15.json
  python main.py 2015-16 --max-mpg 22     # custom starter avg MPG threshold
  python main.py 2024-25 --source nba     # use nba_api fallback

After scraping a new season, run `python enrich.py` to update the web dataset.
"""

from __future__ import annotations

import argparse
import json
import os
import time
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import date, timedelta
from typing import Any

import requests

from enrich import (
    ESPN_TO_NBA_ABBR,
    NBA_TEAMS,
    build_nba_player_index,
    fetch_espn_season_stats,
    lookup_espn_stat,
    lookup_nba_id,
    normalize_espn_abbr,
    simplify_pos,
)

# Default filtering thresholds
MPG_THRESHOLD = 18.0       # averaged under 18 MPG that season
GP_THRESHOLD = 25          # appeared in fewer than 25 games all season
FRINGE_COUNT_THRESHOLD = 4 # at least 4 of 5 starters are fringe
AVG_MPG_FALLBACK = 20.5    # or overall starting-5 avg MPG is under 20.5

SESSION = requests.Session()
SESSION.headers.update({"User-Agent": "nba-hall-of-pain-collector/2.0"})


def season_date_range(season: str) -> tuple[date, date]:
    start_year = int(season.split("-")[0])
    # 2019-20 Bubble extended into August 2020; 2020-21 ran Dec-May
    if season == "2019-20":
        return date(2019, 10, 20), date(2020, 8, 16)
    if season == "2020-21":
        return date(2020, 12, 20), date(2021, 5, 18)
    return date(start_year, 10, 15), date(start_year + 1, 4, 20)


def fetch_espn_event_ids_for_date(d: date) -> list[tuple[str, str]]:
    """Returns list of (event_id, YYYY-MM-DD) for regular-season NBA games on date d."""
    compact = d.strftime("%Y%m%d")
    iso = d.strftime("%Y-%m-%d")
    url = f"https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard?dates={compact}"
    try:
        resp = SESSION.get(url, timeout=15)
        resp.raise_for_status()
        data = resp.json()
        out = []
        for ev in data.get("events", []):
            # seasontype 2 = Regular Season
            if ev.get("season", {}).get("type") != 2:
                continue
            status = ev.get("status", {}).get("type", {}).get("completed", False)
            if not status:
                continue
            out.append((str(ev["id"]), iso))
        return out
    except Exception:
        return []


def inspect_espn_game(
    event_id: str,
    game_date: str,
    season: str,
    sstats: dict[str, dict[str, Any]],
    nba_exact: dict[str, int],
    nba_nosuffix: dict[str, int],
    mpg_threshold: float,
    gp_threshold: int,
    fringe_threshold: int,
    avg_mpg_cap: float,
) -> list[dict[str, Any]]:
    url = f"https://site.api.espn.com/apis/site/v2/sports/basketball/nba/summary?event={event_id}"
    found = []
    try:
        resp = SESSION.get(url, timeout=15)
        resp.raise_for_status()
        summ = resp.json()

        comp = summ.get("header", {}).get("competitions", [{}])[0]
        competitors = comp.get("competitors", [])
        if len(competitors) != 2:
            return []

        home_abbr = ""
        away_abbr = ""
        for c in competitors:
            abbr = normalize_espn_abbr(c["team"]["abbreviation"])
            if c.get("homeAway") == "home":
                home_abbr = abbr
            else:
                away_abbr = abbr

        if home_abbr not in NBA_TEAMS or away_abbr not in NBA_TEAMS:
            return []

        for team_block in summ.get("boxscore", {}).get("players", []):
            team_abbr = normalize_espn_abbr(team_block["team"]["abbreviation"])
            if team_abbr not in NBA_TEAMS:
                continue
            stats_blocks = team_block.get("statistics", [])
            if not stats_blocks:
                continue

            starters = []
            fringe_count = 0
            mpgs = []
            for a in stats_blocks[0].get("athletes", []):
                if not a.get("starter"):
                    continue
                ath = a.get("athlete", {})
                name = ath.get("displayName", "")
                pos = simplify_pos(ath.get("position", {}).get("abbreviation", "F"))
                nid = lookup_nba_id(name, nba_exact, nba_nosuffix)
                st = lookup_espn_stat(name, sstats)
                mpg = st["mpg"] if st else 8.0
                gp = st["gp"] if st else 10
                mpgs.append(mpg)
                if mpg < mpg_threshold or gp < gp_threshold:
                    fringe_count += 1
                starters.append([pos, name, nid])

            if len(starters) != 5:
                continue

            avg_mpg = sum(mpgs) / 5.0
            if fringe_count >= fringe_threshold or avg_mpg <= avg_mpg_cap:
                is_home = team_abbr == home_abbr
                opponent = away_abbr if is_home else home_abbr
                found.append({
                    "team": team_abbr,
                    "opponent": opponent,
                    "is_home": is_home,
                    "date": game_date,
                    "season": season,
                    "starters": starters,
                })
    except Exception:
        return []
    return found


def collect_via_espn(
    season: str,
    mpg_threshold: float,
    gp_threshold: int,
    fringe_threshold: int,
    avg_mpg_cap: float,
    workers: int = 8,
) -> list[dict[str, Any]]:
    print(f"[{season}] Loading NBA static player index & ESPN season stats...")
    nba_exact, nba_nosuffix = build_nba_player_index()
    sstats = fetch_espn_season_stats(season)

    start_d, end_d = season_date_range(season)
    all_dates = []
    cur = start_d
    while cur <= end_d:
        all_dates.append(cur)
        cur += timedelta(days=1)

    print(f"[{season}] Discovering regular-season games across {len(all_dates)} calendar days...")
    events: list[tuple[str, str]] = []
    with ThreadPoolExecutor(max_workers=workers) as ex:
        futures = [ex.submit(fetch_espn_event_ids_for_date, d) for d in all_dates]
        for fut in as_completed(futures):
            events.extend(fut.result())

    # Deduplicate by event_id
    unique_events = list(dict.fromkeys(events))
    print(f"[{season}] Inspecting {len(unique_events)} games for cursed starting lineups...")

    lineups: list[dict[str, Any]] = []
    checked = 0
    with ThreadPoolExecutor(max_workers=workers) as ex:
        futures = [
            ex.submit(
                inspect_espn_game,
                eid,
                gdate,
                season,
                sstats,
                nba_exact,
                nba_nosuffix,
                mpg_threshold,
                gp_threshold,
                fringe_threshold,
                avg_mpg_cap,
            )
            for eid, gdate in unique_events
        ]
        for fut in as_completed(futures):
            lineups.extend(fut.result())
            checked += 1
            if checked % 100 == 0 or checked == len(unique_events):
                print(f"[{season}] Checked {checked}/{len(unique_events)} games — {len(lineups)} cursed lineups found")

    lineups.sort(key=lambda x: (x["date"], x["team"]), reverse=True)
    return lineups


def collect_via_nba_api(
    season: str,
    mpg_threshold: float,
    gp_threshold: int,
    fringe_threshold: int,
) -> list[dict[str, Any]]:
    from nba_api.stats.endpoints import (
        boxscoretraditionalv2,
        boxscoretraditionalv3,
        leaguedashplayerstats,
        leaguegamefinder,
    )
    from nba_api.stats.library.parameters import SeasonTypeAllStar

    print(f"[{season}] Fetching games via nba_api...")
    gf = leaguegamefinder.LeagueGameFinder(
        season_nullable=season, season_type_nullable=SeasonTypeAllStar.regular, timeout=30
    )
    games_raw = gf.get_data_frames()[0].to_dict("records")
    game_info_by_id = {g["GAME_ID"]: g for g in games_raw}
    game_ids = list(dict.fromkeys(
        g["GAME_ID"] for g in games_raw if g["TEAM_ABBREVIATION"] in NBA_TEAMS
    ))

    stats = leaguedashplayerstats.LeagueDashPlayerStats(
        season=season,
        season_type_all_star=SeasonTypeAllStar.regular,
        per_mode_detailed="PerGame",
        timeout=30,
    )
    rows = stats.get_data_frames()[0][["PLAYER_ID", "GP", "MIN"]].to_dict("records")
    player_stats = {r["PLAYER_ID"]: {"mpg": r["MIN"], "gp": r["GP"]} for r in rows}

    lineups = []
    for i, game_id in enumerate(game_ids):
        if i > 0 and i % 200 == 0:
            print(f"[{season}] Rate-limit pause (60s)...")
            time.sleep(60)
        try:
            if season >= "2025-26":
                box = boxscoretraditionalv3.BoxScoreTraditionalV3(game_id=game_id, timeout=30)
                raw = box.player_stats.get_data_frame().to_dict("records")
                players = [
                    {
                        "PLAYER_ID": p["personId"],
                        "PLAYER_NAME": p["nameI"],
                        "TEAM_ABBREVIATION": p["teamTricode"],
                        "START_POSITION": p["position"],
                    }
                    for p in raw
                ]
            else:
                box = boxscoretraditionalv2.BoxScoreTraditionalV2(game_id=game_id, timeout=30)
                players = box.get_data_frames()[0].to_dict("records")

            starters_by_team = defaultdict(list)
            for p in players:
                if p["START_POSITION"]:
                    starters_by_team[p["TEAM_ABBREVIATION"]].append(p)

            for team, starters in starters_by_team.items():
                fringe = sum(
                    1
                    for s in starters
                    if (
                        s["PLAYER_ID"] not in player_stats
                        or player_stats[s["PLAYER_ID"]]["mpg"] < mpg_threshold
                        or player_stats[s["PLAYER_ID"]]["gp"] < gp_threshold
                    )
                )
                if fringe < fringe_threshold:
                    continue
                ginfo = game_info_by_id[game_id]
                matchup = ginfo["MATCHUP"]
                if " @ " in matchup:
                    visitor, home = matchup.split(" @ ")
                else:
                    home, visitor = matchup.split(" vs. ")
                is_home = team == home
                opponent = visitor if is_home else home
                lineups.append({
                    "team": team,
                    "opponent": opponent,
                    "is_home": is_home,
                    "date": ginfo["GAME_DATE"],
                    "season": season,
                    "starters": [
                        [p["START_POSITION"], p["PLAYER_NAME"], p["PLAYER_ID"]]
                        for p in starters
                    ],
                })
            time.sleep(1)
        except Exception as e:
            print(f"[{season}] Error on {game_id}: {e}")
    return lineups


def main():
    parser = argparse.ArgumentParser(description="Collect cursed NBA starting lineups for a season")
    parser.add_argument("season", help='Season string, e.g. "2014-15" or "2024-25"')
    parser.add_argument("--source", choices=["espn", "nba"], default="espn", help="Data source (default: espn)")
    parser.add_argument("--out", help="Output JSON path (default: data/new-{season}.json)")
    parser.add_argument("--mpg", type=float, default=MPG_THRESHOLD, help="Fringe player MPG threshold")
    parser.add_argument("--gp", type=int, default=GP_THRESHOLD, help="Fringe player GP threshold")
    parser.add_argument("--fringe", type=int, default=FRINGE_COUNT_THRESHOLD, help="Min fringe starters (of 5)")
    parser.add_argument("--max-mpg", type=float, default=AVG_MPG_FALLBACK, help="Max starting-5 avg MPG fallback")
    parser.add_argument("--workers", type=int, default=8, help="Concurrent workers for ESPN source")
    args = parser.parse_args()

    out_path = args.out or f"data/new-{args.season}.json"
    os.makedirs(os.path.dirname(out_path) or ".", exist_ok=True)

    if args.source == "espn":
        lineups = collect_via_espn(
            args.season, args.mpg, args.gp, args.fringe, args.max_mpg, args.workers
        )
    else:
        lineups = collect_via_nba_api(args.season, args.mpg, args.gp, args.fringe)

    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(lineups, f, indent=2, ensure_ascii=False)

    print(f"\n[{args.season}] Saved {len(lineups)} cursed lineups to {out_path}")
    print("Next step: run `python enrich.py` to rebuild the enriched web dataset.")


if __name__ == "__main__":
    main()
