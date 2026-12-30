import React, { useState } from 'react'
import { getEspnHeadshotUrl, getNbaHeadshotUrl } from '../data/teams'

export default function PlayerAvatar({ name, nbaId, espnId, className = 'w-14 h-12' }) {
  const [stage, setStage] = useState(0)

  const nbaUrl = getNbaHeadshotUrl(nbaId)
  const espnUrl = getEspnHeadshotUrl(espnId)

  const src = stage === 0 ? (nbaUrl || espnUrl) : stage === 1 ? espnUrl : null

  const initials = (name || '?')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase()

  if (!src) {
    return (
      <div
        className={`${className} rounded-lg bg-slate-800/90 border border-white/10 flex items-center justify-center font-display text-sm font-bold text-slate-300 shrink-0`}
      >
        {initials}
      </div>
    )
  }

  return (
    <div
      className={`${className} rounded-lg bg-gradient-to-b from-slate-800/90 to-slate-900 border border-white/10 overflow-hidden flex items-end justify-center shrink-0`}
    >
      <img
        src={src}
        alt={name}
        loading="lazy"
        onError={() => setStage((s) => (s === 0 && nbaUrl && espnUrl ? 1 : 2))}
        className="w-full h-full object-cover object-top scale-105"
      />
    </div>
  )
}
