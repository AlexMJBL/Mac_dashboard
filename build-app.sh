#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$DIR"

APP_NAME="Santé de mon Mac.app"
APP_DIR="$DIR/$APP_NAME"
BUILD_TMP="$DIR/macos-app/.build"

echo "[Build App] Verification des dependances et compilation web..."
if [ ! -d "node_modules" ]; then
  npm ci
fi

npm run check

rm -rf "$APP_DIR"
mkdir -p "$BUILD_TMP/ModuleCache"
mkdir -p "$APP_DIR/Contents/MacOS"
mkdir -p "$APP_DIR/Contents/Resources/app"

SWIFT_FLAGS=(-O -swift-version 5 -module-cache-path "$BUILD_TMP/ModuleCache")

cp "$DIR/macos-app/Info.plist" "$APP_DIR/Contents/Info.plist"

echo "[Build App] Generation de l'icone Retina macOS (.icns)..."
swiftc "${SWIFT_FLAGS[@]}" "$DIR/macos-app/make-icon.swift" -o "$BUILD_TMP/make-icon"
"$BUILD_TMP/make-icon" "$APP_DIR/Contents/Resources/AppIcon.icns"

echo "[Build App] Compilation de l'executable natif macOS (Universal Apple Silicon + Intel)..."
if swiftc "${SWIFT_FLAGS[@]}" -target arm64-apple-macos13.0 -framework Cocoa -framework WebKit "$DIR/macos-app/main.swift" -o "$BUILD_TMP/SanteDeMonMac-arm64" 2>/dev/null && \
   swiftc "${SWIFT_FLAGS[@]}" -target x86_64-apple-macos13.0 -framework Cocoa -framework WebKit "$DIR/macos-app/main.swift" -o "$BUILD_TMP/SanteDeMonMac-x86_64" 2>/dev/null; then
  lipo -create "$BUILD_TMP/SanteDeMonMac-arm64" "$BUILD_TMP/SanteDeMonMac-x86_64" -output "$APP_DIR/Contents/MacOS/SanteDeMonMac"
else
  swiftc "${SWIFT_FLAGS[@]}" -framework Cocoa -framework WebKit "$DIR/macos-app/main.swift" -o "$APP_DIR/Contents/MacOS/SanteDeMonMac"
fi
chmod +x "$APP_DIR/Contents/MacOS/SanteDeMonMac"

echo "[Build App] Empaquetage minimal du serveur et de l'interface..."
cp -R "$DIR/server" "$APP_DIR/Contents/Resources/app/server"
cp -R "$DIR/dist" "$APP_DIR/Contents/Resources/app/dist"
cp "$DIR/package.json" "$APP_DIR/Contents/Resources/app/package.json"

node --input-type=module -e '
import fs from "node:fs";
import path from "node:path";

const lock = JSON.parse(fs.readFileSync("package-lock.json", "utf8"));
const packages = lock.packages || {};
const destRoot = process.argv[1];
fs.mkdirSync(path.join(destRoot, "node_modules"), { recursive: true });

// Walk transitive runtime dependencies strictly needed by server/index.js (express + cors)
const queue = ["express", "cors"];
const visited = new Set();

while (queue.length > 0) {
  const pkgName = queue.shift();
  const pkgKey = `node_modules/${pkgName}`;
  if (visited.has(pkgKey)) continue;
  const meta = packages[pkgKey];
  if (!meta) continue;
  visited.add(pkgKey);

  const src = path.resolve(pkgKey);
  const dst = path.join(destRoot, pkgKey);
  if (fs.existsSync(src)) {
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    fs.cpSync(src, dst, { recursive: true });
  }

  for (const dep of Object.keys(meta.dependencies || {})) {
    queue.push(dep);
  }
}
' "$APP_DIR/Contents/Resources/app"

rm -f "$BUILD_TMP/make-icon" "$BUILD_TMP/SanteDeMonMac-arm64" "$BUILD_TMP/SanteDeMonMac-x86_64"
rm -rf "$BUILD_TMP/AppIcon.iconset" "$BUILD_TMP/icon_1024.png"

echo "[Build App] Signature locale du paquet macOS..."
codesign --force --deep --sign - "$APP_DIR"

echo "[Build App] Termine : $APP_DIR"
