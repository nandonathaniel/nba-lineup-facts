import React, { useState } from 'react'
import {
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Flame,
  ImageDown,
  Sparkles,
} from 'lucide-react'
import {
  NBA_TEAMS,
  TAG_STYLES,
  formatDateLong,
  getTeamLogoUrl,
  getTierStyle,
} from '../data/teams'
import PlayerAvatar from './PlayerAvatar'

export default function LineupCard({ lineup, rank, onGenerateMeme }) {
  const [showBreakdown, setShowBreakdown] = useState(false)

  const teamInfo = NBA_TEAMS[lineup.team] || {
    name: lineup.team_name,
    short: lineup.team,
    color: '#F97316',
  }
  const tier = getTierStyle(lineup.cursed_score)
  const isWin = lineup.win === true
  const hasScore = lineup.team_score !== null && lineup.opponent_score !== null
  const matchupText = lineup.is_home
    ? `vs. ${lineup.opponent_name}`
    : `@ ${lineup.opponent_name}`

  return (
    <article
      className="group relative rounded-2xl bg-[#10151E]/95 border border-white/[0.08] hover:border-white/[0.18] transition-all duration-200 overflow-hidden flex flex-col shadow-xl shadow-black/30"
    >
      {/* Team Color Top Accent */}
      <div
        className="h-1.5 w-full"
        style={{
          background: `linear-gradient(90deg, ${teamInfo.color}, ${teamInfo.color}66 70%, transparent)`,
        }}
      />

      <div className="p-4 sm:p-5 flex-1 flex flex-col gap-4">
        {/* Card Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-12 h-12 rounded-xl flex items-center justify-center p-1.5 border border-white/10 shrink-0"
              style={{ backgroundColor: `${teamInfo.color}22` }}
            >
              <img
                src={getTeamLogoUrl(lineup.team)}
                alt={lineup.team}
                className="w-full h-full object-contain"
                loading="lazy"
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                {rank != null && (
                  <span className="font-mono text-[11px] font-bold px-1.5 py-0.5 rounded bg-white/10 text-slate-300">
                    #{rank}
                  </span>
                )}
                <h3 className="font-display text-lg sm:text-xl font-bold uppercase tracking-wide text-white truncate">
                  {lineup.team_name}
                </h3>
                {lineup.team_record && (
                  <span className="font-mono text-xs text-slate-400">
                    ({lineup.team_record})
                  </span>
                )}
              </div>
              <p className="text-xs sm:text-sm text-slate-400 truncate mt-0.5">
                {matchupText} <span className="text-slate-600 mx-1">•</span>{' '}
                <span className="text-slate-300">{formatDateLong(lineup.date)}</span>
                <span className="text-slate-600 mx-1">•</span>
                <span className="font-mono text-xs">{lineup.season}</span>
              </p>
            </div>
          </div>

          {/* Cursed Score Pill */}
          <div className="text-right shrink-0">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-black/50 border border-white/10">
              <Flame className="w-4 h-4 text-orange-400" />
              <span className="font-mono text-lg font-bold text-white">
                {lineup.cursed_score.toFixed(1)}
              </span>
              <span className="text-[10px] font-mono text-slate-400">/100</span>
            </div>
            <div className="mt-1">
              <span
                className={`inline-block text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-md border ${tier.badge}`}
              >
                {tier.label}
              </span>
            </div>
          </div>
        </div>

        {/* Result + Aggregate Metrics Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-black/35 border border-white/[0.06] text-xs">
          <div className="flex items-center gap-2">
            {hasScore && (
              <span
                className={`inline-flex items-center gap-1 font-mono font-bold px-2 py-0.5 rounded-md border ${
                  isWin
                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                    : 'bg-rose-500/15 text-rose-300 border-rose-500/35'
                }`}
              >
                {isWin && <Sparkles className="w-3 h-3" />}
                {isWin ? 'W' : 'L'} {lineup.team_score}–{lineup.opponent_score}
              </span>
            )}
            <span className="text-slate-400">
              Avg <strong className="font-mono text-slate-200">{lineup.avg_mpg}</strong> MPG
            </span>
            <span className="text-slate-600">•</span>
            <span className="text-slate-400">
              Combined{' '}
              <strong className="font-mono text-slate-200">{lineup.combined_ppg}</strong> PPG
            </span>
          </div>

          <button
            onClick={() => setShowBreakdown((s) => !s)}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-400 hover:text-orange-300 transition-colors"
          >
            Score math
            {showBreakdown ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>
        </div>

        {/* Optional Score Breakdown Drawer */}
        {showBreakdown && lineup.score_breakdown && (
          <div className="grid grid-cols-3 gap-2.5 p-3 rounded-xl bg-slate-950/70 border border-white/10 text-xs">
            {[
              {
                label: 'Low Minutes',
                val: lineup.score_breakdown.minutes_index,
                max: 45,
                sub: `${lineup.avg_mpg} avg MPG`,
              },
              {
                label: 'Low Scoring',
                val: lineup.score_breakdown.scoring_index,
                max: 35,
                sub: `${lineup.combined_ppg} comb. PPG`,
              },
              {
                label: 'Obscurity',
                val: lineup.score_breakdown.obscurity_index,
                max: 20,
                sub: `${lineup.avg_gp} avg GP`,
              },
            ].map((m) => (
              <div key={m.label}>
                <div className="flex justify-between font-mono text-[11px] text-slate-300 mb-1">
                  <span>{m.label}</span>
                  <span>
                    {m.val}/{m.max}
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className={`h-full rounded-full bg-gradient-to-r ${tier.bar}`}
                    style={{ width: `${Math.min(100, (m.val / m.max) * 100)}%` }}
                  />
                </div>
                <div className="text-[10px] text-slate-500 mt-1">{m.sub}</div>
              </div>
            ))}
          </div>
        )}

        {/* Starting Five Grid (All 5 Real Headshots) */}
        <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
          {lineup.starters.map((p) => (
            <div
              key={`${lineup.id}-${p.name}`}
              className="flex flex-col items-center text-center p-1.5 sm:p-2 rounded-xl bg-white/[0.03] border border-white/[0.06] hover:bg-white/[0.06] transition-colors"
            >
              <div className="relative mb-1.5">
                <PlayerAvatar
                  name={p.name}
                  nbaId={p.nba_id}
                  espnId={p.espn_id}
                  className="w-12 h-11 sm:w-16 sm:h-14"
                />
                <span className="absolute -top-1 -left-1 font-mono text-[9px] font-bold px-1 py-0.2 rounded bg-slate-950/90 border border-white/15 text-slate-300">
                  {p.pos}
                </span>
              </div>
              <div className="text-[11px] sm:text-xs font-semibold text-slate-100 leading-tight line-clamp-2 min-h-[2rem] flex items-center">
                {p.name}
              </div>
              <div className="mt-1 font-mono text-[9px] sm:text-[10px] text-slate-400">
                {p.ppg}p • {p.mpg}m
              </div>
            </div>
          ))}
        </div>

        {/* Tags + Actions Footer */}
        <div className="mt-auto pt-2 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {lineup.tags.map((tag) => (
              <span
                key={tag}
                className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                  TAG_STYLES[tag] || 'bg-white/5 text-slate-300 border-white/10'
                }`}
              >
                {tag}
              </span>
            ))}
          </div>

          <div className="flex items-center gap-2">
            {lineup.boxscore_url && (
              <a
                href={lineup.boxscore_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-300 hover:text-white bg-white/[0.04] hover:bg-white/[0.1] border border-white/10 transition-colors"
              >
                Proof <ExternalLink className="w-3 h-3" />
              </a>
            )}
            <button
              onClick={() => onGenerateMeme(lineup)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-gradient-to-r from-orange-500 to-rose-500 hover:from-orange-400 hover:to-rose-400 shadow-md shadow-orange-500/20 transition-all active:scale-[0.98]"
            >
              <ImageDown className="w-3.5 h-3.5" />
              Meme Card
            </button>
          </div>
        </div>
      </div>
    </article>
  )
}
