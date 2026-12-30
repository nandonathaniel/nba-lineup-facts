import React, { useEffect, useMemo, useState } from 'react'
import {
  Dices,
  Flame,
  Github,
  Search,
  SlidersHorizontal,
  Trophy,
  X,
} from 'lucide-react'
import { NBA_TEAMS, TAG_STYLES } from './data/teams'
import TeamSelector from './components/TeamSelector'
import LineupCard from './components/LineupCard'
import LeaderboardView from './components/LeaderboardView'
import MemeCardModal from './components/MemeCardModal'

const CONTEXT_TAGS = [
  'All',
  'Mid-Season Chaos',
  'Miracle W',
  'Blowout Pain',
  'Sicko Classic',
  'G-League Call-Up',
  'Tank Mode',
  'End-of-Season Rest',
  'The Bubble',
]

const SORT_OPTIONS = [
  { value: 'cursed', label: 'Most Cursed First' },
  { value: 'lowest_ppg', label: 'Lowest Combined PPG' },
  { value: 'blowout', label: 'Biggest Blowouts' },
  { value: 'miracle', label: 'Miracle Upsets' },
  { value: 'newest', label: 'Newest First' },
]

export default function App() {
  const [dataset, setDataset] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const [activeTab, setActiveTab] = useState('explore') // 'explore' | 'leaderboard'
  const [selectedTeam, setSelectedTeam] = useState('ALL')
  const [selectedSeason, setSelectedSeason] = useState('ALL')
  const [selectedTag, setSelectedTag] = useState('All')
  const [sortBy, setSortBy] = useState('cursed')
  const [query, setQuery] = useState('')
  const [visibleCount, setVisibleCount] = useState(16)
  const [memeLineup, setMemeLineup] = useState(null)

  useEffect(() => {
    fetch('./data/lineups.json')
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        return res.json()
      })
      .then((json) => {
        setDataset(json)
        setLoading(false)
      })
      .catch((err) => {
        setError(err.message)
        setLoading(false)
      })
  }, [])

  // Reset pagination whenever filters change
  useEffect(() => {
    setVisibleCount(16)
  }, [selectedTeam, selectedSeason, selectedTag, sortBy, query])

  const countsByTeam = useMemo(() => {
    if (!dataset) return {}
    const counts = {}
    for (const l of dataset.lineups) {
      counts[l.team] = (counts[l.team] || 0) + 1
    }
    return counts
  }, [dataset])

  const filteredLineups = useMemo(() => {
    if (!dataset) return []
    const q = query.trim().toLowerCase()
    const list = dataset.lineups.filter((l) => {
      if (selectedTeam !== 'ALL' && l.team !== selectedTeam) return false
      if (selectedSeason !== 'ALL' && l.season !== selectedSeason) return false
      if (selectedTag !== 'All' && !l.tags.includes(selectedTag)) return false
      if (q) {
        const matchesTeam =
          l.team.toLowerCase().includes(q) ||
          l.team_name.toLowerCase().includes(q) ||
          l.opponent_name.toLowerCase().includes(q)
        const matchesPlayer = l.starters.some((s) =>
          s.name.toLowerCase().includes(q)
        )
        if (!matchesTeam && !matchesPlayer) return false
      }
      return true
    })

    return [...list].sort((a, b) => {
      if (sortBy === 'cursed') return b.cursed_score - a.cursed_score
      if (sortBy === 'lowest_ppg') return a.combined_ppg - b.combined_ppg
      if (sortBy === 'blowout') return (a.margin ?? 0) - (b.margin ?? 0)
      if (sortBy === 'miracle') {
        const aw = a.win ? 1 : 0
        const bw = b.win ? 1 : 0
        if (bw !== aw) return bw - aw
        return b.cursed_score - a.cursed_score
      }
      if (sortBy === 'newest') return b.date.localeCompare(a.date)
      return 0
    })
  }, [dataset, selectedTeam, selectedSeason, selectedTag, sortBy, query])

  const openRandomMeme = () => {
    const pool = filteredLineups.length > 0 ? filteredLineups : dataset?.lineups || []
    if (!pool.length) return
    const pick = pool[Math.floor(Math.random() * pool.length)]
    setMemeLineup(pick)
  }

  const handleSelectTeamFromLeaderboard = (abbr) => {
    setSelectedTeam(abbr)
    setActiveTab('explore')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const activeTeamColor =
    selectedTeam !== 'ALL' ? NBA_TEAMS[selectedTeam]?.color : null

  return (
    <div className="min-h-screen flex flex-col relative">
      {/* Dynamic Team Ambient Glow */}
      {activeTeamColor && (
        <div
          className="pointer-events-none fixed inset-x-0 top-0 h-80 opacity-25 blur-3xl transition-all duration-700"
          style={{
            background: `radial-gradient(ellipse 70% 100% at 50% 0%, ${activeTeamColor}, transparent 75%)`,
          }}
        />
      )}

      {/* Top Sticky Navbar */}
      <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#080B10]/85 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <button
            onClick={() => {
              setActiveTab('explore')
              setSelectedTeam('ALL')
            }}
            className="flex items-center gap-2.5 text-left group"
          >
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-orange-500 to-rose-600 flex items-center justify-center shadow-lg shadow-orange-500/20">
              <Flame className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="font-display text-lg font-bold uppercase tracking-wider text-white leading-none">
                NBA Hall of Pain
              </div>
              <div className="text-[11px] font-mono text-slate-400">
                The Cursed Lineup Index
              </div>
            </div>
          </button>

          {/* Navigation Tabs */}
          <nav className="hidden sm:flex items-center gap-1 p-1 rounded-xl bg-white/[0.04] border border-white/[0.08]">
            <button
              onClick={() => setActiveTab('explore')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                activeTab === 'explore'
                  ? 'bg-white/10 text-white shadow'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Explore Lineups
            </button>
            <button
              onClick={() => setActiveTab('leaderboard')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                activeTab === 'leaderboard'
                  ? 'bg-white/10 text-white shadow'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Trophy className="w-3.5 h-3.5 text-amber-400" />
              Index & Awards
            </button>
          </nav>

          {/* Actions: GitHub + Surprise Me CTA */}
          <div className="flex items-center gap-2">
            <a
              href="https://github.com/nandonathaniel/nba-lineup-facts"
              target="_blank"
              rel="noreferrer"
              title="View source on GitHub"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-white/[0.05] hover:bg-white/[0.12] border border-white/10 text-slate-200 transition-colors"
            >
              <Github className="w-4 h-4" />
              <span className="hidden md:inline">GitHub</span>
            </a>
            <button
              onClick={openRandomMeme}
              disabled={!dataset}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-gradient-to-r from-orange-500 to-rose-500 hover:from-orange-400 hover:to-rose-400 text-white shadow-lg shadow-orange-500/20 transition-all active:scale-[0.98] disabled:opacity-50"
            >
              <Dices className="w-4 h-4" />
              <span>Random Cursed</span>
            </button>
          </div>
        </div>

        {/* Mobile Tab Switcher */}
        <div className="sm:hidden flex border-t border-white/[0.06] px-4 py-2 gap-2">
          <button
            onClick={() => setActiveTab('explore')}
            className={`flex-1 py-1.5 rounded-lg text-xs font-semibold ${
              activeTab === 'explore'
                ? 'bg-white/10 text-white'
                : 'text-slate-400'
            }`}
          >
            Explore Lineups
          </button>
          <button
            onClick={() => setActiveTab('leaderboard')}
            className={`flex-1 py-1.5 rounded-lg text-xs font-semibold ${
              activeTab === 'leaderboard'
                ? 'bg-white/10 text-white'
                : 'text-slate-400'
            }`}
          >
            Index & Awards
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8">
        {/* Hero Banner */}
        <section className="mb-8 text-center max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-orange-500/10 border border-orange-500/30 text-orange-300 text-xs font-mono mb-4">
            <span>VERIFIED NBA STARTING LINEUPS • 2019–2025</span>
          </div>
          <h1 className="font-display text-4xl sm:text-5xl md:text-6xl font-bold uppercase tracking-tight text-white leading-[1.04]">
            You&apos;re Not a Real Fan Unless You{' '}
            <span className="bg-gradient-to-r from-orange-400 via-rose-400 to-amber-300 bg-clip-text text-transparent">
              Survived This Starting Five
            </span>
          </h1>
          <p className="mt-4 text-sm sm:text-base text-slate-400 max-w-2xl mx-auto">
            An interactive museum of the most baffling, injury-ravaged, tank-commanded
            starting lineups in modern NBA history — ranked by our{' '}
            <strong className="text-slate-200">Cursedness Score</strong> with real box
            score proof and one-click shareable meme cards.
          </p>

          {dataset && (
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3 text-xs font-mono">
              <div className="px-3.5 py-2 rounded-xl bg-[#10151E] border border-white/10">
                <span className="text-white font-bold">
                  {dataset.insights.total_lineups}
                </span>{' '}
                <span className="text-slate-400">Cursed Lineups</span>
              </div>
              <div className="px-3.5 py-2 rounded-xl bg-[#10151E] border border-white/10">
                <span className="text-white font-bold">
                  {dataset.insights.total_franchises}/30
                </span>{' '}
                <span className="text-slate-400">NBA Franchises</span>
              </div>
              <div className="px-3.5 py-2 rounded-xl bg-[#10151E] border border-white/10">
                <span className="text-emerald-400 font-bold">
                  {dataset.insights.total_miracle_wins}
                </span>{' '}
                <span className="text-slate-400">Miracle Upsets</span>
              </div>
            </div>
          )}
        </section>

        {loading && (
          <div className="py-24 text-center text-slate-400 font-mono text-sm">
            Loading NBA Hall of Pain index...
          </div>
        )}

        {error && (
          <div className="py-16 text-center text-rose-400 font-mono text-sm">
            Failed to load dataset: {error}
          </div>
        )}

        {!loading && dataset && activeTab === 'explore' && (
          <>
            <TeamSelector
              selectedTeam={selectedTeam}
              onSelectTeam={setSelectedTeam}
              countsByTeam={countsByTeam}
            />

            {/* Search, Season, Sort Controls */}
            <section className="mb-5 p-3.5 rounded-2xl bg-[#10151E]/90 border border-white/[0.08] space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                {/* Search Input */}
                <div className="md:col-span-6 relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search player (e.g. Bronny, Markieff, Thanasis, Olynyk) or team..."
                    className="w-full pl-10 pr-9 py-2.5 rounded-xl bg-black/40 border border-white/10 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-orange-500/70"
                  />
                  {query && (
                    <button
                      onClick={() => setQuery('')}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {/* Season Select */}
                <div className="md:col-span-3">
                  <select
                    value={selectedSeason}
                    onChange={(e) => setSelectedSeason(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/10 text-sm text-slate-200 focus:outline-none focus:border-orange-500/70"
                  >
                    <option value="ALL">All Seasons (2019–25)</option>
                    {[...dataset.insights.seasons].reverse().map((s) => (
                      <option key={s} value={s}>
                        {s} Season ({dataset.insights.season_counts[s]})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Sort Select */}
                <div className="md:col-span-3 relative">
                  <SlidersHorizontal className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-black/40 border border-white/10 text-sm text-slate-200 focus:outline-none focus:border-orange-500/70"
                  >
                    {SORT_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Context Tag Pills */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
                {CONTEXT_TAGS.map((tag) => {
                  const active = selectedTag === tag
                  return (
                    <button
                      key={tag}
                      onClick={() => setSelectedTag(tag)}
                      className={`px-3 py-1 rounded-full text-xs font-semibold border transition-all shrink-0 ${
                        active
                          ? 'bg-orange-500/20 border-orange-500/60 text-orange-200'
                          : `${
                              TAG_STYLES[tag] ||
                              'bg-white/[0.03] text-slate-400 border-white/10'
                            } opacity-75 hover:opacity-100`
                      }`}
                    >
                      {tag}
                    </button>
                  )
                })}
              </div>
            </section>

            {/* Results Counter */}
            <div className="flex items-center justify-between mb-4 text-xs text-slate-400">
              <span>
                Showing{' '}
                <strong className="font-mono text-slate-200">
                  {Math.min(visibleCount, filteredLineups.length)}
                </strong>{' '}
                of{' '}
                <strong className="font-mono text-slate-200">
                  {filteredLineups.length}
                </strong>{' '}
                matching lineups
                {selectedTeam !== 'ALL' && (
                  <>
                    {' '}
                    for <strong className="text-white">{NBA_TEAMS[selectedTeam]?.name}</strong>
                  </>
                )}
              </span>

              {(selectedTeam !== 'ALL' ||
                selectedSeason !== 'ALL' ||
                selectedTag !== 'All' ||
                query) && (
                <button
                  onClick={() => {
                    setSelectedTeam('ALL')
                    setSelectedSeason('ALL')
                    setSelectedTag('All')
                    setQuery('')
                  }}
                  className="text-orange-400 hover:text-orange-300 font-medium"
                >
                  Clear all filters
                </button>
              )}
            </div>

            {/* Lineup Cards Grid */}
            {filteredLineups.length === 0 ? (
              <div className="py-16 text-center rounded-2xl bg-[#10151E] border border-white/10">
                <p className="text-slate-300 font-semibold">
                  No cursed lineups match those filters.
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Try clearing a tag or searching a different player or franchise.
                </p>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                  {filteredLineups.slice(0, visibleCount).map((lineup, idx) => (
                    <LineupCard
                      key={lineup.id}
                      lineup={lineup}
                      rank={sortBy === 'cursed' && !query && selectedTeam === 'ALL' && selectedSeason === 'ALL' && selectedTag === 'All' ? idx + 1 : null}
                      onGenerateMeme={setMemeLineup}
                    />
                  ))}
                </div>

                {visibleCount < filteredLineups.length && (
                  <div className="mt-8 text-center">
                    <button
                      onClick={() => setVisibleCount((c) => c + 16)}
                      className="px-6 py-2.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-sm font-semibold text-white transition-colors"
                    >
                      Load More Pain ({filteredLineups.length - visibleCount} remaining)
                    </button>
                  </div>
                )}
              </>
            )}
          </>
        )}

        {!loading && dataset && activeTab === 'leaderboard' && (
          <LeaderboardView
            insights={dataset.insights}
            lineups={dataset.lineups}
            onSelectTeam={handleSelectTeamFromLeaderboard}
            onGenerateMeme={setMemeLineup}
          />
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-white/[0.08] bg-[#06080D] mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <div>
            <strong className="text-slate-300">NBA Hall of Pain</strong> — Built with Python,
            NBA/ESPN public stats, React, and Canvas API. Not affiliated with the NBA.
          </div>
          <div className="flex items-center gap-4 font-mono">
            <a
              href="https://github.com/nandonathaniel/nba-lineup-facts"
              target="_blank"
              rel="noreferrer"
              className="text-slate-400 hover:text-orange-300 transition-colors"
            >
              github.com/nandonathaniel/nba-lineup-facts
            </a>
            <span>•</span>
            <span>Updated {dataset?.generated_at?.slice(0, 10) || '—'}</span>
          </div>
        </div>
      </footer>

      {/* Meme Card Studio Modal */}
      {memeLineup && (
        <MemeCardModal
          lineup={memeLineup}
          onClose={() => setMemeLineup(null)}
          onRandomize={openRandomMeme}
        />
      )}
    </div>
  )
}
