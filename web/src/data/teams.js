export const NBA_TEAMS = {
  ATL: { name: 'Atlanta Hawks', short: 'Hawks', color: '#E03A3E', espn: 'atl' },
  BOS: { name: 'Boston Celtics', short: 'Celtics', color: '#007A33', espn: 'bos' },
  BKN: { name: 'Brooklyn Nets', short: 'Nets', color: '#788496', espn: 'bkn' },
  CHA: { name: 'Charlotte Hornets', short: 'Hornets', color: '#00788C', espn: 'cha' },
  CHI: { name: 'Chicago Bulls', short: 'Bulls', color: '#CE1141', espn: 'chi' },
  CLE: { name: 'Cleveland Cavaliers', short: 'Cavaliers', color: '#860038', espn: 'cle' },
  DAL: { name: 'Dallas Mavericks', short: 'Mavericks', color: '#00538C', espn: 'dal' },
  DEN: { name: 'Denver Nuggets', short: 'Nuggets', color: '#FEC524', espn: 'den' },
  DET: { name: 'Detroit Pistons', short: 'Pistons', color: '#C8102E', espn: 'det' },
  GSW: { name: 'Golden State Warriors', short: 'Warriors', color: '#1D428A', espn: 'gs' },
  HOU: { name: 'Houston Rockets', short: 'Rockets', color: '#CE1141', espn: 'hou' },
  IND: { name: 'Indiana Pacers', short: 'Pacers', color: '#FDBB30', espn: 'ind' },
  LAC: { name: 'LA Clippers', short: 'Clippers', color: '#C8102E', espn: 'lac' },
  LAL: { name: 'Los Angeles Lakers', short: 'Lakers', color: '#552583', espn: 'lal' },
  MEM: { name: 'Memphis Grizzlies', short: 'Grizzlies', color: '#5D76A9', espn: 'mem' },
  MIA: { name: 'Miami Heat', short: 'Heat', color: '#98002E', espn: 'mia' },
  MIL: { name: 'Milwaukee Bucks', short: 'Bucks', color: '#00471B', espn: 'mil' },
  MIN: { name: 'Minnesota Timberwolves', short: 'Timberwolves', color: '#236192', espn: 'min' },
  NOP: { name: 'New Orleans Pelicans', short: 'Pelicans', color: '#C8102E', espn: 'no' },
  NYK: { name: 'New York Knicks', short: 'Knicks', color: '#F58426', espn: 'ny' },
  OKC: { name: 'Oklahoma City Thunder', short: 'Thunder', color: '#007AC1', espn: 'okc' },
  ORL: { name: 'Orlando Magic', short: 'Magic', color: '#0077C0', espn: 'orl' },
  PHI: { name: 'Philadelphia 76ers', short: '76ers', color: '#006BB6', espn: 'phi' },
  PHX: { name: 'Phoenix Suns', short: 'Suns', color: '#E56020', espn: 'phx' },
  POR: { name: 'Portland Trail Blazers', short: 'Trail Blazers', color: '#E03A3E', espn: 'por' },
  SAC: { name: 'Sacramento Kings', short: 'Kings', color: '#5A2D81', espn: 'sac' },
  SAS: { name: 'San Antonio Spurs', short: 'Spurs', color: '#C4CED4', espn: 'sa' },
  TOR: { name: 'Toronto Raptors', short: 'Raptors', color: '#CE1141', espn: 'tor' },
  UTA: { name: 'Utah Jazz', short: 'Jazz', color: '#753BBD', espn: 'utah' },
  WAS: { name: 'Washington Wizards', short: 'Wizards', color: '#E31837', espn: 'wsh' },
}

export const TEAM_ABBRS = Object.keys(NBA_TEAMS).sort()

export function getTeamLogoUrl(abbr) {
  const slug = NBA_TEAMS[abbr]?.espn || abbr.toLowerCase()
  return `https://a.espncdn.com/i/teamlogos/nba/500/${slug}.png`
}

export function getNbaHeadshotUrl(nbaId) {
  if (!nbaId) return null
  return `https://cdn.nba.com/headshots/nba/latest/260x190/${nbaId}.png`
}

export function getEspnHeadshotUrl(espnId) {
  if (!espnId) return null
  return `https://a.espncdn.com/i/headshots/nba/players/full/${espnId}.png`
}

export function getTierStyle(score) {
  if (score >= 85) {
    return {
      label: 'Certified Sicko Classic',
      badge: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
      bar: 'from-orange-500 to-rose-500',
      ring: 'ring-rose-500/40',
    }
  }
  if (score >= 72) {
    return {
      label: 'Hall of Pain',
      badge: 'bg-orange-500/20 text-orange-300 border-orange-500/40',
      bar: 'from-amber-400 to-orange-500',
      ring: 'ring-orange-500/40',
    }
  }
  if (score >= 58) {
    return {
      label: 'Real Fan Test',
      badge: 'bg-amber-500/15 text-amber-300 border-amber-500/35',
      bar: 'from-yellow-400 to-amber-500',
      ring: 'ring-amber-500/30',
    }
  }
  return {
    label: 'Bench Mob Special',
    badge: 'bg-sky-500/15 text-sky-300 border-sky-500/35',
    bar: 'from-sky-400 to-indigo-500',
    ring: 'ring-sky-500/30',
  }
}

export const TAG_STYLES = {
  'Miracle W': 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
  'Blowout Pain': 'bg-rose-500/15 text-rose-300 border-rose-500/35',
  'Sicko Classic': 'bg-fuchsia-500/15 text-fuchsia-300 border-fuchsia-500/35',
  'Mid-Season Chaos': 'bg-orange-500/15 text-orange-300 border-orange-500/35',
  'G-League Call-Up': 'bg-violet-500/15 text-violet-300 border-violet-500/35',
  'Tank Mode': 'bg-red-500/15 text-red-300 border-red-500/35',
  'End-of-Season Rest': 'bg-slate-500/15 text-slate-300 border-slate-500/30',
  'The Bubble': 'bg-cyan-500/15 text-cyan-300 border-cyan-500/35',
}

export function formatDateLong(dateStr) {
  if (!dateStr) return ''
  const [y, m, d] = dateStr.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d))
  return dt.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  })
}
