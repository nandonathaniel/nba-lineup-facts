import discord
from discord.ext import commands, tasks
from dotenv import load_dotenv
import json
import random
import os
from datetime import time, timezone

load_dotenv()
TOKEN = os.getenv("DISCORD_TOKEN")
DAILY_CHANNEL_ID = int(os.getenv("DAILY_CHANNEL_ID", "0"))
DAILY_HOUR_ET = int(os.getenv("DAILY_HOUR_ET", "9"))

intents = discord.Intents.default()
intents.message_content = True
bot = commands.Bot(command_prefix="!", intents=intents)

SEASON_FILES = {
    "2019-20": "data/new-2019-20.json",
    "2020-21": "data/new-2020-21.json",
    "2021-22": "data/new-2021-22.json",
    "2022-23": "data/new-2022-23.json",
    "2023-24": "data/new-2023-24.json",
    "2024-25": "data/new-2024-25.json",
    "2025-26": "data/new-2025-26.json",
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

TEAM_COLORS = {
    "ATL": 0xE03A3E, "BOS": 0x007A33, "BKN": 0x000000,
    "CHA": 0x1D1160, "CHI": 0xCE1141, "CLE": 0x860038,
    "DAL": 0x00538C, "DEN": 0x0E2240, "DET": 0xC8102E,
    "GSW": 0x1D428A, "HOU": 0xCE1141, "IND": 0x002D62,
    "LAC": 0xC8102E, "LAL": 0x552583, "MEM": 0x5D76A9,
    "MIA": 0x98002E, "MIL": 0x00471B, "MIN": 0x0C2340,
    "NOP": 0x0C2340, "NYK": 0xF58426, "OKC": 0x007AC1,
    "ORL": 0x0077C0, "PHI": 0x006BB6, "PHX": 0x1D1160,
    "POR": 0xE03A3E, "SAC": 0x5A2D81, "SAS": 0xC4CED4,
    "TOR": 0xCE1141, "UTA": 0x002B5C, "WAS": 0x002B5C,
}

HEADSHOT_URL = "https://cdn.nba.com/headshots/nba/latest/260x190/{player_id}.png"
TEAM_LOGO_URL = "https://a.espncdn.com/i/teamlogos/nba/500/{abbr}.png"

POSITION_LABEL = {"G": "Guard", "F": "Forward", "C": "Center"}

all_lineups: list[dict] = []
lineups_by_season: dict[str, list[dict]] = {}


def load_all_lineups():
    for season, path in SEASON_FILES.items():
        try:
            with open(path, "r", encoding="utf-8") as f:
                data = json.load(f)
            lineups_by_season[season] = data
            for entry in data:
                entry["season"] = season
            all_lineups.extend(data)
        except FileNotFoundError:
            pass
        except Exception as e:
            print(f"Failed to load {season}: {e}")


def build_embed(lineup: dict) -> discord.Embed:
    team = lineup["team"]
    team_name = NBA_TEAMS[team]
    opponent_name = NBA_TEAMS[lineup["opponent"]]
    date = lineup["date"]
    season = lineup.get("season", "")

    if lineup["is_home"]:
        matchup = f"{team_name} vs. {opponent_name}"
    else:
        matchup = f"{team_name} @ {opponent_name}"

    color = TEAM_COLORS.get(team, 0x5865F2)

    embed = discord.Embed(
        title="🏀 NBA Strange Lineup of the Day",
        description=(
            f"### {matchup}\n"
            f"📅 {date}  •  {season} Season\n\n"
            f"*Yes, this was a real NBA starting lineup.*"
        ),
        color=color,
    )

    position_order = {"G": 0, "F": 1, "C": 2}
    sorted_starters = sorted(
        lineup["starters"], key=lambda x: position_order.get(x[0], 3)
    )

    starters_text = ""
    for pos, name, _ in sorted_starters:
        label = POSITION_LABEL.get(pos, pos)
        starters_text += f"**{label}** — {name}\n"

    embed.add_field(name="Starting Five", value=starters_text, inline=False)

    # Team logo as thumbnail, first player headshot as main image
    embed.set_thumbnail(url=TEAM_LOGO_URL.format(abbr=team.lower()))
    first_player_id = sorted_starters[0][2]
    embed.set_image(url=HEADSHOT_URL.format(player_id=first_player_id))

    return embed


@bot.event
async def on_ready():
    load_all_lineups()
    print(f"Bot online as {bot.user} — {len(all_lineups)} lineups loaded across {len(lineups_by_season)} seasons")
    if DAILY_CHANNEL_ID:
        daily_post.start()
    else:
        print("DAILY_CHANNEL_ID not set — daily post disabled")


@tasks.loop(time=time(hour=(DAILY_HOUR_ET + 4) % 24, tzinfo=timezone.utc))
async def daily_post():
    channel = bot.get_channel(DAILY_CHANNEL_ID)
    if channel is None:
        print(f"Channel {DAILY_CHANNEL_ID} not found")
        return
    lineup = random.choice(all_lineups)
    await channel.send(embed=build_embed(lineup))


@bot.command()
async def ping(ctx):
    await ctx.send("pong")


@bot.command(name="testdaily")
async def testdaily(ctx):
    lineup = random.choice(all_lineups)
    await ctx.send(embed=build_embed(lineup))


@bot.command(name="randomlineup")
async def randomlineup(ctx, season: str = "all"):
    if season == "all":
        pool = all_lineups
    elif season in lineups_by_season:
        pool = lineups_by_season[season]
    else:
        await ctx.send(f"Invalid season. Choose from: {', '.join(SEASON_FILES.keys())} or `all`")
        return

    lineup = random.choice(pool)
    await ctx.send(embed=build_embed(lineup))


bot.run(TOKEN)
