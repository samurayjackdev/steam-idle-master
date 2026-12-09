import { useState, useEffect, useCallback, useMemo } from 'react'
import axios from 'axios'
import './index.css'
import { detectInitialLang, setLang as persistLang, t } from './i18n.js'
import appLogo from './assets/app-logo.png'
import AccountWorkspace from './components/AccountWorkspace.jsx'
import HistoryView from './components/HistoryView.jsx'
import SettingsView from './components/SettingsView.jsx'
import { formatTime } from './utils.js'
import {
  IconGamepad,
  IconHistory,
  IconSettings,
  IconPlus,
  IconStop,
  IconX,
  IconColumns,
  IconSquare,
  IconUserPlus,
  IconWinMin,
  IconWinMax,
  IconWinRestore,
  IconWinClose,
} from './components/Icons.jsx'

const API = '/api'
const POLL_MS = 1500

export default function App() {
  const [activeNav, setActiveNav] = useState('workspace')
  const [activeSlotId, setActiveSlotId] = useState('slot-1')
  const [viewMode, setViewMode] = useState('focus') // 'focus' | 'split'
  const [lang, setLangState] = useState(detectInitialLang())

  const [serverState, setServerState] = useState(null)
  const [savedAccounts, setSavedAccounts] = useState([])
  const [history, setHistory] = useState([])
  const [addingSlot, setAddingSlot] = useState(false)
  const [stoppingAll, setStoppingAll] = useState(false)
  const [backendOffline, setBackendOffline] = useState(false)
  const [isMaximized, setIsMaximized] = useState(false)

  const winApi = typeof window !== 'undefined' ? window.electronWindow : null
  const isDesktopApp = Boolean(winApi?.isElectron)

  useEffect(() => {
    if (!winApi?.isElectron) return undefined
    winApi.isMaximized?.().then((val) => setIsMaximized(Boolean(val))).catch(() => {})
    return winApi.onMaximizedChange?.((val) => setIsMaximized(Boolean(val)))
  }, [winApi])

  const handleLangChange = (nextLang) => {
    setLangState(nextLang)
    persistLang(nextLang)
  }

  const fetchState = useCallback(async () => {
    try {
      const res = await axios.get(`${API}/state`)
      setServerState(res.data)
      setBackendOffline(false)
    } catch {
      setBackendOffline(true)
    }
  }, [])

  const fetchSavedAccounts = useCallback(async () => {
    try {
      const res = await axios.get(`${API}/saved-accounts`)
      setSavedAccounts(Array.isArray(res.data) ? res.data : [])
    } catch { /* ignore */ }
  }, [])

  const fetchHistory = useCallback(async () => {
    try {
      const res = await axios.get(`${API}/history`)
      setHistory(Array.isArray(res.data) ? res.data : [])
    } catch { /* ignore */ }
  }, [])

  useEffect(() => {
    fetchState()
    fetchSavedAccounts()
    fetchHistory()
    const stateTimer = setInterval(fetchState, POLL_MS)
    const savedTimer = setInterval(fetchSavedAccounts, 6000)
    return () => {
      clearInterval(stateTimer)
      clearInterval(savedTimer)
    }
  }, [fetchState, fetchSavedAccounts, fetchHistory])

  const slots = useMemo(() => serverState?.slots || [], [serverState])

  // Aktif slot silindiyse veya yoksa ilk slota dön
  useEffect(() => {
    if (slots.length > 0 && !slots.some((s) => s.id === activeSlotId)) {
      setActiveSlotId(slots[0].id)
    }
    if (slots.length <= 1 && viewMode === 'split') {
      setViewMode('focus')
    }
  }, [slots, activeSlotId, viewMode])

  const handleSettingsChange = async (nextSettings) => {
    try {
      await axios.put(`${API}/settings`, nextSettings)
      await fetchState()
      await fetchSavedAccounts()
    } catch { /* ignore */ }
  }

  const handleAddSlot = async () => {
    setAddingSlot(true)
    try {
      const res = await axios.post(`${API}/slots`)
      const createdId = res.data?.slot?.id
      await fetchState()
      setActiveNav('workspace')
      if (createdId) {
        setActiveSlotId(createdId)
      }
    } finally {
      setAddingSlot(false)
    }
  }

  const handleRemoveSlot = async (slotId) => {
    try {
      await axios.delete(`${API}/slots/${slotId}`)
      await fetchState()
      await fetchHistory()
    } catch { /* ignore */ }
  }

  const handleStopAll = async () => {
    setStoppingAll(true)
    try {
      await axios.post(`${API}/idle/stop-all`)
      await fetchState()
      await fetchHistory()
    } finally {
      setStoppingAll(false)
    }
  }

  const summary = serverState?.summary || {
    totalSlots: slots.length,
    connectedCount: 0,
    idlingCount: 0,
    totalIdlingGames: 0,
  }
  const settings = serverState?.settings || { rememberMe: false }
  const activeSlot = slots.find((s) => s.id === activeSlotId) || slots[0] || null

  const statusPillText = summary.idlingCount > 0
    ? t(lang, 'active_playing_count', { n: summary.idlingCount })
    : summary.connectedCount > 0
      ? t(lang, 'connected_count_label', { n: summary.connectedCount })
      : t(lang, 'no_active_accounts')

  const statusPillCls = summary.idlingCount > 0
    ? 'playing'
    : summary.connectedCount > 0
      ? 'online'
      : 'offline'

  return (
    <div className={`shell ${isDesktopApp ? 'shell--desktop' : ''} ${isMaximized ? 'shell--maximized' : ''}`}>
      {/* ─── Fixed Carbon Left Sidebar ─── */}
      <aside className="sidebar">
        <div className="sidebar-brand">
          <button
            type="button"
            className="brand-btn"
            onClick={() => setActiveNav('workspace')}
          >
            <img src={appLogo} alt="Steam Idler" className="brand-logo" />
            <span className="brand-wordmark">
              Steam<span className="brand-accent">Idler</span>
            </span>
          </button>
        </div>

        <nav className="sidebar-nav" aria-label="Main navigation">
          <button
            type="button"
            className={`side-item ${activeNav === 'workspace' ? 'active' : ''}`}
            onClick={() => setActiveNav('workspace')}
          >
            <IconGamepad size={18} />
            <span>{t(lang, 'nav_workspace')}</span>
          </button>
          <button
            type="button"
            className={`side-item ${activeNav === 'history' ? 'active' : ''}`}
            onClick={() => { setActiveNav('history'); fetchHistory() }}
          >
            <IconHistory size={18} />
            <span>{t(lang, 'nav_history')}</span>
            {history.length > 0 && <span className="side-count">{history.length}</span>}
          </button>
          <button
            type="button"
            className={`side-item ${activeNav === 'settings' ? 'active' : ''}`}
            onClick={() => setActiveNav('settings')}
          >
            <IconSettings size={18} />
            <span>{t(lang, 'nav_settings')}</span>
          </button>
        </nav>

        <div className="sidebar-accounts">
          <div className="sidebar-group-head">
            <span>{t(lang, 'sidebar_accounts_heading')}</span>
            <span className="sidebar-group-count">{slots.length}</span>
          </div>

          <div className="sidebar-account-list">
            {slots.map((slot) => {
              const isSelected = activeNav === 'workspace' && (viewMode === 'split' || activeSlot?.id === slot.id)
              const isPlaying = slot.idlingGames?.length > 0
              const firstGameId = slot.idlingGames?.[0]
              const firstGame = firstGameId
                ? (slot.games || []).find((g) => g.appid === firstGameId)
                : null

              let subText = t(lang, 'status_disconnected')
              let dotCls = 'offline'
              if (isPlaying) {
                subText = `${firstGame ? firstGame.name : `App ${firstGameId}`} · ${formatTime(slot.totalIdleTime)}`
                dotCls = 'playing'
              } else if (slot.loggedIn) {
                subText = t(lang, 'status_connected')
                dotCls = 'online'
              } else if (slot.status === 'qr') {
                subText = slot.qrScanned ? t(lang, 'status_qr_scanned') : t(lang, 'status_qr')
                dotCls = 'warn'
              } else if (slot.status === 'connecting') {
                subText = t(lang, 'status_connecting')
                dotCls = 'warn'
              } else if (slot.status === 'steamguard') {
                subText = t(lang, 'status_steamguard')
                dotCls = 'warn'
              }

              return (
                <div
                  key={slot.id}
                  className={`account-tile ${isSelected ? 'active' : ''} ${isPlaying ? 'playing' : ''}`}
                  onClick={() => {
                    setActiveNav('workspace')
                    setActiveSlotId(slot.id)
                  }}
                >
                  <div className={`account-tile-avatar ${isPlaying ? 'playing' : ''}`}>
                    {slot.avatarUrl
                      ? <img src={slot.avatarUrl} alt={slot.displayName} />
                      : <span>{slot.loggedIn ? (slot.displayName || slot.username || '?')[0]?.toUpperCase() : slot.index}</span>}
                    <span className={`avatar-dot dot--${dotCls}`} />
                  </div>

                  <div className="account-tile-copy">
                    <div className="account-tile-name">
                      {slot.loggedIn ? (slot.displayName || slot.username) : t(lang, 'slot_label', { n: slot.index })}
                    </div>
                    <div className={`account-tile-sub ${isPlaying ? 'live' : ''}`}>{subText}</div>
                  </div>

                  {slots.length > 1 && (
                    <button
                      type="button"
                      className="account-tile-remove"
                      title={t(lang, 'remove_slot')}
                      onClick={(e) => {
                        e.stopPropagation()
                        handleRemoveSlot(slot.id)
                      }}
                    >
                      <IconX size={13} />
                    </button>
                  )}
                </div>
              )
            })}

            {slots.length < 6 && (
              <button
                id="sidebar-add-account-btn"
                type="button"
                className="add-account-tile"
                onClick={handleAddSlot}
                disabled={addingSlot}
              >
                <span className="add-account-icon"><IconUserPlus size={15} /></span>
                <div className="add-account-copy">
                  <span className="add-account-title">{t(lang, 'add_account')}</span>
                  {slots.length === 1 && (
                    <span className="add-account-hint">{t(lang, 'add_second_account_hint')}</span>
                  )}
                </div>
              </button>
            )}
          </div>
        </div>

        <div className="sidebar-footer">
          {summary.idlingCount > 0 && (
            <button
              type="button"
              className="btn btn-danger-soft btn-sm btn-full"
              onClick={handleStopAll}
              disabled={stoppingAll}
            >
              <IconStop size={13} /> {t(lang, 'stop_all')} ({summary.idlingCount})
            </button>
          )}
          <div className="sidebar-credit">
            <span>Developed with</span>
            <span className="credit-heart" aria-hidden="true">❤️</span>
            <a
              href="https://github.com/samurayjackdev"
              target="_blank"
              rel="noreferrer"
              className="credit-link"
            >
              <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
                <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8z" />
              </svg>
              <span>samurayjackdev</span>
            </a>
          </div>
        </div>
      </aside>

      {/* ─── Main Right Column ─── */}
      <div className="main-col">
        {/* Sticky Frosted Header */}
        <header className="app-header">
          <div className="header-left">
            <div className="header-context">
              <span className="header-context-title">
                {activeNav === 'history'
                  ? t(lang, 'nav_history')
                  : activeNav === 'settings'
                    ? t(lang, 'nav_settings')
                    : viewMode === 'split'
                      ? `${t(lang, 'sidebar_accounts_heading')} (${slots.length})`
                      : activeSlot?.loggedIn
                        ? (activeSlot.displayName || activeSlot.username)
                        : t(lang, 'slot_label', { n: activeSlot?.index || 1 })}
              </span>
            </div>
          </div>

          <div className="header-right">
            {activeNav === 'workspace' && slots.length >= 2 && (
              <div className="header-view-toggle">
                <button
                  type="button"
                  className={viewMode === 'focus' ? 'active' : ''}
                  onClick={() => setViewMode('focus')}
                >
                  <IconSquare size={14} /> {t(lang, 'view_focus')}
                </button>
                <button
                  type="button"
                  className={viewMode === 'split' ? 'active' : ''}
                  onClick={() => setViewMode('split')}
                >
                  <IconColumns size={14} /> {t(lang, 'view_split')}
                </button>
              </div>
            )}

            <div className={`status-chip status-chip--${statusPillCls}`}>
              <span className={`dot dot--${statusPillCls}`} />
              <span>{statusPillText}</span>
            </div>

            {slots.length < 6 && (
              <button
                id="header-add-account-btn"
                type="button"
                className="header-action-btn"
                onClick={handleAddSlot}
                disabled={addingSlot}
              >
                <IconPlus size={15} />
                <span>{t(lang, 'add_account')}</span>
              </button>
            )}

            <button
              type="button"
              className="header-action-btn header-lang-btn"
              onClick={() => handleLangChange(lang === 'tr' ? 'en' : 'tr')}
              title={t(lang, 'language')}
            >
              {lang === 'tr' ? 'TR' : 'EN'}
            </button>

            {isDesktopApp && (
              <div className="win-controls" role="group" aria-label="Window controls">
                <button
                  type="button"
                  className="win-btn"
                  onClick={() => winApi.minimize()}
                  title={t(lang, 'win_minimize')}
                  aria-label={t(lang, 'win_minimize')}
                >
                  <IconWinMin size={14} />
                </button>
                <button
                  type="button"
                  className="win-btn"
                  onClick={() => winApi.toggleMaximize()}
                  title={isMaximized ? t(lang, 'win_restore') : t(lang, 'win_maximize')}
                  aria-label={isMaximized ? t(lang, 'win_restore') : t(lang, 'win_maximize')}
                >
                  {isMaximized ? <IconWinRestore size={13} /> : <IconWinMax size={13} />}
                </button>
                <button
                  type="button"
                  className="win-btn win-btn--close"
                  onClick={() => winApi.close()}
                  title={t(lang, 'win_close')}
                  aria-label={t(lang, 'win_close')}
                >
                  <IconWinClose size={14} />
                </button>
              </div>
            )}
          </div>
        </header>

        {backendOffline && (
          <div className="offline-strip">{t(lang, 'cannot_reach_backend')}</div>
        )}

        {/* Workspace Canvas */}
        <main className="page-canvas">
          {activeNav === 'workspace' && viewMode === 'focus' && activeSlot && (
            <AccountWorkspace
              key={activeSlot.id}
              lang={lang}
              slot={activeSlot}
              mode="focus"
              totalSlots={slots.length}
              savedAccounts={savedAccounts}
              rememberMe={settings.rememberMe}
              onSettingsChange={handleSettingsChange}
              onStateChange={fetchState}
              onHistoryChange={fetchHistory}
              onSavedAccountsChange={fetchSavedAccounts}
              onRemoveSlot={handleRemoveSlot}
            />
          )}

          {activeNav === 'workspace' && viewMode === 'split' && (
            <div className="split-grid">
              {slots.map((slot) => (
                <AccountWorkspace
                  key={slot.id}
                  lang={lang}
                  slot={slot}
                  mode="split"
                  totalSlots={slots.length}
                  savedAccounts={savedAccounts}
                  rememberMe={settings.rememberMe}
                  onSettingsChange={handleSettingsChange}
                  onStateChange={fetchState}
                  onHistoryChange={fetchHistory}
                  onSavedAccountsChange={fetchSavedAccounts}
                  onRemoveSlot={handleRemoveSlot}
                />
              ))}
            </div>
          )}

          {activeNav === 'history' && (
            <HistoryView lang={lang} history={history} onRefresh={fetchHistory} />
          )}

          {activeNav === 'settings' && (
            <SettingsView
              lang={lang}
              onLangChange={handleLangChange}
              settings={settings}
              onSettingsChange={handleSettingsChange}
              savedAccounts={savedAccounts}
              onSavedAccountsChange={fetchSavedAccounts}
            />
          )}
        </main>
      </div>
    </div>
  )
}
