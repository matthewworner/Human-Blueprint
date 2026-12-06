#!/bin/zsh
# Build the macOS screensaver: the web app (npm run build) inside a small WKWebView .saver.
#
#   scripts/build-saver.sh            # → build/saver/HumanBlueprint.saver (signed Apple Development, for this Mac)
#   scripts/build-saver.sh --install  # …and install it to ~/Library/Screen Savers
#
# For a signed, notarised download, use scripts/release-saver.sh instead.
set -euo pipefail
repo=${0:A:h:h}
cd "$repo"

npm run build --silent >/dev/null
rm -rf screensaver/web && cp -R dist screensaver/web
(cd screensaver && xcodegen generate --quiet)
xcodebuild -project screensaver/HumanBlueprint.xcodeproj -scheme HumanBlueprint -configuration Release \
  -derivedDataPath build/saver-dd ARCHS="arm64 x86_64" ONLY_ACTIVE_ARCH=NO build | grep -E "error:|BUILD (SUCCEEDED|FAILED)"

rm -rf build/saver && mkdir -p build/saver
cp -R build/saver-dd/Build/Products/Release/HumanBlueprint.saver build/saver/
# macOS 26.5+ won't load an ad-hoc signed screensaver, so sign with the Apple Development cert Xcode makes.
codesign --force --deep --options runtime --sign "${SIGN_ID:-Apple Development}" build/saver/HumanBlueprint.saver
echo "built: build/saver/HumanBlueprint.saver ($(du -sh build/saver/HumanBlueprint.saver | cut -f1))"

if [[ ${1:-} == --install ]]; then
  dest="$HOME/Library/Screen Savers/HumanBlueprint.saver"
  rm -rf "$dest" && ditto build/saver/HumanBlueprint.saver "$dest"
  killall legacyScreenSaver 2>/dev/null || true   # drop any copy of the old version still loaded
  echo "installed: $dest (System Settings → Screen Saver)"
fi
