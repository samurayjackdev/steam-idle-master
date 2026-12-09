const express = require('express');
const cors = require('cors');
const axios = require('axios');
const SteamUser = require('steam-user');
const SteamTotp = require('steam-totp');
const { LoginSession, EAuthTokenPlatformType } = require('steam-session');
const QRCode = require('qrcode');
const fs = require('fs');
const path = require('path');

const app = express();
app.use(cors());
app.use(express.json());

// ─── Dosya yolları ───────────────────────────────────────────────────────────
const DATA_DIR = process.env.STEAM_IDLER_DATA_DIR || __dirname;
try { fs.mkdirSync(DATA_DIR, { recursive: true }); } catch { /* ignore */ }

const TOKENS_FILE = path.join(DATA_DIR, '.steam_tokens.json');
const HISTORY_FILE = path.join(DATA_DIR, '.idle_history.json');
const SETTINGS_FILE = path.join(DATA_DIR, '.settings.json');
const CUSTOM_GAMES_FILE = path.join(DATA_DIR, '.custom_games.json');

const MAX_SLOTS = 6;
const MIN_SLOTS = 1;
const MAX_SIMULTANEOUS_GAMES = 32;

// ─── Kalıcı depolama yardımcıları ────────────────────────────────────────────
function readJsonSafe(filePath, fallback) {
  try {
    if (fs.existsSync(filePath)) {
      return JSON.parse(fs.readFileSync(filePath, 'utf8'));
    }
  } catch (e) {
    console.error(`JSON okuma hatası (${path.basename(filePath)}):`, e.message);
  }
  return fallback;
}

function writeJsonSafe(filePath, data) {
  try {
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
  } catch (e) {
    console.error(`JSON yazma hatası (${path.basename(filePath)}):`, e.message);
  }
}

function loadSettings() {
  const parsed = readJsonSafe(SETTINGS_FILE, null);
  return {
    rememberMe: Boolean(parsed?.rememberMe),
  };
}

function saveSettings(next) {
  const safe = {
    rememberMe: Boolean(next?.rememberMe),
  };
  writeJsonSafe(SETTINGS_FILE, safe);
  return safe;
}

function loadHistory() {
  const parsed = readJsonSafe(HISTORY_FILE, []);
  return Array.isArray(parsed) ? parsed : [];
}

function saveHistory(entry) {
  const history = loadHistory();
  history.unshift(entry);
  if (history.length > 300) history.length = 300;
  writeJsonSafe(HISTORY_FILE, history);
}

function loadAllTokensRaw() {
  const parsed = readJsonSafe(TOKENS_FILE, {});
  return parsed && typeof parsed === 'object' ? parsed : {};
}

function loadTokens() {
  if (!loadSettings().rememberMe) return {};
  return loadAllTokensRaw();
}

function saveToken(username, refreshToken, displayName, avatarUrl) {
  if (!username || !refreshToken) return;
  if (!loadSettings().rememberMe) return;
  const key = username.toLowerCase();
  const tokens = loadAllTokensRaw();
  const prev = tokens[key] || {};
  tokens[key] = {
    username,
    refreshToken,
    displayName: displayName || prev.displayName || username,
    avatarUrl: avatarUrl || prev.avatarUrl || '',
    savedAt: Date.now(),
  };
  writeJsonSafe(TOKENS_FILE, tokens);
}

function updateTokenProfile(username, { displayName, avatarUrl }) {
  if (!username || !loadSettings().rememberMe) return;
  const key = username.toLowerCase();
  const tokens = loadAllTokensRaw();
  if (!tokens[key]) return;
  if (displayName) tokens[key].displayName = displayName;
  if (avatarUrl) tokens[key].avatarUrl = avatarUrl;
  writeJsonSafe(TOKENS_FILE, tokens);
}

function deleteToken(username) {
  if (!username) return;
  const key = username.toLowerCase();
  const tokens = loadAllTokensRaw();
  delete tokens[key];
  delete tokens[username];
  writeJsonSafe(TOKENS_FILE, tokens);
}

function loadCustomGamesMap() {
  const parsed = readJsonSafe(CUSTOM_GAMES_FILE, {});
  return parsed && typeof parsed === 'object' ? parsed : {};
}

function getCustomGamesForAccount(accountKey) {
  if (!accountKey) return [];
  const map = loadCustomGamesMap();
  const list = map[accountKey.toLowerCase()];
  return Array.isArray(list) ? list : [];
}

function saveCustomGameForAccount(accountKey, game) {
  if (!accountKey || !game?.appid) return;
  const map = loadCustomGamesMap();
  const k = accountKey.toLowerCase();
  const list = Array.isArray(map[k]) ? map[k] : [];
  if (!list.some((g) => g.appid === game.appid)) {
    list.push({ appid: game.appid, name: game.name || `App ${game.appid}`, playtime: 0, custom: true });
    map[k] = list;
    writeJsonSafe(CUSTOM_GAMES_FILE, map);
  }
}

// ─── Steam Persona mapping ───────────────────────────────────────────────────
const PERSONA_MAP = {
  online: SteamUser.EPersonaState.Online,
  away: SteamUser.EPersonaState.Away,
  invisible: SteamUser.EPersonaState.Invisible,
};

function mapSteamError(err) {
  const msg = err?.message || 'Bilinmeyen hata';
  if (err?.eresult === 5) return 'Kullanıcı adı veya şifre hatalı.';
  if (err?.eresult === 84) return 'Çok fazla giriş denemesi yapıldı. Lütfen bir süre bekleyin.';
  if (err?.eresult === 65) return 'E-posta Steam Guard doğrulama kodu geçersiz.';
  if (err?.eresult === 88) return 'Mobil Steam Guard doğrulama kodu geçersiz.';
  if (err?.eresult === 34) return 'Bu Steam hesabı başka bir yerden giriş yaptığı için oturum sonlandı.';
  if (err?.eresult === 11 || err?.eresult === 27 || msg.toLowerCase().includes('refreshtoken')) {
    return 'Kayıtlı oturumun süresi dolmuş. Lütfen tekrar giriş yapın.';
  }
  return msg;
}

// ─── Multi-Account Slot Yönetimi ─────────────────────────────────────────────
const slots = new Map();
let slotCounter = 0;

function createEmptySlotState(id, index) {
  return {
    id,
    index,
    loggedIn: false,
    username: '',
    steamId: '',
    displayName: '',
    avatarUrl: '',
    personaState: 'online',
    idlingGames: [],
    totalIdleTime: 0,
    startTime: null,
    status: 'disconnected', // disconnected | qr | connecting | steamguard | connected | error
    errorMessage: '',
    errorCode: '',
    games: [],
    gamesLoading: false,
    steamGuardRequired: false,
    steamGuardType: null,
    qrCodeImage: null,
    qrScanned: false,
    qrCreatedAt: null,
    playingBlocked: false,
  };
}

function reindexSlots() {
  let i = 1;
  for (const s of slots.values()) {
    s.index = i;
    s.state.index = i;
    i += 1;
  }
}

function createSlot(customId = null) {
  slotCounter += 1;
  const id = customId || `slot-${slotCounter}`;
  const nextIndex = slots.size + 1;
  const slot = {
    id,
    index: nextIndex,
    client: null,
    qrSession: null,
    steamGuardCallback: null,
    idleTimer: null,
    lastRefreshToken: null,
    state: createEmptySlotState(id, nextIndex),
  };
  slots.set(id, slot);
  reindexSlots();
  return slot;
}

// Varsayılan tek hesap slotu ile başla; kullanıcı istediği zaman + Hesap Ekle ile 2+ hesap açabilir
createSlot('slot-1');

function findOtherSlotUsingAccount(currentSlotId, username, steamId) {
  const normUser = username ? String(username).toLowerCase() : '';
  const normSid = steamId ? String(steamId) : '';
  for (const [id, other] of slots.entries()) {
    if (id === currentSlotId) continue;
    if (!other.state.loggedIn && other.state.status !== 'connecting') continue;
    if (normSid && other.state.steamId && other.state.steamId === normSid) return other;
    if (normUser && other.state.username && other.state.username.toLowerCase() === normUser) return other;
  }
  return null;
}

function recordIdleHistoryIfEligible(slot) {
  const st = slot.state;
  if (st.idlingGames.length > 0 && st.totalIdleTime >= 10) {
    const gameDetails = st.idlingGames.map((appid) => {
      const g = st.games.find((item) => item.appid === appid);
      return { appid, name: g ? g.name : `App ${appid}` };
    });
    saveHistory({
      id: Date.now() + Math.floor(Math.random() * 1000),
      date: new Date().toISOString(),
      slotId: slot.id,
      username: st.username,
      displayName: st.displayName || st.username,
      avatarUrl: st.avatarUrl || '',
      games: gameDetails,
      durationSeconds: st.totalIdleTime,
      startTime: st.startTime,
    });
    console.log(`📋 [${slot.id}] Geçmiş kaydedildi: ${gameDetails.map((g) => g.name).join(', ')} — ${st.totalIdleTime}s`);
  }
}

function clearSlotTimersAndQR(slot) {
  if (slot.idleTimer) {
    clearInterval(slot.idleTimer);
    slot.idleTimer = null;
  }
  if (slot.qrSession) {
    try { slot.qrSession.removeAllListeners(); } catch { /* ignore */ }
    try { slot.qrSession.cancelLoginAttempt(); } catch { /* ignore */ }
    slot.qrSession = null;
  }
  slot.steamGuardCallback = null;
}

function resetSlot(slot, { preserveError = false, recordHistory = true } = {}) {
  if (recordHistory) {
    recordIdleHistoryIfEligible(slot);
  }
  clearSlotTimersAndQR(slot);

  if (slot.client) {
    try {
      if (slot.state.loggedIn) slot.client.gamesPlayed([]);
    } catch { /* ignore */ }
    try { slot.client.removeAllListeners(); } catch { /* ignore */ }
    try { slot.client.logOff(); } catch { /* ignore */ }
    slot.client = null;
  }

  const prevErrorMsg = preserveError ? slot.state.errorMessage : '';
  const prevErrorCode = preserveError ? slot.state.errorCode : '';
  const prevStatus = preserveError ? 'error' : 'disconnected';
  const prevPersona = slot.state.personaState || 'online';

  slot.lastRefreshToken = null;
  slot.state = {
    ...createEmptySlotState(slot.id, slot.index),
    personaState: prevPersona,
    status: prevStatus,
    errorMessage: prevErrorMsg,
    errorCode: prevErrorCode,
  };
}

function createSteamClientForSlot(slot) {
  const slotDataDir = path.join(DATA_DIR, 'steam-data', slot.id);
  try { fs.mkdirSync(slotDataDir, { recursive: true }); } catch { /* ignore */ }

  const client = new SteamUser({
    enablePicsCache: false,
    dataDirectory: slotDataDir,
    autoRelogin: true,
    renewRefreshTokens: true,
  });

  setupClientEvents(slot, client);
  slot.client = client;
  return client;
}

function mergeOwnedAndCustomGames(ownedApps, accountKey, existingGames = []) {
  const byId = new Map();

  for (const a of ownedApps || []) {
    byId.set(a.appid, {
      appid: a.appid,
      name: a.name || `App ${a.appid}`,
      playtime: a.playtime_forever || 0,
      custom: false,
    });
  }

  const persistedCustom = getCustomGamesForAccount(accountKey);
  for (const cg of persistedCustom) {
    if (!byId.has(cg.appid)) {
      byId.set(cg.appid, {
        appid: cg.appid,
        name: cg.name || `App ${cg.appid}`,
        playtime: cg.playtime || 0,
        custom: true,
      });
    }
  }

  for (const eg of existingGames) {
    if (!byId.has(eg.appid)) {
      byId.set(eg.appid, eg);
    }
  }

  return Array.from(byId.values()).sort((a, b) => (b.playtime || 0) - (a.playtime || 0));
}

function fetchSlotGames(slot, client) {
  if (!client || !client.steamID) return;
  slot.state.gamesLoading = true;
  try {
    client.getUserOwnedApps(client.steamID, { includePlayedFreeGames: true }, (err, res) => {
      if (slot.client !== client) return;
      slot.state.gamesLoading = false;
      const accountKey = slot.state.username || slot.state.steamId;
      if (!err && res && Array.isArray(res.apps)) {
        slot.state.games = mergeOwnedAndCustomGames(res.apps, accountKey, slot.state.games);
        console.log(`✅ [${slot.id}] ${slot.state.games.length} oyun yüklendi (${slot.state.username}).`);
      } else {
        slot.state.games = mergeOwnedAndCustomGames([], accountKey, slot.state.games);
        console.log(`⚠️ [${slot.id}] Oyun listesi alınamadı:`, err?.message || 'boş yanıt');
      }
    });
  } catch (e) {
    slot.state.gamesLoading = false;
    console.error(`[${slot.id}] getUserOwnedApps hatası:`, e.message);
  }
}

function setupClientEvents(slot, client) {
  client.on('loggedOn', () => {
    if (slot.client !== client) return;

    const sidStr = client.steamID ? client.steamID.toString() : '';
    const sid64 = client.steamID ? client.steamID.getSteamID64() : sidStr;

    const duplicate = findOtherSlotUsingAccount(slot.id, slot.state.username, sid64);
    if (duplicate) {
      slot.state.errorCode = 'duplicate_account';
      slot.state.errorMessage = `Bu Steam hesabı zaten Hesap ${duplicate.index} slotunda açık.`;
      resetSlot(slot, { preserveError: true, recordHistory: false });
      return;
    }

    slot.state.status = 'connected';
    slot.state.loggedIn = true;
    slot.state.steamGuardRequired = false;
    slot.state.qrCodeImage = null;
    slot.state.qrScanned = false;
    slot.state.errorMessage = '';
    slot.state.errorCode = '';
    slot.state.steamId = sid64 || sidStr;

    const desiredPersona = PERSONA_MAP[slot.state.personaState] || SteamUser.EPersonaState.Online;
    client.setPersona(desiredPersona);

    // Eğer yeniden bağlanma olduysa ve aktif idle oyunları varsa tekrar bildir
    if (slot.state.idlingGames.length > 0) {
      try {
        client.gamesPlayed(slot.state.idlingGames);
      } catch { /* ignore */ }
    }

    // Avatar ve görünen adı çek
    try {
      client.getPersonas([client.steamID], (err, personas) => {
        if (slot.client !== client) return;
        if (!err && personas) {
          const persona = personas[sid64];
          if (persona) {
            if (persona.player_name) slot.state.displayName = persona.player_name;
            if (persona.avatar_hash) {
              const hash = Buffer.isBuffer(persona.avatar_hash)
                ? persona.avatar_hash.toString('hex')
                : String(persona.avatar_hash);
              if (hash && !/^0+$/.test(hash)) {
                slot.state.avatarUrl = `https://avatars.steamstatic.com/${hash}_full.jpg`;
              }
            }
            updateTokenProfile(slot.state.username, {
              displayName: slot.state.displayName,
              avatarUrl: slot.state.avatarUrl,
            });
          }
        }
      });
    } catch (e) {
      console.error(`[${slot.id}] getPersonas hatası:`, e.message);
    }

    fetchSlotGames(slot, client);
  });

  client.on('refreshToken', (token) => {
    if (slot.client !== client) return;
    slot.lastRefreshToken = token;
    if (slot.state.username) {
      saveToken(slot.state.username, token, slot.state.displayName, slot.state.avatarUrl);
      console.log(`💾 [${slot.id}] Refresh token güncellendi: ${slot.state.username}`);
    }
  });

  client.on('accountInfo', (name) => {
    if (slot.client !== client) return;
    if (name) {
      slot.state.displayName = name;
      updateTokenProfile(slot.state.username, { displayName: name });
    }
  });

  client.on('playingState', (blocked) => {
    if (slot.client !== client) return;
    slot.state.playingBlocked = Boolean(blocked);
  });

  client.on('error', (err) => {
    if (slot.client !== client) return;
    console.error(`❌ [${slot.id}] Steam error:`, err.eresult, err.message);

    recordIdleHistoryIfEligible(slot);
    if (slot.idleTimer) {
      clearInterval(slot.idleTimer);
      slot.idleTimer = null;
    }

    const msg = mapSteamError(err);
    if (err.eresult === 11 || err.eresult === 27 || (err.message || '').toLowerCase().includes('refreshtoken')) {
      if (slot.state.username) deleteToken(slot.state.username);
    }

    slot.state.status = 'error';
    slot.state.errorMessage = msg;
    slot.state.loggedIn = false;
    slot.state.idlingGames = [];
    slot.state.startTime = null;
    slot.state.totalIdleTime = 0;
  });

  client.on('disconnected', (eresult, msg) => {
    if (slot.client !== client) return;
    console.log(`🔌 [${slot.id}] Disconnected:`, eresult, msg);
    if (slot.state.status === 'connected') {
      recordIdleHistoryIfEligible(slot);
      if (slot.idleTimer) {
        clearInterval(slot.idleTimer);
        slot.idleTimer = null;
      }
      slot.state.status = 'disconnected';
      slot.state.loggedIn = false;
      slot.state.idlingGames = [];
      slot.state.startTime = null;
      slot.state.totalIdleTime = 0;
    }
  });

  client.on('steamGuard', (domain, callback) => {
    if (slot.client !== client) return;
    console.log(`🔒 [${slot.id}] Steam Guard istendi, domain:`, domain);
    slot.state.steamGuardRequired = true;
    slot.state.steamGuardType = domain ? 'email' : 'mobile';
    slot.state.status = 'steamguard';
    slot.steamGuardCallback = callback;
  });
}

function getSlotOr404(req, res) {
  const slot = slots.get(req.params.slotId);
  if (!slot) {
    res.status(404).json({ error: 'Hesap slotu bulunamadı.' });
    return null;
  }
  return slot;
}

function buildPublicState() {
  const slotStates = Array.from(slots.values()).map((s) => s.state);
  const connectedCount = slotStates.filter((s) => s.loggedIn).length;
  const idlingSlots = slotStates.filter((s) => s.idlingGames.length > 0);
  const totalIdlingGames = idlingSlots.reduce((sum, s) => sum + s.idlingGames.length, 0);

  return {
    slots: slotStates,
    summary: {
      totalSlots: slotStates.length,
      connectedCount,
      idlingCount: idlingSlots.length,
      totalIdlingGames,
    },
    settings: loadSettings(),
  };
}

// ─── API Routes ───────────────────────────────────────────────────────────────

// Genel çoklu hesap durumu
app.get('/api/state', (_req, res) => {
  res.json(buildPublicState());
});

// Ayarlar
app.get('/api/settings', (_req, res) => {
  res.json(loadSettings());
});

app.put('/api/settings', (req, res) => {
  const { rememberMe } = req.body || {};
  const saved = saveSettings({ rememberMe });
  // Eğer "Beni Hatırla" yeni açıldıysa, şu an açık olan oturumların tokenlarını hemen kaydet
  if (saved.rememberMe) {
    for (const slot of slots.values()) {
      if (slot.state.loggedIn && slot.state.username && slot.lastRefreshToken) {
        saveToken(slot.state.username, slot.lastRefreshToken, slot.state.displayName, slot.state.avatarUrl);
      }
    }
  }
  res.json(saved);
});

// Slot ekleme / silme
app.post('/api/slots', (_req, res) => {
  if (slots.size >= MAX_SLOTS) {
    return res.status(400).json({ error: `En fazla ${MAX_SLOTS} hesap slotu açabilirsiniz.` });
  }
  const created = createSlot();
  res.json({ success: true, slot: created.state });
});

app.delete('/api/slots/:slotId', (req, res) => {
  if (slots.size <= MIN_SLOTS) {
    return res.status(400).json({ error: `En az ${MIN_SLOTS} hesap slotu kalmalıdır.` });
  }
  const slot = getSlotOr404(req, res);
  if (!slot) return;
  resetSlot(slot);
  slots.delete(slot.id);
  reindexSlots();
  res.json({ success: true });
});

// Kayıtlı hesaplar
app.get('/api/saved-accounts', (_req, res) => {
  if (!loadSettings().rememberMe) return res.json([]);
  const tokens = loadTokens();
  const activeUsers = new Set(
    Array.from(slots.values())
      .filter((s) => s.state.loggedIn || s.state.status === 'connecting')
      .map((s) => (s.state.username || '').toLowerCase())
      .filter(Boolean)
  );

  const accounts = Object.entries(tokens).map(([key, data]) => {
    const uname = data.username || key;
    return {
      username: uname,
      displayName: data.displayName || uname,
      avatarUrl: data.avatarUrl || '',
      savedAt: data.savedAt || Date.now(),
      inUse: activeUsers.has(uname.toLowerCase()),
    };
  }).sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0));

  res.json(accounts);
});

app.delete('/api/saved-accounts/:username', (req, res) => {
  deleteToken(req.params.username);
  res.json({ success: true });
});

// ─── Slot Bazlı Giriş İşlemleri ──────────────────────────────────────────────

// QR Kod ile giriş (Her slot bağımsız QR üretir!)
app.post('/api/slots/:slotId/login/qr', async (req, res) => {
  const slot = getSlotOr404(req, res);
  if (!slot) return;

  resetSlot(slot);
  const client = createSteamClientForSlot(slot);

  slot.state.status = 'qr';
  slot.state.qrCodeImage = null;
  slot.state.qrScanned = false;
  slot.state.errorMessage = '';
  slot.state.errorCode = '';

  try {
    const qrSession = new LoginSession(EAuthTokenPlatformType.SteamClient);
    qrSession.loginTimeout = 120 * 1000;
    slot.qrSession = qrSession;

    qrSession.on('remoteInteraction', () => {
      if (slot.qrSession !== qrSession) return;
      console.log(`📱 [${slot.id}] QR tarandı, mobil onay bekleniyor...`);
      slot.state.qrScanned = true;
    });

    qrSession.on('authenticated', () => {
      if (slot.qrSession !== qrSession || slot.client !== client) return;
      const accName = qrSession.accountName || '';
      const sid64 = qrSession.steamID ? qrSession.steamID.getSteamID64() : '';
      const token = qrSession.refreshToken;

      console.log(`✅ [${slot.id}] QR onaylandı: ${accName}`);

      const duplicate = findOtherSlotUsingAccount(slot.id, accName, sid64);
      if (duplicate) {
        slot.state.errorCode = 'duplicate_account';
        slot.state.errorMessage = `Bu Steam hesabı zaten Hesap ${duplicate.index} slotunda açık.`;
        resetSlot(slot, { preserveError: true, recordHistory: false });
        return;
      }

      slot.qrSession = null;
      slot.lastRefreshToken = token;
      slot.state.username = accName;
      slot.state.steamId = sid64;
      slot.state.status = 'connecting';
      slot.state.qrCodeImage = null;
      slot.state.qrScanned = false;

      saveToken(accName, token, accName, '');
      client.logOn({ refreshToken: token });
    });

    qrSession.on('timeout', () => {
      if (slot.qrSession !== qrSession) return;
      console.log(`⏳ [${slot.id}] QR süresi doldu.`);
      slot.qrSession = null;
      if (slot.state.status === 'qr') {
        slot.state.status = 'error';
        slot.state.qrCodeImage = null;
        slot.state.qrScanned = false;
        slot.state.errorMessage = 'QR kodunun süresi doldu. Yeni QR oluşturup tekrar deneyin.';
      }
    });

    qrSession.on('error', (err) => {
      if (slot.qrSession !== qrSession) return;
      console.error(`❌ [${slot.id}] QR hatası:`, err.message);
      slot.qrSession = null;
      slot.state.status = 'error';
      slot.state.qrCodeImage = null;
      slot.state.qrScanned = false;
      slot.state.errorMessage = err.message || 'QR oluşturma hatası.';
    });

    const result = await qrSession.startWithQR();
    if (slot.qrSession !== qrSession) {
      return res.json({ success: false, message: 'İptal edildi.' });
    }

    slot.state.qrCodeImage = await QRCode.toDataURL(result.qrChallengeUrl, {
      width: 260,
      margin: 2,
      color: { dark: '#0b1120', light: '#ffffff' },
    });
    slot.state.qrCreatedAt = Date.now();

    console.log(`✅ [${slot.id}] Yeni QR kod hazır.`);
    res.json({ success: true, qrCodeImage: slot.state.qrCodeImage });
  } catch (e) {
    console.error(`[${slot.id}] QR başlatma hatası:`, e.message);
    slot.state.status = 'error';
    slot.state.errorMessage = e.message || 'QR kodu oluşturulamadı.';
    res.status(500).json({ error: slot.state.errorMessage });
  }
});

// Kayıtlı token ile giriş
app.post('/api/slots/:slotId/login/token', (req, res) => {
  const slot = getSlotOr404(req, res);
  if (!slot) return;

  if (!loadSettings().rememberMe) {
    return res.status(403).json({ error: 'Beni hatırla kapalıyken kayıtlı oturum kullanılamaz.' });
  }
  const { username } = req.body || {};
  if (!username) return res.status(400).json({ error: 'Kullanıcı adı gerekli.' });

  const duplicate = findOtherSlotUsingAccount(slot.id, username, '');
  if (duplicate) {
    return res.status(409).json({
      error: `Bu Steam hesabı zaten Hesap ${duplicate.index} slotunda açık.`,
    });
  }

  const tokens = loadTokens();
  const saved = tokens[username.toLowerCase()] || tokens[username];
  if (!saved || !saved.refreshToken) {
    return res.status(404).json({ error: 'Bu hesap için kayıtlı oturum bulunamadı.' });
  }

  resetSlot(slot);
  const client = createSteamClientForSlot(slot);
  slot.lastRefreshToken = saved.refreshToken;
  slot.state.status = 'connecting';
  slot.state.username = saved.username || username;
  slot.state.displayName = saved.displayName || username;
  slot.state.avatarUrl = saved.avatarUrl || '';

  try {
    client.logOn({ refreshToken: saved.refreshToken });
    res.json({ success: true });
  } catch (e) {
    slot.state.status = 'error';
    slot.state.errorMessage = e.message;
    res.status(500).json({ error: e.message });
  }
});

// Kullanıcı adı + Şifre ile giriş
app.post('/api/slots/:slotId/login', (req, res) => {
  const slot = getSlotOr404(req, res);
  if (!slot) return;

  const { username, password, sharedSecret } = req.body || {};
  if (!username || !password) {
    return res.status(400).json({ error: 'Kullanıcı adı ve şifre gerekli.' });
  }

  const duplicate = findOtherSlotUsingAccount(slot.id, username, '');
  if (duplicate) {
    return res.status(409).json({
      error: `Bu Steam hesabı zaten Hesap ${duplicate.index} slotunda açık.`,
    });
  }

  resetSlot(slot);
  const client = createSteamClientForSlot(slot);
  slot.state.status = 'connecting';
  slot.state.username = username.trim();

  const loginDetails = { accountName: username.trim(), password };
  if (sharedSecret && sharedSecret.trim()) {
    try {
      loginDetails.twoFactorCode = SteamTotp.generateAuthCode(sharedSecret.trim());
    } catch (e) {
      console.error(`[${slot.id}] TOTP error:`, e.message);
    }
  }

  try {
    client.logOn(loginDetails);
    res.json({ success: true });
  } catch (e) {
    slot.state.status = 'error';
    slot.state.errorMessage = e.message;
    res.status(500).json({ error: e.message });
  }
});

// Steam Guard kodu gönder
app.post('/api/slots/:slotId/steamguard', (req, res) => {
  const slot = getSlotOr404(req, res);
  if (!slot) return;

  const { code } = req.body || {};
  if (!code) return res.status(400).json({ error: 'Doğrulama kodu gerekli.' });
  if (!slot.steamGuardCallback) {
    return res.status(400).json({ error: 'Bu slotta bekleyen Steam Guard doğrulaması yok.' });
  }

  const cb = slot.steamGuardCallback;
  slot.steamGuardCallback = null;
  slot.state.steamGuardRequired = false;
  slot.state.status = 'connecting';
  cb(code.trim());
  res.json({ success: true });
});

// Bekleyen girişi iptal et / Çıkış yap
app.post('/api/slots/:slotId/cancel', (req, res) => {
  const slot = getSlotOr404(req, res);
  if (!slot) return;
  resetSlot(slot);
  res.json({ success: true });
});

app.post('/api/slots/:slotId/logout', (req, res) => {
  const slot = getSlotOr404(req, res);
  if (!slot) return;
  resetSlot(slot);
  res.json({ success: true });
});

// Persona (Çevrimiçi / Uzakta / Görünmez)
app.post('/api/slots/:slotId/persona', (req, res) => {
  const slot = getSlotOr404(req, res);
  if (!slot) return;

  const { personaState } = req.body || {};
  if (!PERSONA_MAP[personaState]) {
    return res.status(400).json({ error: 'Geçersiz durum.' });
  }
  slot.state.personaState = personaState;
  if (slot.client && slot.state.loggedIn) {
    try {
      slot.client.setPersona(PERSONA_MAP[personaState]);
    } catch { /* ignore */ }
  }
  res.json({ success: true, personaState });
});

// ─── Slot Bazlı Oyun / Saat Kasma İşlemleri ──────────────────────────────────

app.post('/api/slots/:slotId/idle/start', (req, res) => {
  const slot = getSlotOr404(req, res);
  if (!slot) return;

  const { appids } = req.body || {};
  if (!slot.client || !slot.state.loggedIn) {
    return res.status(400).json({ error: 'Bu slotta Steam hesabı bağlı değil.' });
  }
  if (!Array.isArray(appids) || appids.length === 0) {
    return res.status(400).json({ error: 'En az bir oyun seçin.' });
  }

  const games = Array.from(new Set(
    appids
      .map((id) => parseInt(id, 10))
      .filter((id) => Number.isFinite(id) && id > 0)
  )).slice(0, MAX_SIMULTANEOUS_GAMES);

  if (games.length === 0) {
    return res.status(400).json({ error: 'Geçerli bir Steam AppID seçin.' });
  }

  // Eğer zaten başka bir oyun oynanıyorsa önceki oturumu geçmişe kaydet
  if (slot.state.idlingGames.length > 0) {
    recordIdleHistoryIfEligible(slot);
  }

  const desiredPersona = PERSONA_MAP[slot.state.personaState] || SteamUser.EPersonaState.Online;
  try { slot.client.setPersona(desiredPersona); } catch { /* ignore */ }
  slot.client.gamesPlayed(games);

  slot.state.idlingGames = games;
  slot.state.startTime = Date.now();
  slot.state.totalIdleTime = 0;

  if (slot.idleTimer) clearInterval(slot.idleTimer);
  slot.idleTimer = setInterval(() => {
    if (slot.state.startTime) {
      slot.state.totalIdleTime = Math.floor((Date.now() - slot.state.startTime) / 1000);
    }
  }, 1000);

  console.log(`🎮 [${slot.id}] (${slot.state.displayName || slot.state.username}) oynuyor: [${games.join(', ')}]`);
  res.json({ success: true, idling: games });
});

app.post('/api/slots/:slotId/idle/stop', (req, res) => {
  const slot = getSlotOr404(req, res);
  if (!slot) return;

  if (!slot.client || !slot.state.loggedIn) {
    return res.status(400).json({ error: 'Bu slotta Steam hesabı bağlı değil.' });
  }

  recordIdleHistoryIfEligible(slot);

  try { slot.client.gamesPlayed([]); } catch { /* ignore */ }
  slot.state.idlingGames = [];
  slot.state.startTime = null;
  slot.state.totalIdleTime = 0;
  if (slot.idleTimer) {
    clearInterval(slot.idleTimer);
    slot.idleTimer = null;
  }

  // Kütüphane oynama sürelerini arka planda tazele
  setTimeout(() => {
    if (slot.client && slot.state.loggedIn) {
      fetchSlotGames(slot, slot.client);
    }
  }, 1500);

  res.json({ success: true });
});

// Manuel / Steam Store'dan oyun ekle
app.post('/api/slots/:slotId/games/add', (req, res) => {
  const slot = getSlotOr404(req, res);
  if (!slot) return;

  const { appid, name } = req.body || {};
  const id = parseInt(appid, 10);
  if (!Number.isFinite(id) || id <= 0) {
    return res.status(400).json({ error: 'Geçerli bir AppID gerekli.' });
  }

  const game = { appid: id, name: (name || '').trim() || `App ${id}`, playtime: 0, custom: true };
  if (!slot.state.games.some((g) => g.appid === id)) {
    slot.state.games.unshift(game);
  }
  const accountKey = slot.state.username || slot.state.steamId;
  if (accountKey) {
    saveCustomGameForAccount(accountKey, game);
  }
  res.json({ success: true, game });
});

// Oyun listesini Steam'den yenile
app.post('/api/slots/:slotId/games/refresh', (req, res) => {
  const slot = getSlotOr404(req, res);
  if (!slot) return;

  if (!slot.client || !slot.state.loggedIn) {
    return res.status(400).json({ error: 'Bu slotta Steam hesabı bağlı değil.' });
  }
  fetchSlotGames(slot, slot.client);
  res.json({ success: true });
});

// ─── Toplu İşlemler ──────────────────────────────────────────────────────────
app.post('/api/idle/stop-all', (_req, res) => {
  for (const slot of slots.values()) {
    if (slot.client && slot.state.loggedIn && slot.state.idlingGames.length > 0) {
      recordIdleHistoryIfEligible(slot);
      try { slot.client.gamesPlayed([]); } catch { /* ignore */ }
      slot.state.idlingGames = [];
      slot.state.startTime = null;
      slot.state.totalIdleTime = 0;
      if (slot.idleTimer) {
        clearInterval(slot.idleTimer);
        slot.idleTimer = null;
      }
    }
  }
  res.json({ success: true });
});

app.post('/api/logout-all', (_req, res) => {
  for (const slot of slots.values()) {
    resetSlot(slot);
  }
  res.json({ success: true });
});

// ─── Steam Store Oyun Arama ──────────────────────────────────────────────────
app.get('/api/store/search', async (req, res) => {
  const q = String(req.query.q || '').trim();
  if (q.length < 2) return res.json([]);
  try {
    const response = await axios.get('https://store.steampowered.com/api/storesearch/', {
      params: { term: q, l: 'english', cc: 'US' },
      timeout: 6000,
    });
    const items = Array.isArray(response.data?.items) ? response.data.items : [];
    const mapped = items.slice(0, 12).map((item) => ({
      appid: item.id,
      name: item.name,
      image: item.tiny_image || `https://cdn.cloudflare.steamstatic.com/steam/apps/${item.id}/capsule_sm_120.jpg`,
    }));
    res.json(mapped);
  } catch (e) {
    console.error('Steam store search hatası:', e.message);
    res.status(502).json({ error: 'Steam Mağazası araması şu an yanıt vermiyor.' });
  }
});

// ─── Geçmiş API ──────────────────────────────────────────────────────────────
app.get('/api/history', (_req, res) => {
  res.json(loadHistory());
});

app.delete('/api/history', (_req, res) => {
  writeJsonSafe(HISTORY_FILE, []);
  res.json({ success: true });
});

app.delete('/api/history/:id', (req, res) => {
  const id = parseInt(req.params.id, 10);
  const history = loadHistory().filter((h) => h.id !== id);
  writeJsonSafe(HISTORY_FILE, history);
  res.json({ success: true });
});

// ─── Frontend Static Serve (EXE / Production Build) ──────────────────────────
const DIST_DIR = path.join(__dirname, 'dist');
const DIST_INDEX = path.join(DIST_DIR, 'index.html');
if (fs.existsSync(DIST_INDEX)) {
  app.use(express.static(DIST_DIR));
  app.get(/.*/, (_req, res) => {
    res.sendFile(DIST_INDEX);
  });
}

// ─── Başlatma & Kapatma ──────────────────────────────────────────────────────
function shutdownAllSessions() {
  for (const slot of slots.values()) {
    resetSlot(slot, { recordHistory: true });
  }
}

const PORT = parseInt(process.env.PORT || '3001', 10);
function startServer(port = PORT) {
  return app.listen(port, '127.0.0.1', () => {
    console.log(`✅ Steam Idler Multi-Account Backend çalışıyor: http://127.0.0.1:${port}`);
    const tokens = loadTokens();
    const count = Object.keys(tokens).length;
    if (count > 0) {
      console.log(`💾 ${count} kayıtlı hesap bulundu.`);
    }
  });
}

module.exports = { startServer, shutdownAllSessions };

if (require.main === module) {
  startServer();
}

process.on('SIGINT', () => {
  shutdownAllSessions();
  process.exit(0);
});

process.on('SIGTERM', () => {
  shutdownAllSessions();
  process.exit(0);
});

process.on('uncaughtException', (err) => {
  console.error('⚠️ Yakalanmamış hata (backend çalışmaya devam ediyor):', err.message);
});

process.on('unhandledRejection', (reason) => {
  console.error('⚠️ İşlenmeyen Promise hatası:', reason?.message || reason);
});
