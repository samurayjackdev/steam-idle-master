import { useState, useEffect, useMemo } from 'react'
import axios from 'axios'
import { t } from '../i18n.js'
import appLogo from '../assets/app-logo.png'
import {
  formatTime,
  formatPlaytime,
  timeAgo,
  getSteamHeaderUrl,
  getSteamCapsuleUrl,
  arraysEqualAsSets,
} from '../utils.js'
import {
  IconQr,
  IconKey,
  IconBookmark,
  IconPlay,
  IconStop,
  IconTrash,
  IconRefresh,
  IconSearch,
  IconLogOut,
  IconGamepad,
  IconCheck,
  IconX,
  IconEye,
  IconAlert,
  IconSparkles,
  IconGrid,
  IconList,
  IconUsers,
} from './Icons.jsx'

const API = '/api'

function SteamCover({ appid, name, variant = 'header', className = '' }) {
  const [stage, setStage] = useState(variant === 'header' ? 0 : 1)

  if (stage >= 2) {
    return (
      <div className={`cover-fallback ${className}`}>
        <IconGamepad size={variant === 'header' ? 24 : 15} />
      </div>
    )
  }

  const src = stage === 0 ? getSteamHeaderUrl(appid) : getSteamCapsuleUrl(appid)
  return (
    <img
      src={src}
      alt={name}
      loading="lazy"
      className={className}
      onError={() => setStage((s) => s + 1)}
    />
  )
}

function getSlotStatus(lang, slot) {
  if (slot.idlingGames?.length > 0) return { label: t(lang, 'status_idling'), cls: 'playing' }
  if (slot.status === 'connected') return { label: t(lang, 'status_connected'), cls: 'online' }
  if (slot.status === 'connecting') return { label: t(lang, 'status_connecting'), cls: 'warn' }
  if (slot.status === 'steamguard') return { label: t(lang, 'status_steamguard'), cls: 'warn' }
  if (slot.status === 'qr') {
    return {
      label: slot.qrScanned ? t(lang, 'status_qr_scanned') : t(lang, 'status_qr'),
      cls: slot.qrScanned ? 'playing' : 'warn',
    }
  }
  if (slot.status === 'error') return { label: t(lang, 'status_error'), cls: 'error' }
  return { label: t(lang, 'status_disconnected'), cls: 'offline' }
}

export default function AccountWorkspace({
  lang,
  slot,
  mode = 'focus', // 'focus' | 'split'
  totalSlots = 1,
  savedAccounts = [],
  rememberMe = false,
  onSettingsChange,
  onStateChange,
  onHistoryChange,
  onSavedAccountsChange,
  onRemoveSlot,
}) {
  const isSplit = mode === 'split'
  const isIdling = slot.idlingGames?.length > 0
  const statusInfo = getSlotStatus(lang, slot)

  // Auth states
  const [authTab, setAuthTab] = useState('qr')
  const [qrLoading, setQrLoading] = useState(false)
  const [form, setForm] = useState({ username: '', password: '', sharedSecret: '' })
  const [showPass, setShowPass] = useState(false)
  const [showSecret, setShowSecret] = useState(false)
  const [loginBusy, setLoginBusy] = useState(false)
  const [localError, setLocalError] = useState('')
  const [guardCode, setGuardCode] = useState('')
  const [guardBusy, setGuardBusy] = useState(false)
  const [tokenBusyUser, setTokenBusyUser] = useState('')

  // Library & Playing states
  const [selectedGames, setSelectedGames] = useState([])
  const [localSearch, setLocalSearch] = useState('')
  const [sortBy, setSortBy] = useState('playtime')
  const [libraryView, setLibraryView] = useState('grid')
  const [actionBusy, setActionBusy] = useState(false)
  const [refreshingGames, setRefreshingGames] = useState(false)

  useEffect(() => {
    if (!slot.loggedIn) {
      setSelectedGames([])
      setLocalSearch('')
    } else if (slot.idlingGames?.length > 0 && selectedGames.length === 0) {
      setSelectedGames(slot.idlingGames)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slot.loggedIn, slot.steamId])

  const filteredGames = useMemo(() => {
    const base = slot.games || []
    const q = localSearch.trim().toLowerCase()
    const list = q
      ? base.filter((g) => g.name.toLowerCase().includes(q) || String(g.appid).includes(q))
      : base

    const copy = [...list]
    if (sortBy === 'name') {
      copy.sort((a, b) => a.name.localeCompare(b.name))
    } else if (sortBy === 'selected') {
      copy.sort((a, b) => {
        const sa = selectedGames.includes(a.appid) ? 1 : 0
        const sb = selectedGames.includes(b.appid) ? 1 : 0
        if (sb !== sa) return sb - sa
        return (b.playtime || 0) - (a.playtime || 0)
      })
    } else {
      copy.sort((a, b) => (b.playtime || 0) - (a.playtime || 0))
    }
    return copy
  }, [slot.games, localSearch, sortBy, selectedGames])

  const selectionDiffers = isIdling && selectedGames.length > 0 && !arraysEqualAsSets(selectedGames, slot.idlingGames)
  const availableSavedCount = rememberMe ? savedAccounts.length : 0
  const activeError = localError || slot.errorMessage

  const idlingGameObjs = (slot.idlingGames || []).map((id) => {
    const found = (slot.games || []).find((g) => g.appid === id)
    return found || { appid: id, name: `App ${id}` }
  })

  // ─── Actions ───────────────────────────────────────────────────────────────
  const handleStartQR = async () => {
    setLocalError('')
    setQrLoading(true)
    try {
      await axios.post(`${API}/slots/${slot.id}/login/qr`)
      await onStateChange()
    } catch (err) {
      setLocalError(err.response?.data?.error || t(lang, 'cannot_reach_backend'))
    } finally {
      setQrLoading(false)
    }
  }

  const handleCancelAuth = async () => {
    setLocalError('')
    setGuardCode('')
    try {
      await axios.post(`${API}/slots/${slot.id}/cancel`)
      await onStateChange()
    } catch { /* ignore */ }
  }

  const handlePasswordLogin = async (e) => {
    e.preventDefault()
    if (!form.username.trim() || !form.password) {
      setLocalError(t(lang, 'username_password_required'))
      return
    }
    setLocalError('')
    setLoginBusy(true)
    try {
      await axios.post(`${API}/slots/${slot.id}/login`, {
        username: form.username.trim(),
        password: form.password,
        sharedSecret: form.sharedSecret.trim(),
      })
      setForm({ username: '', password: '', sharedSecret: '' })
      await onStateChange()
    } catch (err) {
      setLocalError(err.response?.data?.error || t(lang, 'login_failed'))
    } finally {
      setLoginBusy(false)
    }
  }

  const handleTokenLogin = async (username) => {
    setLocalError('')
    setTokenBusyUser(username)
    try {
      await axios.post(`${API}/slots/${slot.id}/login/token`, { username })
      await onStateChange()
      await onSavedAccountsChange()
    } catch (err) {
      setLocalError(err.response?.data?.error || t(lang, 'login_failed'))
    } finally {
      setTokenBusyUser('')
    }
  }

  const handleDeleteSaved = async (username) => {
    try {
      await axios.delete(`${API}/saved-accounts/${encodeURIComponent(username)}`)
      await onSavedAccountsChange()
    } catch { /* ignore */ }
  }

  const handleSubmitGuard = async (e) => {
    e.preventDefault()
    if (!guardCode.trim()) {
      setLocalError(t(lang, 'code_required'))
      return
    }
    setLocalError('')
    setGuardBusy(true)
    try {
      await axios.post(`${API}/slots/${slot.id}/steamguard`, { code: guardCode.trim() })
      setGuardCode('')
      await onStateChange()
    } catch (err) {
      setLocalError(err.response?.data?.error || t(lang, 'code_send_failed'))
    } finally {
      setGuardBusy(false)
    }
  }

  const handleLogout = async () => {
    setActionBusy(true)
    try {
      await axios.post(`${API}/slots/${slot.id}/logout`)
      setSelectedGames([])
      await onStateChange()
      await onHistoryChange()
      await onSavedAccountsChange()
    } finally {
      setActionBusy(false)
    }
  }

  const handlePersonaChange = async (personaState) => {
    try {
      await axios.post(`${API}/slots/${slot.id}/persona`, { personaState })
      await onStateChange()
    } catch { /* ignore */ }
  }

  const handleToggleGame = (appid) => {
    setSelectedGames((prev) => {
      if (prev.includes(appid)) return prev.filter((id) => id !== appid)
      if (prev.length >= 32) return prev
      return [...prev, appid]
    })
  }

  const handleStartIdle = async () => {
    if (selectedGames.length === 0) return
    setActionBusy(true)
    setLocalError('')
    try {
      await axios.post(`${API}/slots/${slot.id}/idle/start`, { appids: selectedGames })
      await onStateChange()
      await onHistoryChange()
    } catch (err) {
      setLocalError(err.response?.data?.error || t(lang, 'unknown_error'))
    } finally {
      setActionBusy(false)
    }
  }

  const handleStopIdle = async () => {
    setActionBusy(true)
    try {
      await axios.post(`${API}/slots/${slot.id}/idle/stop`)
      await onStateChange()
      await onHistoryChange()
    } finally {
      setActionBusy(false)
    }
  }

  const handleRefreshGames = async () => {
    setRefreshingGames(true)
    try {
      await axios.post(`${API}/slots/${slot.id}/games/refresh`)
      setTimeout(() => onStateChange(), 1200)
    } finally {
      setTimeout(() => setRefreshingGames(false), 1200)
    }
  }

  // ─── Auth Interaction Block (shared between Focus Studio & Split Card) ───
  const renderAuthInteraction = () => (
    <div className="auth-panel-inner">
      {activeError && (
        <div className="notice notice--error fade-in">
          <IconAlert size={16} />
          <span style={{ flex: 1 }}>{activeError}</span>
          <button
            type="button"
            className="notice-close"
            onClick={() => {
              setLocalError('')
              if (slot.status === 'error') handleCancelAuth()
            }}
          >
            <IconX size={14} />
          </button>
        </div>
      )}

      {slot.status === 'connecting' && (
        <div className="state-center">
          <div className="spinner spinner-lg" />
          <h3>{t(lang, 'connecting_title')}</h3>
          <p>{slot.username ? `@${slot.username} — ` : ''}{t(lang, 'connecting_desc')}</p>
          <button type="button" className="btn btn-sm" onClick={handleCancelAuth}>
            {t(lang, 'qr_cancel')}
          </button>
        </div>
      )}

      {slot.status === 'steamguard' && (
        <form className="auth-form" onSubmit={handleSubmitGuard}>
          <div className="notice notice--warn">
            <IconKey size={16} />
            <div>
              <strong>{t(lang, 'steamguard_title')}</strong>
              <div className="notice-sub">
                {slot.steamGuardType === 'email'
                  ? t(lang, 'steamguard_email_hint')
                  : t(lang, 'steamguard_mobile_hint')}
              </div>
            </div>
          </div>
          <div className="field">
            <label>{t(lang, 'verification_code')}</label>
            <input
              className="input guard-input"
              type="text"
              maxLength={10}
              placeholder="XXXXX"
              value={guardCode}
              onChange={(e) => setGuardCode(e.target.value.toUpperCase())}
              disabled={guardBusy}
              autoFocus
            />
          </div>
          <div className="btn-row">
            <button type="submit" className="btn btn-primary" style={{ flex: 1 }} disabled={guardBusy}>
              {guardBusy ? <><span className="spinner spinner-dark" /> {t(lang, 'sending')}</> : t(lang, 'verify')}
            </button>
            <button type="button" className="btn" onClick={handleCancelAuth}>
              {t(lang, 'qr_cancel')}
            </button>
          </div>
        </form>
      )}

      {slot.status === 'qr' && (
        <div className="qr-stage fade-in">
          {slot.qrScanned ? (
            <div className="notice notice--accent">
              <IconSparkles size={16} />
              <span>{t(lang, 'qr_scanned_notice')}</span>
            </div>
          ) : (
            <div className="qr-meta-head">
              <strong>{t(lang, 'qr_scan_title')}</strong>
              <span>{t(lang, 'qr_scan_steps')}</span>
            </div>
          )}

          <div className={`qr-card ${slot.qrScanned ? 'qr-card--scanned' : ''}`}>
            <span className="qr-bracket tl" />
            <span className="qr-bracket tr" />
            <span className="qr-bracket bl" />
            <span className="qr-bracket br" />
            {slot.qrCodeImage ? (
              <img src={slot.qrCodeImage} alt={t(lang, 'qr_alt')} className="qr-img" />
            ) : (
              <div className="qr-loading-box">
                <div className="spinner spinner-lg" />
                <span>{t(lang, 'qr_generating')}</span>
              </div>
            )}
          </div>

          <p className="qr-footnote">{t(lang, 'qr_auto_refresh_hint')}</p>

          <div className="btn-row" style={{ width: '100%', maxWidth: 260 }}>
            <button type="button" className="btn btn-sm" style={{ flex: 1 }} onClick={handleStartQR} disabled={qrLoading}>
              <IconRefresh size={14} /> {t(lang, 'qr_refresh')}
            </button>
            <button type="button" className="btn btn-sm" style={{ flex: 1 }} onClick={handleCancelAuth}>
              <IconX size={14} /> {t(lang, 'qr_cancel')}
            </button>
          </div>
        </div>
      )}

      {(slot.status === 'disconnected' || slot.status === 'error') && (
        <>
          <div className="pill-tabs">
            <button
              type="button"
              className={`pill-tab ${authTab === 'qr' ? 'active' : ''}`}
              onClick={() => { setAuthTab('qr'); setLocalError('') }}
            >
              <IconQr size={14} /> {t(lang, 'login_tab_qr')}
            </button>
            <button
              type="button"
              className={`pill-tab ${authTab === 'password' ? 'active' : ''}`}
              onClick={() => { setAuthTab('password'); setLocalError('') }}
            >
              <IconKey size={14} /> {t(lang, 'login_tab_password')}
            </button>
            {availableSavedCount > 0 && (
              <button
                type="button"
                className={`pill-tab ${authTab === 'saved' ? 'active' : ''}`}
                onClick={() => { setAuthTab('saved'); setLocalError('') }}
              >
                <IconBookmark size={14} /> {t(lang, 'login_tab_saved')} ({availableSavedCount})
              </button>
            )}
          </div>

          {authTab === 'qr' && (
            <div className="qr-cta-box fade-in">
              <div className="qr-icon-badge">
                <IconQr size={30} />
              </div>
              <h3>{t(lang, 'qr_headline')}</h3>
              <p>{t(lang, 'qr_desc')}</p>
              <button
                id={`qr-btn-${slot.id}`}
                type="button"
                className="btn btn-primary btn-lg btn-full"
                onClick={handleStartQR}
                disabled={qrLoading}
              >
                {qrLoading
                  ? <><span className="spinner spinner-dark" /> {t(lang, 'qr_generating')}</>
                  : <><IconQr size={17} /> {t(lang, 'qr_show_button')}</>}
              </button>

              {availableSavedCount > 0 && (
                <div className="quick-saved-area">
                  <span className="quick-saved-title">{t(lang, 'saved_accounts')}</span>
                  <div className="quick-saved-chips">
                    {savedAccounts.map((acc) => (
                      <button
                        key={acc.username}
                        type="button"
                        className="saved-pill-btn"
                        disabled={acc.inUse || tokenBusyUser === acc.username}
                        onClick={() => handleTokenLogin(acc.username)}
                        title={acc.inUse ? t(lang, 'saved_account_in_use') : acc.username}
                      >
                        <span className="mini-avatar">
                          {acc.avatarUrl
                            ? <img src={acc.avatarUrl} alt={acc.displayName} />
                            : (acc.displayName || acc.username)[0]?.toUpperCase()}
                        </span>
                        <span>{acc.displayName || acc.username}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {authTab === 'password' && (
            <form className="auth-form fade-in" onSubmit={handlePasswordLogin}>
              <div className="field">
                <label>{t(lang, 'steam_username')}</label>
                <input
                  className="input"
                  type="text"
                  autoComplete="username"
                  placeholder={t(lang, 'steam_username_placeholder')}
                  value={form.username}
                  onChange={(e) => setForm((f) => ({ ...f, username: e.target.value }))}
                  disabled={loginBusy}
                />
              </div>
              <div className="field">
                <label>{t(lang, 'steam_password')}</label>
                <div className="input-wrap">
                  <input
                    className="input"
                    type={showPass ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder="••••••••"
                    value={form.password}
                    onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                    disabled={loginBusy}
                  />
                  <button type="button" className="input-action" onClick={() => setShowPass((p) => !p)} tabIndex={-1}>
                    <IconEye off={showPass} size={15} />
                  </button>
                </div>
              </div>
              <div className="field">
                <label>
                  {t(lang, 'shared_secret')} <span className="opt-pill">{t(lang, 'optional')}</span>
                </label>
                <div className="input-wrap">
                  <input
                    className="input mono"
                    type={showSecret ? 'text' : 'password'}
                    placeholder={t(lang, 'shared_secret_placeholder')}
                    value={form.sharedSecret}
                    onChange={(e) => setForm((f) => ({ ...f, sharedSecret: e.target.value }))}
                    disabled={loginBusy}
                  />
                  <button type="button" className="input-action" onClick={() => setShowSecret((p) => !p)} tabIndex={-1}>
                    <IconEye off={showSecret} size={15} />
                  </button>
                </div>
                <span className="field-hint">{t(lang, 'shared_secret_hint')}</span>
              </div>
              <button type="submit" className="btn btn-primary btn-lg btn-full" disabled={loginBusy}>
                {loginBusy ? <><span className="spinner spinner-dark" /> {t(lang, 'connecting')}</> : t(lang, 'login')}
              </button>
              <p className="field-hint center">{t(lang, 'pw_not_saved_short')}</p>
            </form>
          )}

          {authTab === 'saved' && (
            <div className="saved-rows fade-in">
              {savedAccounts.length === 0 ? (
                <div className="muted-empty">{t(lang, 'saved_accounts_empty')}</div>
              ) : (
                savedAccounts.map((acc) => (
                  <div key={acc.username} className="saved-item">
                    <div className="saved-avatar">
                      {acc.avatarUrl
                        ? <img src={acc.avatarUrl} alt={acc.displayName} />
                        : (acc.displayName || acc.username)[0]?.toUpperCase()}
                    </div>
                    <div className="saved-info">
                      <div className="saved-name">{acc.displayName || acc.username}</div>
                      <div className="saved-sub">@{acc.username} · {timeAgo(lang, acc.savedAt)}</div>
                    </div>
                    {acc.inUse ? (
                      <span className="chip">{t(lang, 'saved_account_in_use')}</span>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-primary btn-xs"
                        disabled={tokenBusyUser === acc.username}
                        onClick={() => handleTokenLogin(acc.username)}
                      >
                        {tokenBusyUser === acc.username ? <span className="spinner spinner-dark" /> : t(lang, 'login')}
                      </button>
                    )}
                    <button
                      type="button"
                      className="icon-btn icon-btn--danger"
                      onClick={() => handleDeleteSaved(acc.username)}
                      title={t(lang, 'delete_saved_account_title')}
                    >
                      <IconTrash size={14} />
                    </button>
                  </div>
                ))
              )}
            </div>
          )}

          {!isSplit && (
            <label className="remember-strip">
              <span>{t(lang, 'remember_me')}</span>
              <span className="switch">
                <input
                  type="checkbox"
                  checked={Boolean(rememberMe)}
                  onChange={(e) => onSettingsChange?.({ rememberMe: e.target.checked })}
                />
                <span className="switch-slider" />
              </span>
            </label>
          )}
        </>
      )}
    </div>
  )

  // ─── DISCONNECTED STATE ────────────────────────────────────────────────────
  if (!slot.loggedIn) {
    if (isSplit) {
      return (
        <section className="panel split-slot-card fade-in" data-slot-id={slot.id}>
          <div className="split-slot-head">
            <div className="split-slot-badges">
              <span className="slot-tag">{t(lang, 'slot_label', { n: slot.index })}</span>
              <span className={`status-chip status-chip--${statusInfo.cls}`}>
                <span className={`dot dot--${statusInfo.cls}`} />
                {statusInfo.label}
              </span>
            </div>
            {totalSlots > 1 && (
              <button
                type="button"
                className="icon-btn icon-btn--danger"
                onClick={() => onRemoveSlot(slot.id)}
                title={t(lang, 'remove_slot')}
              >
                <IconTrash size={14} />
              </button>
            )}
          </div>
          {renderAuthInteraction()}
        </section>
      )
    }

    // Spacious Single / Focus Sign-In Studio
    return (
      <div className="auth-studio fade-in" data-slot-id={slot.id}>
        <div className="auth-studio-grid">
          <div className="auth-studio-brand">
            <div className="studio-logo-wrap">
              <img src={appLogo} alt="Steam Idler" className="studio-logo-img" />
            </div>
            <h1 className="studio-heading">
              {slot.index > 1
                ? t(lang, 'login_studio_title_extra', { n: slot.index })
                : t(lang, 'login_studio_title')}
            </h1>
            <p className="studio-desc">{t(lang, 'login_studio_desc')}</p>

            <div className="studio-features">
              <div className="studio-feat">
                <div className="studio-feat-icon"><IconQr size={17} /></div>
                <div>
                  <div className="studio-feat-title">{t(lang, 'feature_qr_title')}</div>
                  <div className="studio-feat-sub">{t(lang, 'feature_qr_desc')}</div>
                </div>
              </div>
              <div className="studio-feat">
                <div className="studio-feat-icon"><IconGamepad size={17} /></div>
                <div>
                  <div className="studio-feat-title">{t(lang, 'feature_games_title')}</div>
                  <div className="studio-feat-sub">{t(lang, 'feature_games_desc')}</div>
                </div>
              </div>
              <div className="studio-feat">
                <div className="studio-feat-icon"><IconUsers size={17} /></div>
                <div>
                  <div className="studio-feat-title">{t(lang, 'feature_multi_title')}</div>
                  <div className="studio-feat-sub">{t(lang, 'feature_multi_desc')}</div>
                </div>
              </div>
            </div>
          </div>

          <div className="auth-studio-card panel">
            {renderAuthInteraction()}
          </div>
        </div>
      </div>
    )
  }

  // ─── CONNECTED STATE ───────────────────────────────────────────────────────
  const primaryHeroGame = idlingGameObjs[0]
  const effectiveView = isSplit ? 'list' : libraryView

  return (
    <div className={`connected-workspace ${isSplit ? 'connected-workspace--split panel' : ''} fade-in`} data-slot-id={slot.id}>
      {isSplit && (
        <div className="split-slot-head">
          <div className="split-slot-badges">
            <span className="slot-tag">{t(lang, 'slot_label', { n: slot.index })}</span>
            <span className={`status-chip status-chip--${statusInfo.cls}`}>
              <span className={`dot dot--${statusInfo.cls}`} />
              {statusInfo.label}
            </span>
          </div>
          {totalSlots > 1 && (
            <button
              type="button"
              className="icon-btn icon-btn--danger"
              onClick={() => onRemoveSlot(slot.id)}
              title={t(lang, 'remove_slot')}
            >
              <IconTrash size={14} />
            </button>
          )}
        </div>
      )}

      {activeError && (
        <div className="notice notice--error fade-in">
          <IconAlert size={16} />
          <span style={{ flex: 1 }}>{activeError}</span>
          <button type="button" className="notice-close" onClick={() => setLocalError('')}>
            <IconX size={14} />
          </button>
        </div>
      )}

      {/* Account & Now Playing Hero */}
      <div className={`hero-stage ${isIdling ? 'hero-stage--playing' : ''}`}>
        {isIdling && primaryHeroGame && (
          <div
            className="hero-backdrop"
            style={{ backgroundImage: `url(${getSteamHeaderUrl(primaryHeroGame.appid)})` }}
            aria-hidden="true"
          />
        )}
        <div className="hero-stage-content">
          <div className="hero-top-row">
            <div className="hero-account">
              <div className={`hero-avatar ${isIdling ? 'hero-avatar--playing' : ''}`}>
                {slot.avatarUrl
                  ? <img src={slot.avatarUrl} alt={slot.displayName} />
                  : (slot.displayName || slot.username || '?')[0]?.toUpperCase()}
              </div>
              <div className="hero-identity">
                <div className="hero-name-row">
                  <span className="hero-name">{slot.displayName || slot.username}</span>
                  {isIdling && (
                    <span className="status-chip status-chip--playing">
                      <span className="dot dot--playing" />
                      {t(lang, 'status_idling')}
                    </span>
                  )}
                </div>
                <div className="hero-sub-row">
                  <span>@{slot.username}</span>
                  <span className="sep">·</span>
                  <select
                    className={`persona-picker persona-picker--${slot.personaState || 'online'}`}
                    value={slot.personaState || 'online'}
                    onChange={(e) => handlePersonaChange(e.target.value)}
                    title={t(lang, 'persona_hint')}
                  >
                    <option value="online">● {t(lang, 'persona_online')}</option>
                    <option value="away">● {t(lang, 'persona_away')}</option>
                    <option value="invisible">● {t(lang, 'persona_invisible')}</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="hero-account-actions">
              <button
                type="button"
                className="icon-btn"
                onClick={handleRefreshGames}
                disabled={refreshingGames}
                title={t(lang, 'refresh_games')}
              >
                <span className={refreshingGames ? 'spin-icon' : ''}><IconRefresh size={15} /></span>
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={handleLogout}
                disabled={actionBusy}
              >
                <IconLogOut size={14} /> {t(lang, 'logout')}
              </button>
            </div>
          </div>

          <div className="hero-control-bar">
            <div className="hero-play-state">
              {isIdling ? (
                <>
                  <div className="timer-block">
                    <span className="kicker kicker--live">{t(lang, 'playing_now')}</span>
                    <div className="timer-readout">
                      <span className="timer-digits">{formatTime(slot.totalIdleTime)}</span>
                      <span className="timer-hours">
                        {(slot.totalIdleTime / 3600).toFixed(2)} {t(lang, 'total_hours')}
                      </span>
                    </div>
                  </div>
                  <div className="active-game-pills">
                    {idlingGameObjs.map((g) => (
                      <div key={g.appid} className="active-game-pill">
                        <SteamCover appid={g.appid} name={g.name} variant="capsule" className="pill-thumb" />
                        <span>{g.name}</span>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <div className="ready-block">
                  <span className="kicker">{t(lang, 'ready_to_play')}</span>
                  <p className="ready-copy">
                    {selectedGames.length > 0
                      ? t(lang, 'selected_count', { n: selectedGames.length })
                      : t(lang, 'pick_games_hint')}
                  </p>
                </div>
              )}
            </div>

            <div className="hero-cta-group">
              {!isIdling ? (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleStartIdle}
                  disabled={selectedGames.length === 0 || actionBusy}
                >
                  <IconPlay size={14} /> {t(lang, 'start_playing')}
                </button>
              ) : (
                <>
                  {selectionDiffers && (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={handleStartIdle}
                      disabled={actionBusy}
                    >
                      <IconRefresh size={14} /> {t(lang, 'update_games')}
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-danger-soft"
                    onClick={handleStopIdle}
                    disabled={actionBusy}
                  >
                    <IconStop size={13} /> {t(lang, 'stop_playing')}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Game Library Header & Controls */}
      <div className={`library-toolbar ${isSplit ? 'library-toolbar--split' : ''}`}>
        <div className="library-toolbar-left">
          <h2 className="section-heading">{t(lang, 'game_library')}</h2>
          <span className="chip">
            {localSearch.trim()
              ? `${filteredGames.length} / ${slot.games?.length || 0}`
              : (slot.games?.length || 0)}
          </span>
          {selectedGames.length > 0 && (
            <>
              <span className="chip chip--accent">{t(lang, 'selected_count', { n: selectedGames.length })}</span>
              <button type="button" className="link-btn" onClick={() => setSelectedGames([])}>
                {t(lang, 'clear_selection')}
              </button>
            </>
          )}
        </div>

        <div className={`library-search ${isSplit ? 'library-search--compact' : ''}`}>
          <IconSearch size={isSplit ? 15 : 18} />
          <input
            id={`library-search-${slot.id}`}
            type="text"
            placeholder={t(lang, 'search_games_placeholder')}
            value={localSearch}
            onChange={(e) => setLocalSearch(e.target.value)}
          />
          {localSearch && (
            <button
              type="button"
              className="library-search-clear"
              onClick={() => setLocalSearch('')}
              aria-label="Clear search"
            >
              <IconX size={15} />
            </button>
          )}
        </div>

        <div className="library-toolbar-right">
          <select className="select-compact" value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
            <option value="playtime">{t(lang, 'sort_playtime')}</option>
            <option value="name">{t(lang, 'sort_name')}</option>
            <option value="selected">{t(lang, 'sort_selected')}</option>
          </select>

          {!isSplit && (
            <div className="view-switch">
              <button
                type="button"
                className={libraryView === 'grid' ? 'active' : ''}
                onClick={() => setLibraryView('grid')}
                title={t(lang, 'view_grid')}
              >
                <IconGrid size={15} />
              </button>
              <button
                type="button"
                className={libraryView === 'list' ? 'active' : ''}
                onClick={() => setLibraryView('list')}
                title={t(lang, 'view_list')}
              >
                <IconList size={15} />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Library Content */}
      {slot.gamesLoading && (!slot.games || slot.games.length === 0) ? (
        <div className="panel empty-box">
          <div className="spinner spinner-lg" />
          <h3>{t(lang, 'games_loading')}</h3>
          <p>{t(lang, 'games_loading_desc')}</p>
        </div>
      ) : (!slot.games || slot.games.length === 0) ? (
        <div className="panel empty-box">
          <IconGamepad size={32} />
          <h3>{t(lang, 'games_empty_title')}</h3>
          <p>{t(lang, 'games_empty_desc')}</p>
        </div>
      ) : filteredGames.length === 0 ? (
        <div className="panel empty-box">
          <IconSearch size={28} />
          <h3>{t(lang, 'no_games_found')}</h3>
          <p>{t(lang, 'try_another_term')}</p>
        </div>
      ) : effectiveView === 'grid' ? (
        <div className="games-card-grid">
          {filteredGames.map((game) => {
            const isSelected = selectedGames.includes(game.appid)
            const isPlaying = slot.idlingGames?.includes(game.appid)
            return (
              <div
                key={game.appid}
                className={`game-card ${isSelected ? 'selected' : ''} ${isPlaying ? 'playing' : ''}`}
                onClick={() => handleToggleGame(game.appid)}
              >
                <div className="game-card-media">
                  <SteamCover appid={game.appid} name={game.name} variant="header" className="game-card-img" />
                  <div className={`card-check ${isSelected ? 'checked' : ''}`}>
                    {isSelected && <IconCheck size={13} />}
                  </div>
                  {isPlaying ? (
                    <span className="card-playing-tag">
                      <span className="dot dot--playing" /> {t(lang, 'status_idling')}
                    </span>
                  ) : (
                    <span className="card-time-tag">{formatPlaytime(lang, game.playtime)}</span>
                  )}
                </div>
                <div className="game-card-body">
                  <div className="game-card-title">{game.name}</div>
                  <div className="game-card-id">#{game.appid}</div>
                </div>
              </div>
            )
          })}
        </div>
      ) : (
        <div className={`games-list-stack ${isSplit ? 'games-list-stack--scroll' : ''}`}>
          {filteredGames.map((game) => {
            const isSelected = selectedGames.includes(game.appid)
            const isPlaying = slot.idlingGames?.includes(game.appid)
            return (
              <div
                key={game.appid}
                className={`game-list-row ${isSelected ? 'selected' : ''} ${isPlaying ? 'playing' : ''}`}
                onClick={() => handleToggleGame(game.appid)}
              >
                <div className={`row-check ${isSelected ? 'checked' : ''}`}>
                  {isSelected && <IconCheck size={12} />}
                </div>
                <SteamCover appid={game.appid} name={game.name} variant="capsule" className="row-thumb" />
                <div className="row-info">
                  <div className="row-title">{game.name}</div>
                  <div className="row-meta">
                    <span className="mono">#{game.appid}</span>
                    <span className="sep">·</span>
                    <span>{formatPlaytime(lang, game.playtime)}</span>
                  </div>
                </div>
                {isPlaying && (
                  <span className="status-chip status-chip--playing">
                    <span className="dot dot--playing" /> {t(lang, 'status_idling')}
                  </span>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
