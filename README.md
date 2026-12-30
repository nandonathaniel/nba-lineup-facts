# 🏀 NBA Hall of Pain — The Cursed Starting Lineup Index

[![Live Demo](https://img.shields.io/badge/Live%20Demo-nba--hall--of--pain.vercel.app-F97316?style=for-the-badge&logo=vercel&logoColor=white)](https://nba-hall-of-pain.vercel.app)

> *"You're not a real fan unless you survived this starting five."*

👉 **Try it live:** **[https://nba-hall-of-pain.vercel.app](https://nba-hall-of-pain.vercel.app)**

An interactive museum, analytics index, and shareable meme-card studio showcasing the most baffling, injury-ravaged, tank-commanded starting lineups in modern NBA history — backed by verified box scores and a transparent **Cursedness Score (0–100)**.

---

## ✨ What's Inside

- **🏛️ Hall of Pain Explorer (`web/`)**
  - Browse **219+ verified cursed starting lineups** across **all 30 NBA franchises** (2019–2025).
  - Filter by franchise logo, player name, season, or context tag (`Mid-Season Chaos`, `Miracle W`, `Blowout Pain`, `G-League Call-Up`, `Tank Mode`, `The Bubble`, `End-of-Season Rest`).
  - Every lineup card includes **all 5 real player headshots**, final game score & team record, expandable score math breakdown, and a **Box Score Proof** link directly to ESPN.
- **🎨 One-Click Meme Card Studio**
  - Pure client-side HTML5 `<canvas>` renderer (1080×1080 Square or 1080×1350 Portrait PNG) with real CORS-enabled player headshots and team logos.
  - Built-in caption templates (*"Real Fan Gatekeep"*, *"Yes, Really Happened"*, *"I Survived Era"*, or custom text) + one-click copy caption for X / Discord.
- **🏆 The Cursed Lineup Index & Awards**
  - **Most Cursed Franchises** interactive leaderboard
  - **The Tank Commander Award** (players with the most starts in cursed lineups)
  - **Miracle Lineups** (highest Cursedness Score starting fives that somehow *won*)
  - **Worst Blowout Pain** (biggest margins of defeat)
- **🤖 Bonus Discord Bot (`bot.py`)**
  - Posts a daily strange lineup embed and supports `!randomlineup [season]`.

---

## 📊 How the Cursedness Score Works (0–100)

Instead of a simple binary filter, every starting five is scored transparently on how far it deviates from a standard NBA starting rotation using season-level averages:

| Component | Weight | What It Measures |
| :--- | :---: | :--- |
| **Minutes Scarcity** | **45%** | How far the starting five's average season MPG falls below a typical ~30.5 MPG NBA starter |
| **Scoring Drought** | **35%** | How far the starting five's combined season PPG falls below a typical ~76 PPG starting unit |
| **Roster Obscurity** | **20%** | Rewards two-way contracts, 10-day call-ups, and fringe players with low season Games Played (GP) |

**Pain Tiers:**
- `85.0 – 99.9` → **Certified Sicko Classic**
- `72.0 – 84.9` → **Hall of Pain**
- `58.0 – 71.9` → **Real Fan Test**
- `< 58.0` → **Bench Mob Special**

---

## 🚀 Quick Start

### 1. Run the Web App Locally

```bash
cd web
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

### 2. Scrape More Historical Seasons (e.g. 2014–15 Lakers / Process 76ers)

The collector supports any historical season via the fast ESPN public API (with `nba_api` available via `--source nba`):

```bash
pip install -r requirements.txt

# Collect a classic tank era season
python main.py 2014-15
python main.py 2015-16

# Enrich all data files, compute Cursedness Scores & awards, and update web/public/data/lineups.json
python enrich.py
```

### 3. Deploy Free to Vercel or GitHub Pages

- **Vercel (Live):** Hosted at **[nba-hall-of-pain.vercel.app](https://nba-hall-of-pain.vercel.app)** (Root Directory: `web`).
- **GitHub Pages (1-Click):** A GitHub Actions workflow is also included at `.github/workflows/deploy-pages.yml` (triggers on `master` / `main`). Enable **Settings → Pages → Build and deployment → Source: GitHub Actions**.

### 4. Optional: Run the Discord Bot

Create a `.env` file:

```env
DISCORD_TOKEN=your_discord_bot_token
DAILY_CHANNEL_ID=123456789012345678
DAILY_HOUR_ET=9
```

Then run:

```bash
python bot.py
```

---

## 🗂️ Project Structure

```text
nba-lineup-project/
├── main.py                              # Season collector (ESPN fast scraper + nba_api fallback)
├── enrich.py                            # Merges, enriches stats/scores, computes Cursedness Score & awards
├── bot.py                               # Discord bot for daily & on-demand random lineups
├── data/
│   ├── new-*.json / 202*.json           # Raw per-season lineup datasets
│   └── enriched-lineups.json            # Full enriched dataset with scores & insights
├── web/                                 # React + Vite + Tailwind web app (NBA Hall of Pain)
│   ├── public/data/lineups.json         # Static dataset served by the frontend
│   └── src/
│       ├── App.jsx                      # Main explorer, search, filters, tabs
│       ├── data/teams.js                # 30 NBA franchises, team colors, CDN helpers
│       └── components/
│           ├── TeamSelector.jsx         # 30-team logo filter strip & grid
│           ├── LineupCard.jsx           # Broadcast card with 5 headshots & score breakdown
│           ├── MemeCardModal.jsx        # 1080px HTML5 Canvas PNG meme card generator
│           └── LeaderboardView.jsx      # Cursed Index, Tank Commanders, Miracle Upsets
└── .github/workflows/deploy-pages.yml   # Automated GitHub Pages deployment
```

---

## ⚠️ Disclaimer

This project is an independent fan-made data visualization & portfolio project. It is not affiliated with, endorsed by, or sponsored by the NBA or ESPN. All statistics and imagery are referenced from publicly available endpoints.
