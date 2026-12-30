import React from 'react'
import {
  Award,
  BarChart3,
  Flame,
  Info,
  ShieldAlert,
  Sparkles,
  TrendingDown,
} from 'lucide-react'
import { NBA_TEAMS, formatDateLong, getTeamLogoUrl } from '../data/teams'
import PlayerAvatar from './PlayerAvatar'

export default function LeaderboardView({
  insights,
  lineups,
  onSelectTeam,
  onGenerateMeme,
}) {
  const lineupById = React.useMemo(() => {
    const map = {}
    for (const l of lineups) map[l.id] = l
    return map
  }, [lineups])

  const maxFranchiseCount = insights.most_cursed_franchises[0]?.count || 1
  const miracleUpsets = insights.miracle_upset_ids
    .map((id) => lineupById[id])
    .filter(Boolean)
  const worstBlowouts = insights.worst_blowout_ids
    .map((id) => lineupById[id])
    .filter(Boolean)

  return (
    <div className="space-y-8">
      {/* Methodology Card */}
      <section className="rounded-2xl bg-[#10151E] border border-white/10 p-5 sm:p-6">
        <div className="flex items-start gap-3 mb-4">
          <div className="p-2 rounded-xl bg-orange-500/15 border border-orange-500/30 text-orange-400">
            <Info className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display text-xl font-bold uppercase tracking-wide text-white">
              How the Cursedness Score Works (0–100)
            </h2>
            <p className="text-sm text-slate-400 mt-1">
              Every verified NBA starting five in the index is scored transparently on how far it
              deviates from a normal NBA rotation using season-level stats:
            </p>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {[
            {
              title: 'Minutes Scarcity',
              weight: '45%',
              desc: 'Compares the starting five’s average season MPG against a standard ~30.5 MPG NBA starter.',
              color: 'text-orange-400',
            },
            {
              title: 'Scoring Drought',
              weight: '35%',
              desc: 'Measures how far the starting five’s combined season PPG falls below a typical ~76 PPG unit.',
              color: 'text-rose-400',
            },
            {
              title: 'Roster Obscurity',
              weight: '20%',
              desc: 'Rewards two-way contracts, 10-day call-ups, and fringe guys with low season games played (GP).',
              color: 'text-amber-400',
            },
          ].map((item) => (
            <div
              key={item.title}
              className="p-4 rounded-xl bg-black/35 border border-white/[0.06]"
            >
              <div className="flex items-center justify-between mb-1.5">
                <span className="font-semibold text-sm text-white">{item.title}</span>
                <span className={`font-mono text-sm font-bold ${item.color}`}>
                  {item.weight}
                </span>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Main 2-Column Analytics Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Most Cursed Franchises */}
        <section className="lg:col-span-7 rounded-2xl bg-[#10151E] border border-white/10 p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2.5">
              <BarChart3 className="w-5 h-5 text-orange-400" />
              <h2 className="font-display text-xl font-bold uppercase tracking-wide text-white">
                Most Cursed Franchises
              </h2>
            </div>
            <span className="text-xs text-slate-400">Click any team to explore</span>
          </div>

          <div className="space-y-2.5">
            {insights.most_cursed_franchises.slice(0, 12).map((f, idx) => {
              const teamInfo = NBA_TEAMS[f.team] || { color: '#F97316' }
              const pct = Math.max(8, Math.round((f.count / maxFranchiseCount) * 100))
              return (
                <button
                  key={f.team}
                  onClick={() => onSelectTeam(f.team)}
                  className="w-full group flex items-center gap-3 p-2 rounded-xl hover:bg-white/[0.04] transition-colors text-left"
                >
                  <span className="font-mono text-xs text-slate-500 w-5 text-right">
                    {idx + 1}
                  </span>
                  <img
                    src={getTeamLogoUrl(f.team)}
                    alt={f.team}
                    className="w-7 h-7 object-contain shrink-0"
                    loading="lazy"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="font-semibold text-slate-100 group-hover:text-orange-300 transition-colors truncate">
                        {f.name}
                      </span>
                      <span className="font-mono text-slate-300 shrink-0 ml-2">
                        <strong>{f.count}</strong> lineups{' '}
                        <span className="text-slate-500">
                          • peak {f.max_cursed_score}
                        </span>
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-white/[0.06] overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: teamInfo.color,
                        }}
                      />
                    </div>
                  </div>
                </button>
              )
            })}
          </div>
        </section>

        {/* Right: The Tank Commander Award */}
        <section className="lg:col-span-5 rounded-2xl bg-[#10151E] border border-white/10 p-5 sm:p-6">
          <div className="flex items-center gap-2.5 mb-1">
            <Award className="w-5 h-5 text-amber-400" />
            <h2 className="font-display text-xl font-bold uppercase tracking-wide text-white">
              The Tank Commander Award
            </h2>
          </div>
          <p className="text-xs text-slate-400 mb-4">
            Players with the most starts in verified cursed lineups (2019–2025)
          </p>

          <div className="space-y-2.5">
            {insights.tank_commanders.slice(0, 10).map((p, idx) => (
              <div
                key={p.name}
                className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-black/30 border border-white/[0.06]"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`font-mono text-xs font-bold w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
                      idx === 0
                        ? 'bg-amber-400/20 text-amber-300 border border-amber-400/40'
                        : idx === 1
                        ? 'bg-slate-300/20 text-slate-200 border border-slate-300/30'
                        : idx === 2
                        ? 'bg-orange-600/20 text-orange-300 border border-orange-500/30'
                        : 'text-slate-500'
                    }`}
                  >
                    {idx + 1}
                  </span>
                  <PlayerAvatar
                    name={p.name}
                    nbaId={p.nba_id}
                    espnId={p.espn_id}
                    className="w-11 h-10"
                  />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-white truncate">
                      {p.name}
                    </div>
                    <div className="flex items-center gap-1 flex-wrap mt-0.5">
                      {p.teams.map((t) => (
                        <span
                          key={t}
                          className="font-mono text-[10px] px-1.5 py-0.2 rounded bg-white/[0.06] text-slate-300"
                        >
                          {t}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="font-mono text-base font-bold text-orange-300">
                    {p.appearances}
                  </div>
                  <div className="text-[10px] text-slate-500 uppercase">starts</div>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Miracle Upsets + Worst Blowouts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Miracle Upsets */}
        <section className="rounded-2xl bg-[#10151E] border border-emerald-500/20 p-5 sm:p-6">
          <div className="flex items-center gap-2.5 mb-1">
            <Sparkles className="w-5 h-5 text-emerald-400" />
            <h2 className="font-display text-xl font-bold uppercase tracking-wide text-white">
              Miracle Lineups (Somehow Won)
            </h2>
          </div>
          <p className="text-xs text-slate-400 mb-4">
            Highest Cursedness Score starting fives that actually pulled off a victory
          </p>
          <div className="space-y-3">
            {miracleUpsets.slice(0, 6).map((l) => (
              <div
                key={l.id}
                onClick={() => onGenerateMeme(l)}
                className="cursor-pointer p-3 rounded-xl bg-black/35 hover:bg-emerald-500/[0.08] border border-white/[0.06] hover:border-emerald-500/30 transition-all"
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <div className="flex items-center gap-2">
                    <img
                      src={getTeamLogoUrl(l.team)}
                      alt={l.team}
                      className="w-5 h-5 object-contain"
                    />
                    <span className="font-semibold text-sm text-white">
                      {l.team} {l.is_home ? 'vs' : '@'} {l.opponent}
                    </span>
                    <span className="font-mono text-xs text-slate-400">
                      {formatDateLong(l.date)}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-emerald-300 bg-emerald-500/15 px-2 py-0.5 rounded">
                      W {l.team_score}–{l.opponent_score}
                    </span>
                    <span className="font-mono text-xs font-bold text-orange-300 flex items-center gap-0.5">
                      <Flame className="w-3 h-3" />
                      {l.cursed_score}
                    </span>
                  </div>
                </div>
                <p className="text-xs text-slate-400 truncate">
                  {l.starters.map((s) => s.name).join(' • ')}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Worst Blowouts */}
        <section className="rounded-2xl bg-[#10151E] border border-rose-500/20 p-5 sm:p-6">
          <div className="flex items-center gap-2.5 mb-1">
            <TrendingDown className="w-5 h-5 text-rose-400" />
            <h2 className="font-display text-xl font-bold uppercase tracking-wide text-white">
              Worst Blowout Pain
            </h2>
          </div>
          <p className="text-xs text-slate-400 mb-4">
            Biggest margins of defeat endured by verified cursed lineups
          </p>
          <div className="space-y-3">
            {worstBlowouts.slice(0, 6).map((l) => (
              <div
                key={l.id}
                onClick={() => onGenerateMeme(l)}
                className="cursor-pointer p-3 rounded-xl bg-black/35 hover:bg-rose-500/[0.08] border border-white/[0.06] hover:border-rose-500/30 transition-all"
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <div className="flex items-center gap-2">
                    <img
                      src={getTeamLogoUrl(l.team)}
                      alt={l.team}
                      className="w-5 h-5 object-contain"
                    />
                    <span className="font-semibold text-sm text-white">
                      {l.team} {l.is_home ? 'vs' : '@'} {l.opponent}
                    </span>
                    <span className="font-mono text-xs text-slate-400">
                      {formatDateLong(l.date)}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-rose-300 bg-rose-500/15 px-2 py-0.5 rounded">
                      L {l.team_score}–{l.opponent_score} ({l.margin})
                    </span>
                    <span className="font-mono text-xs font-bold text-orange-300 flex items-center gap-0.5">
                      <ShieldAlert className="w-3 h-3" />
                      {l.cursed_score}
                    </span>
                  </div>
                </div>
                <p className="text-xs text-slate-400 truncate">
                  {l.starters.map((s) => s.name).join(' • ')}
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  )
}
