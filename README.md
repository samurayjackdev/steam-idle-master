# Steam Idler (Multi-Account)

Steam Idler is an open-source desktop application that lets you connect **multiple Steam accounts simultaneously** (default 2 independent slots, expandable up to 6) via QR code, password, or saved sessions, and show a different Steam game as playing on each account independently.

---

## Türkçe

### Özellikler

- **Çoklu Steam Hesabı (2+ Eşzamanlı Hesap):** Aynı anda 2 veya daha fazla (en fazla 6) ayrı Steam hesabına bağımsız oturumlarla giriş yapın.
- **Bağımsız QR Kod ile Giriş:** Her hesap slotu kendi ayrı QR kodunu üretir; şifre girmeden Steam Mobil uygulaması ile taratıp giriş yapabilirsiniz.
- **Her Hesapta Ayrı Oyun Oynuyor Gösterme:** Hesap 1'de istediğiniz bir Steam oyununu, Hesap 2'de tamamen farklı bir Steam oyununu aynı anda oynuyor gösterebilirsiniz.
- **Steam Mağazası Arama & Manuel AppID:** Kütüphanede görünmeyen veya ücretsiz oyunları Steam Mağazası'ndan anında arayıp veya AppID ile ekleyebilirsiniz.
- **Çevrimiçi Durum Seçimi:** Her hesap için ayrı ayrı `Çevrimiçi`, `Uzakta` veya `Görünmez` durumu ayarlanabilir.
- **İsteğe Bağlı "Beni Hatırla":** Açık olduğunda oturum tokenları yalnızca yerel cihazda saklanır; sonraki açılışlarda her iki hesaba tek tıkla bağlanabilirsiniz.
- **Hesap Bazlı Oturum Geçmişi:** Tamamlanan oturumları hesaplara göre filtreleyin ve toplam süreleri takip edin.
- **Windows Kurulum Dosyası (.exe):** Türkçe ve İngilizce destekli NSIS kurulum sihirbazı.

### Kurulum ve Yerelde Çalıştırma

```bash
npm install
```

Geliştirme modunda (yerel sunucu + canlı arayüz):

```bash
npm run server
npm run dev
```

Tarayıcıda açın: `http://127.0.0.1:5173/`

Veya Electron masaüstü penceresiyle birlikte:

```bash
npm run electron:dev
```

### Windows Kurulum (.exe) Çıktısı Alma

```bash
npm run dist:win
```

Kurulum dosyası `release/versions/<versiyon>/Steam-Idler-Setup-<versiyon>.exe` konumunda oluşturulur.

---

## English

### Features

- **Multi-Account Support (2+ Simultaneous Accounts):** Sign into 2 or more (up to 6) separate Steam accounts independently at the same time.
- **Independent QR Code Sign-In:** Each account slot generates its own isolated Steam QR session without affecting other slots.
- **Per-Account Game Selection:** Show a different Steam game (or multiple games) as playing on each connected account independently.
- **Built-in Steam Store Search & Manual AppID:** Quickly search any Steam game or add by AppID per account.
- **Per-Account Persona Status:** Choose `Online`, `Away`, or `Invisible` independently for each account.
- **Optional "Remember Me":** Stores Steam refresh tokens locally for one-click reconnection.
- **Multi-Account Session History:** Filter past sessions by account and track total idle hours.
- **Windows Installer (.exe):** Guided NSIS installer with Turkish & English support.

### Development & Packaging

```bash
npm install
npm run server
npm run dev
```

Build Windows `.exe` installer:

```bash
npm run dist:win
```

Output: `release/versions/<version>/Steam-Idler-Setup-<version>.exe`.
