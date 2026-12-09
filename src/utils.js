import { t } from './i18n.js'

export function formatTime(secs) {
  if (!secs || secs < 0) return '00:00:00'
  const h = Math.floor(secs / 3600)
  const m = Math.floor((secs % 3600) / 60)
  const s = secs % 60
  return [h, m, s].map((v) => String(v).padStart(2, '0')).join(':')
}

export function formatDurationShort(lang, secs) {
  if (!secs || secs < 60) return `${secs || 0}s`
  const h = Math.floor(secs / 3600)
  const m = Math.floor((secs % 3600) / 60)
  if (h === 0) return t(lang, 'playtime_minutes', { m })
  if (m === 0) return t(lang, 'playtime_hours', { h })
  return t(lang, 'playtime_hours_minutes', { h, m })
}

export function formatPlaytime(lang, minutes) {
  if (!minutes || minutes <= 0) return t(lang, 'playtime_zero')
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  if (h === 0) return t(lang, 'playtime_minutes', { m })
  if (m === 0) return t(lang, 'playtime_hours', { h })
  return t(lang, 'playtime_hours_minutes', { h, m })
}

export function timeAgo(lang, ms) {
  if (!ms) return t(lang, 'time_saved_now')
  const diff = Date.now() - ms
  const days = Math.floor(diff / 86400000)
  const hours = Math.floor(diff / 3600000)
  if (days > 0) return t(lang, 'time_saved_days', { days })
  if (hours > 0) return t(lang, 'time_saved_hours', { hours })
  return t(lang, 'time_saved_now')
}

export function getSteamHeaderUrl(appid) {
  return `https://cdn.cloudflare.steamstatic.com/steam/apps/${appid}/header.jpg`
}

export function getSteamCapsuleUrl(appid) {
  return `https://cdn.cloudflare.steamstatic.com/steam/apps/${appid}/capsule_sm_120.jpg`
}

export const POPULAR_STEAM_GAMES = [
  { appid: 730, name: 'Counter-Strike 2' },
  { appid: 570, name: 'Dota 2' },
  { appid: 578080, name: 'PUBG: BATTLEGROUNDS' },
  { appid: 271590, name: 'Grand Theft Auto V' },
  { appid: 252490, name: 'Rust' },
  { appid: 1172470, name: 'Apex Legends' },
  { appid: 440, name: 'Team Fortress 2' },
  { appid: 227300, name: 'Euro Truck Simulator 2' },
]

export function arraysEqualAsSets(a = [], b = []) {
  if (a.length !== b.length) return false
  const setA = new Set(a)
  return b.every((item) => setA.has(item))
}
