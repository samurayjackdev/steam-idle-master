import axios from 'axios'
import { t } from '../i18n.js'
import { timeAgo } from '../utils.js'
import appLogo from '../assets/app-logo.png'
import { IconShield, IconBookmark, IconTrash } from './Icons.jsx'

const API = '/api'

export default function SettingsView({
  lang,
  onLangChange,
  settings,
  onSettingsChange,
  savedAccounts,
  onSavedAccountsChange,
}) {
  const handleDeleteSaved = async (username) => {
    try {
      await axios.delete(`${API}/saved-accounts/${encodeURIComponent(username)}`)
      await onSavedAccountsChange()
    } catch { /* ignore */ }
  }

  return (
    <div className="subpage fade-in">
      <div className="subpage-head">
        <div>
          <h1>{t(lang, 'settings_title')}</h1>
          <p>{t(lang, 'settings_subtitle')}</p>
        </div>
      </div>

      <div className="settings-layout">
        <div className="panel settings-card">
          <div className="settings-row">
            <div className="settings-row-left">
              <div className="stat-icon"><IconBookmark size={18} /></div>
              <div>
                <h2 className="card-heading">{t(lang, 'remember_me')}</h2>
                <p className="card-desc">{t(lang, 'remember_me_desc')}</p>
              </div>
            </div>
            <label className="switch" aria-label={t(lang, 'remember_me')}>
              <input
                type="checkbox"
                checked={Boolean(settings.rememberMe)}
                onChange={(e) => onSettingsChange({ rememberMe: e.target.checked })}
              />
              <span className="switch-slider" />
            </label>
          </div>
          <p className="settings-note">{t(lang, 'remember_me_off_note')}</p>

          {settings.rememberMe && (
            <div className="settings-saved">
              <div className="settings-subhead">{t(lang, 'saved_accounts_manage')}</div>
              {savedAccounts.length === 0 ? (
                <div className="muted-empty">{t(lang, 'saved_accounts_empty')}</div>
              ) : (
                <div className="saved-rows">
                  {savedAccounts.map((acc) => (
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
                      <button
                        type="button"
                        className="icon-btn icon-btn--danger"
                        onClick={() => handleDeleteSaved(acc.username)}
                        title={t(lang, 'delete_saved_account_title')}
                      >
                        <IconTrash size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="settings-side">
          <div className="panel settings-card">
            <h2 className="card-heading">{t(lang, 'language')}</h2>
            <p className="card-desc" style={{ marginBottom: 14 }}>{t(lang, 'language_desc')}</p>
            <div className="lang-grid">
              <button
                type="button"
                className={`lang-card ${lang === 'tr' ? 'active' : ''}`}
                onClick={() => onLangChange('tr')}
              >
                <span className="lang-code">TR</span>
                <span>{t(lang, 'turkish')}</span>
              </button>
              <button
                type="button"
                className={`lang-card ${lang === 'en' ? 'active' : ''}`}
                onClick={() => onLangChange('en')}
              >
                <span className="lang-code">EN</span>
                <span>{t(lang, 'english')}</span>
              </button>
            </div>
          </div>

          <div className="panel settings-card">
            <div className="settings-brand-row">
              <img src={appLogo} alt="Steam Idler" className="settings-logo" />
              <div>
                <h2 className="card-heading" style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                  <IconShield size={16} /> {t(lang, 'security_notice')}
                </h2>
                <p className="card-desc">Steam Idler v1.0.0</p>
              </div>
            </div>
            <ul className="security-bullets">
              <li>{t(lang, 'security_line1')}</li>
              <li>{t(lang, 'security_line2')}</li>
              <li>{t(lang, 'security_line3')}</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  )
}
