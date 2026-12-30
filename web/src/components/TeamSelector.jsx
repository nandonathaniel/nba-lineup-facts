import React, { useState } from 'react'
import { ChevronDown, ChevronUp } from 'lucide-react'
import { NBA_TEAMS, TEAM_ABBRS, getTeamLogoUrl } from '../data/teams'

export default function TeamSelector({ selectedTeam, onSelectTeam, countsByTeam }) {
  const [expanded, setExpanded] = useState(false)

  const totalCount = Object.values(countsByTeam).reduce((a, b) => a + b, 0)

  return (
    <section className="mb-6">
      <div className="flex items-center justify-between mb-2.5">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-widest text-slate-400">
            Select Franchise
          </span>
          {selectedTeam !== 'ALL' && (
            <button
              onClick={() => onSelectTeam('ALL')}
              className="text-xs text-orange-400 hover:text-orange-300 underline underline-offset-2"
            >
              Reset to all 30 teams
            </button>
          )}
        </div>
        <button
          onClick={() => setExpanded((e) => !e)}
          className="inline-flex items-center gap-1 text-xs font-medium text-slate-400 hover:text-slate-200 transition-colors"
        >
          {expanded ? (
            <>
              Compact strip <ChevronUp className="w-3.5 h-3.5" />
            </>
          ) : (
            <>
              Show all 30 grid <ChevronDown className="w-3.5 h-3.5" />
            </>
          )}
        </button>
      </div>

      <div
        className={
          expanded
            ? 'grid grid-cols-3 sm:grid-cols-5 md:grid-cols-6 lg:grid-cols-10 gap-2'
            : 'flex items-center gap-2 overflow-x-auto pb-2 no-scrollbar'
        }
      >
        <button
          onClick={() => onSelectTeam('ALL')}
          className={`flex items-center justify-center gap-2 px-3 py-2 rounded-xl border text-xs font-semibold transition-all shrink-0 ${
            selectedTeam === 'ALL'
              ? 'bg-orange-500/20 border-orange-500/60 text-orange-200 shadow-lg shadow-orange-500/10'
              : 'bg-[#10151E] border-white/10 text-slate-300 hover:border-white/25 hover:bg-white/5'
          }`}
        >
          <span>ALL</span>
          <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-black/40 text-slate-300">
            {totalCount}
          </span>
        </button>

        {TEAM_ABBRS.map((abbr) => {
          const team = NBA_TEAMS[abbr]
          const count = countsByTeam[abbr] || 0
          const active = selectedTeam === abbr
          return (
            <button
              key={abbr}
              onClick={() => onSelectTeam(active ? 'ALL' : abbr)}
              title={`${team.name} (${count} cursed lineups)`}
              style={
                active
                  ? {
                      borderColor: team.color,
                      boxShadow: `0 0 20px ${team.color}33`,
                      backgroundColor: `${team.color}22`,
                    }
                  : undefined
              }
              className={`flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl border transition-all shrink-0 ${
                active
                  ? 'text-white'
                  : 'bg-[#10151E] border-white/10 text-slate-300 hover:border-white/25 hover:bg-white/5'
              }`}
            >
              <img
                src={getTeamLogoUrl(abbr)}
                alt={abbr}
                className="w-5 h-5 object-contain"
                loading="lazy"
              />
              <span className="font-mono text-xs font-semibold">{abbr}</span>
              <span className="font-mono text-[10px] text-slate-400">{count}</span>
            </button>
          )
        })}
      </div>
    </section>
  )
}
