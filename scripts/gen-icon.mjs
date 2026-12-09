import fs from 'node:fs';
import path from 'node:path';
import svgToIco from 'svg-to-ico';
import sharp from 'sharp';

const root = path.resolve(process.cwd());
const sourceLogo = path.join(root, 'steamidlelogo.png');
const buildDir = path.join(root, 'build');
const assetsDir = path.join(root, 'src', 'assets');
const publicDir = path.join(root, 'public');

if (!fs.existsSync(sourceLogo)) {
  console.error(`Missing ${sourceLogo}`);
  process.exit(1);
}

fs.mkdirSync(buildDir, { recursive: true });
fs.mkdirSync(assetsDir, { recursive: true });
fs.mkdirSync(publicDir, { recursive: true });

// steamidlelogo.png içindeki asıl amblem sınırlarını (sağ alt köşedeki küçük işareti dışlayarak) bul
const { data, info } = await sharp(sourceLogo).ensureAlpha().raw().toBuffer({ resolveWithObject: true });

let minX = info.width;
let maxX = 0;
let minY = info.height;
let maxY = 0;

for (let y = 0; y < info.height; y++) {
  for (let x = 0; x < info.width; x++) {
    // Sağ alt köşedeki küçük filigran bölgesini hariç tut
    if (x > info.width * 0.88 && y > info.height * 0.82) continue;
    const a = data[(y * info.width + x) * 4 + 3];
    if (a > 60) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
}

const pad = 12;
const left = Math.max(0, minX - pad);
const top = Math.max(0, minY - pad);
const width = Math.min(info.width - left, maxX - minX + 1 + pad * 2);
const height = Math.min(info.height - top, maxY - minY + 1 + pad * 2);

const croppedBuffer = await sharp(sourceLogo)
  .extract({ left, top, width, height })
  .png({ compressionLevel: 9 })
  .toBuffer();

// 1. UI için temiz kırpılmış amblem
const uiLogoPath = path.join(assetsDir, 'app-logo.png');
await sharp(croppedBuffer)
  .resize(512, 512, { fit: 'inside', withoutEnlargement: true })
  .png({ compressionLevel: 9 })
  .toFile(uiLogoPath);

// 2. Masaüstü / Electron / NSIS için 512x512 kare şeffaf ikon
const pngPath = path.join(buildDir, 'icon.png');
await sharp(croppedBuffer)
  .resize(476, 476, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
  .extend({
    top: 18,
    bottom: 18,
    left: 18,
    right: 18,
    background: { r: 0, g: 0, b: 0, alpha: 0 },
  })
  .png({ compressionLevel: 9 })
  .toFile(pngPath);

// 3. Tarayıcı sekmesi favicon
const faviconPath = path.join(publicDir, 'favicon.png');
await sharp(pngPath)
  .resize(64, 64)
  .png({ compressionLevel: 9 })
  .toFile(faviconPath);

// 4. Windows çok çözünürlüklü .ico
const icoPath = path.join(buildDir, 'icon.ico');
await svgToIco({
  input_name: pngPath,
  output_name: icoPath,
  sizes: [16, 24, 32, 48, 64, 128, 256],
  compression_level: 9,
});

console.log(`✅ Generated icons from steamidlelogo.png -> ${path.relative(root, pngPath)}, ${path.relative(root, icoPath)}, ${path.relative(root, uiLogoPath)}`);
