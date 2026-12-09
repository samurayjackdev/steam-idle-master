<div align="center">
  <img src="src/assets/app-logo.png" alt="Steam Idler Logo" width="130" />

  <h1>Steam Idler</h1>

  <p>
    <strong>Modern, yerel ve isteğe bağlı çoklu hesap destekli Steam oyun &amp; saat kasma masaüstü uygulaması.</strong><br />
    <em>Modern, local-first desktop app for idling Steam games with optional simultaneous multi-account support.</em>
  </p>

  <p>
    <img src="https://img.shields.io/badge/Version-1.0.0-84e24f?style=for-the-badge&logoColor=0d0d0d" alt="Version 1.0.0" />
    <img src="https://img.shields.io/badge/Electron-37-232323?style=for-the-badge&logo=electron&logoColor=84e24f" alt="Electron" />
    <img src="https://img.shields.io/badge/React-19-232323?style=for-the-badge&logo=react&logoColor=84e24f" alt="React 19" />
    <img src="https://img.shields.io/badge/Node.js-Express-232323?style=for-the-badge&logo=node.js&logoColor=84e24f" alt="Node.js" />
    <img src="https://img.shields.io/badge/Platform-Windows%20(.exe)-232323?style=for-the-badge&logo=windows&logoColor=84e24f" alt="Windows" />
  </p>

  <p>
    <a href="#-türkçe"><strong>🇹🇷 Türkçe Dokümantasyon</strong></a>
    &nbsp;·&nbsp;
    <a href="#-english"><strong>🇬🇧 English Documentation</strong></a>
    &nbsp;·&nbsp;
    <a href="#%EF%B8%8F-ekran-görüntüleri"><strong>🖼️ Ekran Görüntüleri</strong></a>
    &nbsp;·&nbsp;
    <a href="#%EF%B8%8F-screenshots"><strong>🖼️ Screenshots</strong></a>
  </p>
</div>

<br />

<div align="center">
  <img src="public/Ekran%20g%C3%B6r%C3%BCnt%C3%BCs%C3%BC%202026-12-09%20112748.png" alt="Steam Idler — Ana Ekran ve Oyun Kütüphanesi" width="100%" />
</div>

---

## 🇹🇷 Türkçe

### Proje Hakkında

**Steam Idler**, bilgisayarınızda gerçek oyunları indirip çalıştırmaya gerek kalmadan Steam hesabınızdaki oyunları **"Oynuyor"** olarak göstermenizi ve oyun saati kasmanızı sağlayan, tamamen yerel çalışan bir masaüstü uygulamasıdır.

Uygulama varsayılan olarak sade bir **tek hesap** deneyimiyle açılır; ancak dilediğiniz an sol menüden **`+ Hesap Ekle`** diyerek **2 veya daha fazla (en fazla 6) ayrı Steam hesabına** aynı anda giriş yapabilir, her hesapta birbirinden tamamen bağımsız oyunları eşzamanlı olarak oynuyor gösterebilirsiniz.

---

### Öne Çıkan Özellikler

- **Tek Hesap Sade Başlangıç + İsteğe Bağlı Çoklu Hesap:** Normal kullanımda tek hesapla kalabalıksız çalışır. İsterseniz `+ Hesap Ekle` ile ikinci (veya 6'ya kadar) ayrı Steam hesabı ekleyip **Tekli** veya **Yan Yana** görünümde yönetebilirsiniz.
- **Her Hesap İçin İzole Steam Oturumu:** Eklenen her hesap kendi bağımsız `SteamUser` istemcisi, kendi veri dizini (`steam-data/slot-*`) ve kendi zamanlayıcısı üzerinden çalışır; bir hesaptaki işlem diğerini etkilemez.
- **Şifresiz QR Kod ile Hızlı Giriş:** Steam Mobil uygulaması ile QR taratarak kullanıcı adı veya şifre yazmadan saniyeler içinde güvenli oturum açabilirsiniz. QR tarandığında mobil onay bekleme durumu canlı olarak bildirilir.
- **Klasik Giriş & Steam Guard Desteği:** Dileyen kullanıcılar için kullanıcı adı + şifre, isteğe bağlı `Shared Secret` (otomatik 2FA) ve e-posta/mobil Steam Guard doğrulama desteği bulunur.
- **Görsel Steam Kütüphanesi & Geniş Anlık Arama:** Hesabınızdaki tüm oyunlar gerçek Steam kapak görselleri ve oynama süreleriyle listelenir. Kütüphane satırındaki geniş arama çubuğuyla oyun adı veya AppID üzerinden anlık arama yapabilir, **En Çok Oynanan / A-Z / Seçililer Üstte** sıralaması ve **Kart / Liste** görünümü arasında geçiş yapabilirsiniz.
- **Canlı Oynama Sahnesi & Durum Kontrolü:** Aynı anda birden fazla oyunu (Steam limiti: 32) oynuyor gösterebilir, oturumu durdurmadan oynanan oyunları canlı güncelleyebilir ve her hesap için ayrı ayrı **Çevrimiçi / Uzakta / Görünmez** durumunu seçebilirsiniz.
- **İsteğe Bağlı "Beni Hatırla" (Yerel Oturum Tokeni):** Açık olduğunda Steam refresh tokeni yalnızca kendi bilgisayarınızda yerel olarak saklanır; sonraki açılışlarda QR taratmadan tek tıkla giriş yapabilirsiniz.
- **Oturum Geçmişi & İstatistikler:** 10 saniyeden uzun süren tüm oturumlar tarih, süre, oynanan oyunlar ve hesap bilgisiyle yerel olarak kaydedilir ve hesaplara göre filtrelenebilir.
- **Özel Çerçevesiz Masaüstü Deneyimi:** Windows'un standart başlık ve menü çubuğu yerine uygulamayla bütünleşik koyu karbon çerçevesiz pencere, özel küçült / büyüt / kapat kontrolleri, bozulmayı önleyen minimum pencere boyutu ve sistem tepsisi (System Tray) desteği.
- **Çift Dil Desteği (TR / EN):** Tek tıkla Türkçe ve İngilizce arayüz arasında anında geçiş.

---

### 🖼️ Ekran Görüntüleri

#### 1. Ana Ekran ve Görsel Oyun Kütüphanesi
Hesap profili, çevrimiçi durum seçici, canlı **Oynuyor Göster** kontrol çubuğu, sol menüden isteğe bağlı `+ Hesap Ekle` akışı, geniş kütüphane arama çubuğu ve Steam kapak kartları.

<img src="public/Ekran%20g%C3%B6r%C3%BCnt%C3%BCs%C3%BC%202026-12-09%20112748.png" alt="Ana Ekran ve Oyun Kütüphanesi" width="100%" />

#### 2. QR Kod ile Giriş & Şifre ile Giriş
Her yeni hesap slotu için bağımsız çalışan modern giriş stüdyosu — şifresiz QR tarama veya kullanıcı adı / şifre + opsiyonel `Shared Secret`.

<table>
  <tr>
    <td width="50%" align="center">
      <img src="public/Ekran%20g%C3%B6r%C3%BCnt%C3%BCs%C3%BC%202026-12-09%20112802.png" alt="QR Kod ile Giriş" width="100%" />
      <sub><strong>QR Kod ile Giriş (Varsayılan)</strong> — Steam Mobil ile şifresiz bağlantı</sub>
    </td>
    <td width="50%" align="center">
      <img src="public/Ekran%20g%C3%B6r%C3%BCnt%C3%BCs%C3%BC%202026-12-09%20112815.png" alt="Şifre ve Shared Secret ile Giriş" width="100%" />
      <sub><strong>Şifre ile Giriş</strong> — Steam Guard &amp; opsiyonel Shared Secret desteği</sub>
    </td>
  </tr>
</table>

#### 3. Oturum Geçmişi & Ayarlar
Tamamlanan oturumların süre özeti, yerel **Beni Hatırla** token yönetimi, **TR / EN** dil seçimi ve güvenlik bilgilendirmesi.

<table>
  <tr>
    <td width="50%" align="center">
      <img src="public/Ekran%20g%C3%B6r%C3%BCnt%C3%BCs%C3%BC%202026-12-09%20112827.png" alt="Oturum Geçmişi" width="100%" />
      <sub><strong>Oturum Geçmişi</strong> — Toplam oturum, süre ve hesap bazlı filtreleme</sub>
    </td>
    <td width="50%" align="center">
      <img src="public/Ekran%20g%C3%B6r%C3%BCnt%C3%BCs%C3%BC%202026-12-09%20112832.png" alt="Ayarlar" width="100%" />
      <sub><strong>Ayarlar</strong> — Beni Hatırla token kontrolü, dil seçimi ve güvenlik özeti</sub>
    </td>
  </tr>
</table>

---

### Teknoloji Yığını

| Katman | Teknoloji |
| :--- | :--- |
| **Arayüz (Frontend)** | React 19, Vite 7, Özel CSS Tasarım Sistemi |
| **Yerel Sunucu (Backend)** | Node.js, Express 5, CORS |
| **Steam Entegrasyonu** | `steam-user`, `steam-session`, `steam-totp`, `qrcode` |
| **Masaüstü & Paketleme** | Electron 37, `electron-builder` (NSIS Kurulum Sihirbazı) |
| **İkon Üretimi** | `sharp`, `svg-to-ico` (`steamidlelogo.png` kaynağından otomatik) |

---

### Kurulum ve Çalıştırma

#### Gereksinimler
- **Node.js 18+** (LTS önerilir) ve **npm**

#### 1. Bağımlılıkları Yükleyin
```bash
npm install
```

#### 2. Geliştirme Modunda Çalıştırın

Tarayıcıda canlı geliştirmek için backend ve Vite sunucusunu ayrı terminallerde başlatın:
```bash
npm run server
npm run dev
```
Ardından tarayıcıdan açın: `http://127.0.0.1:5173/`

Doğrudan Electron masaüstü penceresiyle geliştirmek için:
```bash
npm run electron:dev
```

#### 3. Windows Kurulum Dosyası (`.exe`) Oluşturun
```bash
npm run dist:win
```
Bu komut sırasıyla `steamidlelogo.png` üzerinden ikonları oluşturur, arayüzü derler ve Türkçe / İngilizce destekli NSIS kurulum dosyasını üretir:
```text
release/versions/1.0.0/Steam-Idler-Setup-1.0.0.exe
```

---

### Proje Komutları

| Komut | Açıklama |
| :--- | :--- |
| `npm run server` | Yerel Steam Express sunucusunu (`127.0.0.1:3001`) başlatır |
| `npm run dev` | Vite geliştirme sunucusunu (`127.0.0.1:5173`) başlatır |
| `npm run electron:dev` | Backend, frontend ve Electron uygulamasını birlikte açar |
| `npm run gen:icon` | `steamidlelogo.png` dosyasından `.ico`, `.png` ve favicon üretir |
| `npm run build` | Üretim arayüz paketini (`dist/`) derler |
| `npm run dist:win` | Windows NSIS `.exe` kurulum paketini oluşturur |
| `npm run lint` | ESLint kod kalite kontrolünü çalıştırır |

---

### Güvenlik ve Gizlilik

- Uygulama doğrudan bilgisayarınızdan resmi Steam sunucularına bağlanır; araya herhangi bir üçüncü parti sunucu girmez.
- Steam şifreniz hiçbir yere kaydedilmez.
- **"Beni Hatırla"** seçeneği kapalıyken oturum tokeni saklanmaz; açıldığında tokenler yalnızca yerel cihazınızda (`.steam_tokens.json` / Electron `userData` dizini) tutulur.
- Uygulama kapatıldığında tüm aktif Steam oturumları güvenli şekilde sonlandırılır ve devam eden oturumlar geçmişe kaydedilir.

---

## 🇬🇧 English

### About the Project

**Steam Idler** is a local-first desktop application that lets you show games from your Steam library as **"Playing"** and accumulate playtime without downloading or launching the actual games.

By default, it launches in a clean, focused **single-account** mode. Whenever needed, click **`+ Add Account`** in the sidebar or header to sign into **2 or more (up to 6) separate Steam accounts simultaneously** and display a completely different game on each account independently.

---

### Key Features

- **Clean Single-Account Default + Optional Multi-Account:** Enjoy a distraction-free single-account layout out of the box, or expand to multiple independent Steam accounts (up to 6) anytime with **Single** and **Side-by-Side** view modes.
- **Isolated Steam Sessions per Slot:** Each account runs on its own `SteamUser` instance, isolated data directory (`steam-data/slot-*`), independent QR login session, and timer.
- **Passwordless QR Code Sign-In:** Scan a QR code using the Steam Mobile app to authenticate securely in seconds, with live confirmation feedback once scanned.
- **Classic Credentials & Steam Guard Support:** Also supports username/password sign-in, optional `Shared Secret` (TOTP), and email/mobile Steam Guard prompts.
- **Visual Game Library & Instant Search:** Displays owned games with official Steam header artwork and playtime badges. Filter instantly by game name or AppID, sort by **Most Played / A–Z / Selected First**, and switch between **Card Grid** and **List** views.
- **Live Playing Controls & Persona Selector:** Idle one or multiple games simultaneously (up to Steam's 32-game limit), update played games on the fly without stopping, and choose **Online / Away / Invisible** status per account.
- **Optional "Remember Me" (Local Token Storage):** When opted in, Steam refresh tokens are stored strictly on your local machine for one-click reconnection across launches.
- **Session History & Summary Metrics:** Tracks completed sessions (10+ seconds) with total session count, elapsed time, and per-account filtering.
- **Custom Frameless Desktop Shell:** Clean matte-carbon frameless Electron window with custom minimize / maximize / close controls, layout-safe minimum window constraints, and System Tray integration.
- **Bilingual UI (TR / EN):** Switch seamlessly between Turkish and English in one click.

---

### 🖼️ Screenshots

#### 1. Main Dashboard & Visual Game Library
Account profile header, per-account online persona selector, live **Show as Playing** control bar, optional `+ Add Account` flow in the left sidebar, wide instant library search bar, and official Steam cover art cards with playtime badges.

<img src="public/Ekran%20g%C3%B6r%C3%BCnt%C3%BCs%C3%BC%202026-12-09%20112748.png" alt="Steam Idler — Main Dashboard & Visual Game Library" width="100%" />

#### 2. QR Code Sign-In & Password Sign-In
An independent modern authentication studio for every account slot — scan a passwordless QR code with Steam Mobile or sign in with credentials and an optional `Shared Secret` (TOTP).

<table>
  <tr>
    <td width="50%" align="center">
      <img src="public/Ekran%20g%C3%B6r%C3%BCnt%C3%BCs%C3%BC%202026-12-09%20112802.png" alt="QR Code Sign-In" width="100%" />
      <sub><strong>QR Code Sign-In (Default)</strong> — Passwordless Steam Mobile authentication</sub>
    </td>
    <td width="50%" align="center">
      <img src="public/Ekran%20g%C3%B6r%C3%BCnt%C3%BCs%C3%BC%202026-12-09%20112815.png" alt="Password & Shared Secret Sign-In" width="100%" />
      <sub><strong>Password Sign-In</strong> — Steam Guard &amp; optional Shared Secret support</sub>
    </td>
  </tr>
</table>

#### 3. Session History & Settings
Overview metrics for completed idle sessions (total sessions, elapsed duration, and account filter), local **Remember Me** refresh-token controls, instant **TR / EN** language switcher, and direct-connection security overview.

<table>
  <tr>
    <td width="50%" align="center">
      <img src="public/Ekran%20g%C3%B6r%C3%BCnt%C3%BCs%C3%BC%202026-12-09%20112827.png" alt="Session History" width="100%" />
      <sub><strong>Session History</strong> — Total sessions, cumulative idle time, and per-account filtering</sub>
    </td>
    <td width="50%" align="center">
      <img src="public/Ekran%20g%C3%B6r%C3%BCnt%C3%BCs%C3%BC%202026-12-09%20112832.png" alt="Settings" width="100%" />
      <sub><strong>Settings</strong> — Local Remember Me token toggle, language picker, and security summary</sub>
    </td>
  </tr>
</table>

---

### Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | React 19, Vite 7, Custom Matte-Carbon & Lime CSS Design System |
| **Local Backend** | Node.js, Express 5 (bound strictly to `127.0.0.1`) |
| **Steam Protocol** | `steam-user`, `steam-session`, `steam-totp`, `qrcode` |
| **Desktop & Packaging** | Electron 37, `electron-builder` (Guided Windows NSIS Installer) |
| **Icon Generation** | `sharp`, `svg-to-ico` (generated automatically from `steamidlelogo.png`) |

---

### Project Scripts

| Command | Description |
| :--- | :--- |
| `npm run server` | Starts the local Steam Express backend (`127.0.0.1:3001`) |
| `npm run dev` | Starts the Vite frontend dev server (`127.0.0.1:5173`) |
| `npm run electron:dev` | Runs backend, frontend, and Electron desktop app together |
| `npm run gen:icon` | Generates `.ico`, `.png`, and favicon from `steamidlelogo.png` |
| `npm run build` | Builds the production UI bundle (`dist/`) |
| `npm run dist:win` | Builds the Windows NSIS `.exe` installer |
| `npm run lint` | Runs ESLint code quality checks |

---

### Getting Started

#### Prerequisites
- **Node.js 18+** (LTS recommended) and **npm**

#### Install Dependencies
```bash
npm install
```

#### Run Locally in Development
Run backend and frontend dev server:
```bash
npm run server
npm run dev
```
Open in browser: `http://127.0.0.1:5173/`

Or launch together inside the Electron desktop window:
```bash
npm run electron:dev
```

#### Build Windows Installer (`.exe`)
```bash
npm run dist:win
```
Generates the multi-language (TR/EN) Windows NSIS setup wizard at:
```text
release/versions/1.0.0/Steam-Idler-Setup-1.0.0.exe
```

---

### Security & Privacy

- Connects directly from your computer to Steam servers with zero third-party relays.
- Passwords are never saved to disk.
- Session refresh tokens are only stored locally when **"Remember Me"** is explicitly enabled.
- Sensitive local files (`.steam_tokens.json`, `.idle_history.json`, `.settings.json`, `steam-data/`) and build outputs (`release/`, `dist/`) are excluded from Git tracking.

---

<div align="center">
  Developed with ❤️ by <a href="https://github.com/samurayjackdev"><strong>samurayjackdev</strong></a>
</div>
