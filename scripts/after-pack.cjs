const path = require('node:path');
const fs = require('node:fs');
const { execFileSync } = require('node:child_process');

exports.default = async function afterPack(context) {
  if (context.electronPlatformName !== 'win32') return;

  const projectRoot = path.resolve(__dirname, '..');
  const productName = context.packager.appInfo.productFilename || 'Steam Idler';
  const version = context.packager.appInfo.version || '1.0.0';
  const exePath = path.join(context.appOutDir, `${productName}.exe`);
  const iconPath = path.join(projectRoot, 'build', 'icon.ico');
  const rceditPath = path.join(projectRoot, 'node_modules', 'electron-winstaller', 'vendor', 'rcedit.exe');

  if (!fs.existsSync(exePath)) {
    throw new Error(`afterPack: executable not found at ${exePath}`);
  }
  if (!fs.existsSync(iconPath)) {
    throw new Error(`afterPack: icon not found at ${iconPath}`);
  }
  if (!fs.existsSync(rceditPath)) {
    throw new Error(`afterPack: rcedit.exe not found at ${rceditPath}`);
  }

  const args = [
    exePath,
    '--set-icon', iconPath,
    '--set-version-string', 'ProductName', productName,
    '--set-version-string', 'FileDescription', 'Steam Idler — Multi-Account Steam Game Manager',
    '--set-version-string', 'CompanyName', 'samurayjackdev',
    '--set-version-string', 'OriginalFilename', `${productName}.exe`,
    '--set-file-version', version,
    '--set-product-version', version,
  ];

  execFileSync(rceditPath, args, { stdio: 'inherit' });
  console.log(`✅ Embedded build/icon.ico and metadata into ${path.relative(projectRoot, exePath)}`);
};
