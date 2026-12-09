import { useState, useMemo } from 'react'
import axios from 'axios'
import { t } from '../i18n.js'
import { formatTime, formatDurationShort, getSteamCapsuleUrl } from '../utils.js'
import { IconHistory, IconTrash, IconClock, IconUsers, IconGamepad } from './Icons.jsx'

const API = '/api'

export default function HistoryView({ lang, history, onRefresh }) {
  const [accountFilter, setAccountFilter] = useState('all')
  const [clearing, setClearing] = useState(false)

  const uniqueAccounts = useMemo(() => {
    const map = new Map()
    for (const h of history) {
      const key = (h.username || h.displayName || 'unknown').toLowerCase()
      if (!map.has(key)) {
        map.set(key, {
          key,
          label: h.displayName || h.username || 'Steam',
        })
      }
    }
    return Array.from(map.values())
  }, [history])

  const filtered = useMemo(() => {
    if (accountFilter === 'all') return history
    return history.filter((h) => (h.username || h.displayName || 'unknown').toLowerCase() === accountFilter)
  }, [history, accountFilter])

  const totalSeconds = useMemo(
    () => filtered.reduce((sum, item) => sum + (item.durationSeconds || 0), 0),
    [filtered]
  )

  const handleDelete = async (id) => {
    try {
      await axios.delete(`${API}/history/${id}`)
      onRefresh()
    } catch { /* ignore */ }
  }

  const handleClearAll = async () => {
    setClearing(true)
    try {
      await axios.delete(`${API}/history`)
      onRefresh()
    } finally {
      setClearing(false)
    }
  }

  const formatDate = (iso) => {
    const d = new Date(iso)
    const locale = lang === 'tr' ? 'tr-TR' : 'en-US'
    return `${d.toLocaleDateString(locale, { day: '2-digit', month: 'short', year: 'numeric' })} · ${d.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })}`
  }

  return (
    <div className="subpage fade-in">
      <div className="subpage-head">
        <div>
          <h1>{t(lang, 'history_title')}</h1>
          <p>{t(lang, 'history_subtitle')}</p>
        </div>
        {history.length > 0 && (
          <button type="button" className="btn btn-danger-soft btn-sm" onClick={handleClearAll} disabled={clearing}>
            <IconTrash size={14} /> {t(lang, 'clear_all')}
          </button>
        )}
      </div>

      <div className="stats-strip">
        <div className="panel stat-tile">
          <div className="stat-icon"><IconHistory size={18} /></div>
          <div>
            <div className="stat-val">{filtered.length}</div>
            <div className="stat-lbl">{t(lang, 'history_total_sessions')}</div>
          </div>
        </div>
        <div className="panel stat-tile">
          <div className="stat-icon"><IconClock size={18} /></div>
          <div>
            <div className="stat-val">{formatDurationShort(lang, totalSeconds)}</div>
            <div className="stat-lbl">{t(lang, 'history_total_time')}</div>
          </div>
        </div>
        <div className="panel stat-tile">
          <div className="stat-icon"><IconUsers size={18} /></div>
          <div>
            <div className="stat-val">{uniqueAccounts.length}</div>
            <div className="stat-lbl">{t(lang, 'history_unique_accounts')}</div>
          </div>
        </div>
      </div>

      {uniqueAccounts.length > 1 && (
        <div className="pill-tabs" style={{ marginBottom: 16 }}>
          <button
            type="button"
            className={`pill-tab ${accountFilter === 'all' ? 'active' : ''}`}
            onClick={() => setAccountFilter('all')}
          >
            {t(lang, 'history_filter_all')} ({history.length})
          </button>
          {uniqueAccounts.map((acc) => (
            <button
              key={acc.key}
              type="button"
              className={`pill-tab ${accountFilter === acc.key ? 'active' : ''}`}
              onClick={() => setAccountFilter(acc.key)}
            >
              {acc.label}
            </button>
          ))}
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="panel empty-box">
          <IconHistory size={34} />
          <h3>{t(lang, 'no_history_title')}</h3>
          <p>{t(lang, 'no_history_desc')}</p>
        </div>
      ) : (
        <div className="history-stack">
          {filtered.map((entry) => (
            <div key={entry.id} className="panel history-card">
              <div className="history-card-main">
                <div className="history-games">
                  {(entry.games || []).map((g, i) => (
                    <span key={`${g.appid}-${i}`} className="history-game-chip">
                      <img
                        src={getSteamCapsuleUrl(g.appid)}
                        alt={g.name}
                        onError={(e) => { e.currentTarget.style.display = 'none' }}
                      />
                      <IconGamepad size={12} />
                      <span>{g.name}</span>
                    </span>
                  ))}
                </div>
                <div className="history-meta">
                  <span className="history-dur mono"><IconClock size={12} /> {formatTime(entry.durationSeconds)}</span>
                  <span className="sep">·</span>
                  <span>{formatDate(entry.date)}</span>
                  {(entry.displayName || entry.username) && (
                    <>
                      <span className="sep">·</span>
                      <span className="history-user">{entry.displayName || entry.username}</span>
                    </>
                  )}
                </div>
              </div>
              <button
                type="button"
                className="icon-btn icon-btn--danger"
                onClick={() => handleDelete(entry.id)}
                title={t(lang, 'delete_record_title')}
              >
                <IconTrash size={14} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
