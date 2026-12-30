import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Check, Copy, Download, RefreshCw, Sparkles, X } from 'lucide-react'
import {
  NBA_TEAMS,
  formatDateLong,
  getEspnHeadshotUrl,
  getTeamLogoUrl,
} from '../data/teams'

function loadCorsImage(url) {
  return new Promise((resolve) => {
    if (!url) {
      resolve(null)
      return
    }
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = url
  })
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.lineTo(x + w - r, y)
  ctx.quadraticCurveTo(x + w, y, x + w, y + r)
  ctx.lineTo(x + w, y + h - r)
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
  ctx.lineTo(x + r, y + h)
  ctx.quadraticCurveTo(x, y + h, x, y + h - r)
  ctx.lineTo(x, y + r)
  ctx.quadraticCurveTo(x, y, x + r, y)
  ctx.closePath()
}

function wrapText(ctx, text, maxWidth) {
  const words = text.split(/\s+/).filter(Boolean)
  const lines = []
  let current = ''
  for (const w of words) {
    const test = current ? `${current} ${w}` : w
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current)
      current = w
    } else {
      current = test
    }
  }
  if (current) lines.push(current)
  return lines
}

function hexToRgba(hex, alpha) {
  const clean = (hex || '#F97316').replace('#', '')
  const bigint = parseInt(clean, 16)
  const r = (bigint >> 16) & 255
  const g = (bigint >> 8) & 255
  const b = bigint & 255
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

export default function MemeCardModal({ lineup, onClose, onRandomize }) {
  const canvasRef = useRef(null)
  const [preset, setPreset] = useState('gatekeep')
  const [customCaption, setCustomCaption] = useState('')
  const [aspect, setAspect] = useState('square') // 'square' (1080x1080) | 'portrait' (1080x1350)
  const [watermark, setWatermark] = useState('NBA HALL OF PAIN • @NANDONATHANIEL')
  const [rendering, setRendering] = useState(true)
  const [copied, setCopied] = useState(false)

  const teamInfo = NBA_TEAMS[lineup.team] || {
    name: lineup.team_name,
    short: lineup.team,
    color: '#F97316',
  }

  const caption = useMemo(() => {
    const shortUpper = teamInfo.short.toUpperCase()
    if (preset === 'gatekeep') {
      return `DON'T CALL YOURSELF A REAL ${shortUpper} FAN UNLESS YOU SURVIVED THIS STARTING FIVE`
    }
    if (preset === 'disbelief') {
      return `YES, THIS WAS A REAL ${lineup.season} NBA STARTING LINEUP.`
    }
    if (preset === 'survived') {
      return `I WATCHED THE ${lineup.season} ${shortUpper} AND ALL I GOT WAS THIS STARTING FIVE`
    }
    return (customCaption || `REAL ${shortUpper} FANS REMEMBER THIS NIGHT`).toUpperCase()
  }, [preset, customCaption, teamInfo.short, lineup.season])

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  useEffect(() => {
    let cancelled = false

    async function renderCard() {
      setRendering(true)
      const canvas = canvasRef.current
      if (!canvas) return

      const W = 1080
      const H = aspect === 'portrait' ? 1350 : 1080
      canvas.width = W
      canvas.height = H
      const ctx = canvas.getContext('2d')

      // Load CORS-safe ESPN team logo & player headshots in parallel
      const [logoImg, ...headshots] = await Promise.all([
        loadCorsImage(getTeamLogoUrl(lineup.team)),
        ...lineup.starters.map((s) => loadCorsImage(getEspnHeadshotUrl(s.espn_id))),
      ])

      if (cancelled) return

      // 1. Background obsidian + team glow
      const bgGrad = ctx.createLinearGradient(0, 0, 0, H)
      bgGrad.addColorStop(0, '#0B0F17')
      bgGrad.addColorStop(1, '#06080D')
      ctx.fillStyle = bgGrad
      ctx.fillRect(0, 0, W, H)

      const glow = ctx.createRadialGradient(W * 0.5, H * 0.14, 40, W * 0.5, H * 0.25, W * 0.85)
      glow.addColorStop(0, hexToRgba(teamInfo.color, 0.36))
      glow.addColorStop(0.55, hexToRgba(teamInfo.color, 0.08))
      glow.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.fillStyle = glow
      ctx.fillRect(0, 0, W, H)

      // Subtle hardwood court lines
      ctx.strokeStyle = 'rgba(255,255,255,0.03)'
      ctx.lineWidth = 2
      for (let x = 0; x < W; x += 60) {
        ctx.beginPath()
        ctx.moveTo(x, 0)
        ctx.lineTo(x, H)
        ctx.stroke()
      }

      // Top team stripe
      ctx.fillStyle = teamInfo.color
      ctx.fillRect(0, 0, W, 14)

      // 2. Top Meta Row: Team Logo + Franchise + Cursed Score Badge
      const padX = 64
      let cursorY = aspect === 'portrait' ? 84 : 62

      if (logoImg) {
        ctx.drawImage(logoImg, padX, cursorY - 6, 86, 86)
      }

      ctx.fillStyle = '#FFFFFF'
      ctx.font = '700 40px "Oswald", sans-serif'
      ctx.textAlign = 'left'
      ctx.fillText(lineup.team_name.toUpperCase(), padX + 106, cursorY + 34)

      const matchup = lineup.is_home
        ? `vs. ${lineup.opponent_name}`
        : `@ ${lineup.opponent_name}`
      ctx.fillStyle = '#94A3B8'
      ctx.font = '500 24px "Inter", sans-serif'
      const recStr = lineup.team_record ? ` (${lineup.team_record})` : ''
      ctx.fillText(
        `${formatDateLong(lineup.date)}  •  ${matchup}${recStr}`,
        padX + 106,
        cursorY + 68
      )

      // Cursed Score Pill (top right)
      const pillW = 220
      const pillH = 82
      const pillX = W - padX - pillW
      drawRoundedRect(ctx, pillX, cursorY - 4, pillW, pillH, 18)
      ctx.fillStyle = 'rgba(0,0,0,0.55)'
      ctx.fill()
      ctx.strokeStyle = hexToRgba(teamInfo.color, 0.7)
      ctx.lineWidth = 2.5
      ctx.stroke()

      ctx.fillStyle = '#FB923C'
      ctx.font = '700 18px "JetBrains Mono", monospace'
      ctx.textAlign = 'center'
      ctx.fillText('CURSED SCORE', pillX + pillW / 2, cursorY + 24)

      ctx.fillStyle = '#FFFFFF'
      ctx.font = '700 40px "JetBrains Mono", monospace'
      ctx.fillText(`${lineup.cursed_score.toFixed(1)}`, pillX + pillW / 2, cursorY + 66)

      // 3. Headline Meme Caption
      cursorY += aspect === 'portrait' ? 158 : 136
      ctx.textAlign = 'center'
      ctx.fillStyle = '#FFFFFF'
      ctx.font = '700 56px "Oswald", sans-serif'
      const lines = wrapText(ctx, caption, W - padX * 2)
      const lineHeight = 66
      lines.slice(0, 3).forEach((line, idx) => {
        ctx.fillText(line, W / 2, cursorY + idx * lineHeight)
      })

      cursorY += Math.min(lines.length, 3) * lineHeight + (aspect === 'portrait' ? 42 : 22)

      // 4. Starting Five Showcase Cards
      const cardGap = 18
      const totalCardsW = W - padX * 2
      const cardW = (totalCardsW - cardGap * 4) / 5
      const cardH = aspect === 'portrait' ? 470 : 395

      lineup.starters.forEach((p, idx) => {
        const cx = padX + idx * (cardW + cardGap)
        const cy = cursorY

        drawRoundedRect(ctx, cx, cy, cardW, cardH, 20)
        ctx.fillStyle = 'rgba(20, 27, 38, 0.92)'
        ctx.fill()
        ctx.strokeStyle = 'rgba(255,255,255,0.12)'
        ctx.lineWidth = 2
        ctx.stroke()

        // Position chip
        drawRoundedRect(ctx, cx + 12, cy + 12, 42, 30, 8)
        ctx.fillStyle = hexToRgba(teamInfo.color, 0.85)
        ctx.fill()
        ctx.fillStyle = '#FFFFFF'
        ctx.font = '700 18px "JetBrains Mono", monospace'
        ctx.textAlign = 'center'
        ctx.fillText(p.pos, cx + 33, cy + 33)

        // Headshot container
        const imgBoxY = cy + 52
        const imgBoxH = aspect === 'portrait' ? 210 : 168
        ctx.save()
        drawRoundedRect(ctx, cx + 8, imgBoxY, cardW - 16, imgBoxH, 14)
        ctx.clip()

        const hGrad = ctx.createLinearGradient(0, imgBoxY, 0, imgBoxY + imgBoxH)
        hGrad.addColorStop(0, 'rgba(30,41,59,0.7)')
        hGrad.addColorStop(1, 'rgba(15,23,42,0.95)')
        ctx.fillStyle = hGrad
        ctx.fillRect(cx + 8, imgBoxY, cardW - 16, imgBoxH)

        const img = headshots[idx]
        if (img) {
          const scale = Math.max((cardW - 12) / img.width, imgBoxH / img.height)
          const dw = img.width * scale
          const dh = img.height * scale
          const dx = cx + (cardW - dw) / 2
          const dy = imgBoxY + imgBoxH - dh + 6
          ctx.drawImage(img, dx, dy, dw, dh)
        } else {
          const initials = p.name
            .split(' ')
            .slice(0, 2)
            .map((w) => w[0])
            .join('')
            .toUpperCase()
          ctx.fillStyle = '#94A3B8'
          ctx.font = '700 54px "Oswald", sans-serif'
          ctx.textAlign = 'center'
          ctx.fillText(initials, cx + cardW / 2, imgBoxY + imgBoxH / 2 + 18)
        }
        ctx.restore()

        // Player Name (wrapped cleanly)
        ctx.fillStyle = '#FFFFFF'
        ctx.font = '700 25px "Oswald", sans-serif'
        ctx.textAlign = 'center'
        const nameLines = wrapText(ctx, p.name.toUpperCase(), cardW - 18)
        const nameStartY = imgBoxY + imgBoxH + 38
        nameLines.slice(0, 2).forEach((nl, ni) => {
          ctx.fillText(nl, cx + cardW / 2, nameStartY + ni * 30)
        })

        // Season Stats Pill
        const statY = cy + cardH - 58
        ctx.fillStyle = '#CBD5E1'
        ctx.font = '600 18px "JetBrains Mono", monospace'
        ctx.fillText(`${p.ppg} PPG`, cx + cardW / 2, statY)

        ctx.fillStyle = '#94A3B8'
        ctx.font = '500 16px "JetBrains Mono", monospace'
        ctx.fillText(`${p.mpg} MPG • ${p.gp} GP`, cx + cardW / 2, statY + 26)
      })

      // 5. Bottom Scoreboard Result Banner
      const bannerY = cursorY + cardH + (aspect === 'portrait' ? 42 : 28)
      const bannerH = 112
      drawRoundedRect(ctx, padX, bannerY, W - padX * 2, bannerH, 20)
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)'
      ctx.fill()
      ctx.strokeStyle = 'rgba(255,255,255,0.1)'
      ctx.lineWidth = 2
      ctx.stroke()

      // Left side: Final Score
      const isWin = lineup.win === true
      const scoreText =
        lineup.team_score != null
          ? `${isWin ? 'MIRACLE WIN' : 'FINAL SCORE'}  ${lineup.team} ${lineup.team_score} – ${lineup.opponent_score} ${lineup.opponent}`
          : `${lineup.team} vs ${lineup.opponent}`

      ctx.textAlign = 'left'
      ctx.fillStyle = isWin ? '#34D399' : '#FB7185'
      ctx.font = '700 32px "Oswald", sans-serif'
      ctx.fillText(scoreText, padX + 30, bannerY + 50)

      ctx.fillStyle = '#94A3B8'
      ctx.font = '500 18px "JetBrains Mono", monospace'
      ctx.fillText(
        `Avg: ${lineup.avg_mpg} MPG  •  Combined: ${lineup.combined_ppg} PPG  •  ${lineup.pain_tier}`,
        padX + 30,
        bannerY + 86,
        W - padX * 2 - 60
      )

      // 6. Footer Watermark
      ctx.textAlign = 'left'
      ctx.fillStyle = '#64748B'
      ctx.font = '600 20px "JetBrains Mono", monospace'
      ctx.fillText(watermark.toUpperCase() || 'NBA HALL OF PAIN', padX, H - 34)

      ctx.textAlign = 'right'
      ctx.fillStyle = '#94A3B8'
      ctx.fillText(`${lineup.season} SEASON  •  VERIFIED NBA BOX SCORE`, W - padX, H - 34)

      setRendering(false)
    }

    renderCard()
    return () => {
      cancelled = true
    }
  }, [lineup, caption, aspect, watermark, teamInfo.color])

  const handleDownload = () => {
    const canvas = canvasRef.current
    if (!canvas) return
    const link = document.createElement('a')
    link.download = `nba-hall-of-pain-${lineup.team.toLowerCase()}-${lineup.date}.png`
    link.href = canvas.toDataURL('image/png')
    link.click()
  }

  const handleCopyShareText = async () => {
    const names = lineup.starters.map((s) => s.name).join(', ')
    const score =
      lineup.team_score != null
        ? `${lineup.win ? 'W' : 'L'} ${lineup.team_score}-${lineup.opponent_score}`
        : ''
    const text = `You're not a real ${teamInfo.short} fan unless you survived this ${lineup.season} starting five (${formatDateLong(lineup.date)} ${score}):\n\n🏀 ${names}\n🔥 Cursedness Score: ${lineup.cursed_score}/100 (${lineup.pain_tier})\n\n#NBA #NBATwitter`
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // Clipboard fallback ignored
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-5xl rounded-2xl bg-[#0E131C] border border-white/15 shadow-2xl overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <Sparkles className="w-5 h-5 text-orange-400" />
            <div>
              <h2 className="font-display text-lg font-bold uppercase tracking-wide text-white">
                Meme Card Studio
              </h2>
              <p className="text-xs text-slate-400">
                Export a 1080px PNG card ready for X, Instagram Story, or Discord
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {onRandomize && (
              <button
                onClick={onRandomize}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Another Lineup
              </button>
            )}
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body: Live Canvas + Controls */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 p-5">
          {/* Left: Live Preview */}
          <div className="lg:col-span-7 flex flex-col items-center justify-center bg-black/50 rounded-xl p-4 border border-white/10">
            <div className="relative w-full max-w-[460px] flex items-center justify-center">
              <canvas
                ref={canvasRef}
                className="w-full h-auto rounded-lg shadow-2xl border border-white/10"
              />
              {rendering && (
                <div className="absolute inset-0 bg-black/60 backdrop-blur-[2px] rounded-lg flex items-center justify-center text-xs font-mono text-orange-300">
                  Rendering 1080px card...
                </div>
              )}
            </div>
          </div>

          {/* Right: Customization Controls */}
          <div className="lg:col-span-5 flex flex-col justify-between gap-5">
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                  Caption Style
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: 'gatekeep', label: 'Real Fan Gatekeep' },
                    { id: 'disbelief', label: 'Yes, Really Happened' },
                    { id: 'survived', label: 'I Survived Era' },
                    { id: 'custom', label: 'Custom Caption' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      onClick={() => setPreset(opt.id)}
                      className={`px-3 py-2 rounded-lg text-xs font-semibold border text-left transition-all ${
                        preset === opt.id
                          ? 'bg-orange-500/20 border-orange-500/60 text-orange-200'
                          : 'bg-white/[0.03] border-white/10 text-slate-300 hover:bg-white/[0.07]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {preset === 'custom' && (
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                    Your Custom Headline
                  </label>
                  <input
                    type="text"
                    value={customCaption}
                    onChange={(e) => setCustomCaption(e.target.value)}
                    placeholder={`e.g. REAL ${teamInfo.short.toUpperCase()} FANS WATCHED EVERY MINUTE`}
                    maxLength={95}
                    className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-orange-500"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                  Format / Aspect Ratio
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => setAspect('square')}
                    className={`px-3 py-2 rounded-lg text-xs font-semibold border transition-all ${
                      aspect === 'square'
                        ? 'bg-orange-500/20 border-orange-500/60 text-orange-200'
                        : 'bg-white/[0.03] border-white/10 text-slate-300 hover:bg-white/[0.07]'
                    }`}
                  >
                    Square 1:1 (X / Post)
                  </button>
                  <button
                    onClick={() => setAspect('portrait')}
                    className={`px-3 py-2 rounded-lg text-xs font-semibold border transition-all ${
                      aspect === 'portrait'
                        ? 'bg-orange-500/20 border-orange-500/60 text-orange-200'
                        : 'bg-white/[0.03] border-white/10 text-slate-300 hover:bg-white/[0.07]'
                    }`}
                  >
                    Portrait 4:5 (IG / Feed)
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                  Footer Watermark / Your Handle
                </label>
                <input
                  type="text"
                  value={watermark}
                  onChange={(e) => setWatermark(e.target.value)}
                  placeholder="NBA HALL OF PAIN"
                  maxLength={40}
                  className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-sm font-mono text-white placeholder-slate-500 focus:outline-none focus:border-orange-500"
                />
              </div>
            </div>

            {/* Action Buttons */}
            <div className="space-y-2.5 pt-3 border-t border-white/10">
              <button
                onClick={handleDownload}
                disabled={rendering}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl font-semibold text-sm text-white bg-gradient-to-r from-orange-500 to-rose-500 hover:from-orange-400 hover:to-rose-400 disabled:opacity-50 shadow-lg shadow-orange-500/25 transition-all"
              >
                <Download className="w-4 h-4" />
                Download 1080px PNG Card
              </button>

              <button
                onClick={handleCopyShareText}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl font-semibold text-xs text-slate-200 bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 transition-colors"
              >
                {copied ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-400" />
                    Copied share caption!
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    Copy Caption for X / Discord
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
