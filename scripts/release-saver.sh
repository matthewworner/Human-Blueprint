#!/bin/zsh
# Build a Developer ID signed, notarised, stapled HumanBlueprint.saver.zip, ready for a GitHub release.
#
#   scripts/release-saver.sh [outDir=build/release]
#
# Same route as NatureVsNoise's scripts/release.sh (github.com/matthewworner/Orbitor): no local Developer ID
# certificate needed, because Xcode's Developer ID export uses the team's cloud-managed certificate (Xcode must
# be signed in to team PMJJD98L5C). Notarisation uses the App Store Connect API key that `asc` already has.
# Then: gh release create vX.Y.Z build/release/HumanBlueprint.saver.zip
set -euo pipefail
repo=${0:A:h:h}
out=${1:-$repo/build/release}
work=$(mktemp -d)
archive=$work/HB.xcarchive
cd "$repo"

npm run build --silent >/dev/null
rm -rf screensaver/web && cp -R dist screensaver/web
(cd screensaver && xcodegen generate --quiet)
xcodebuild archive -project screensaver/HumanBlueprint.xcodeproj -scheme HumanBlueprint \
  -configuration Release -archivePath "$archive" -allowProvisioningUpdates \
  CODE_SIGN_STYLE=Automatic CODE_SIGN_IDENTITY="Apple Development" DEVELOPMENT_TEAM=PMJJD98L5C ENABLE_HARDENED_RUNTIME=YES \
  ARCHS="arm64 x86_64" ONLY_ACTIVE_ARCH=NO SKIP_INSTALL=NO INSTALL_PATH="/Library/Screen Savers" | grep -E "error:|ARCHIVE (SUCCEEDED|FAILED)"

# A .saver archives as a "generic" archive, which the Developer ID export refuses. Describing the
# bundle as the archive's product is enough for it to sign it like an app.
saver="Library/Screen Savers/HumanBlueprint.saver"
info="$archive/Products/$saver/Contents/Info.plist"
pb=/usr/libexec/PlistBuddy
$pb -c "Add :ApplicationProperties dict" \
    -c "Add :ApplicationProperties:ApplicationPath string '$saver'" \
    -c "Add :ApplicationProperties:CFBundleIdentifier string $($pb -c 'Print :CFBundleIdentifier' "$info")" \
    -c "Add :ApplicationProperties:CFBundleShortVersionString string $($pb -c 'Print :CFBundleShortVersionString' "$info")" \
    -c "Add :ApplicationProperties:CFBundleVersion string $($pb -c 'Print :CFBundleVersion' "$info")" \
    -c "Add :ApplicationProperties:Team string PMJJD98L5C" \
    -c "Add :ApplicationProperties:SigningIdentity string 'Apple Development'" \
    "$archive/Info.plist"

cat > "$work/export.plist" <<'PLIST'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>method</key><string>developer-id</string>
<key>signingStyle</key><string>automatic</string>
<key>teamID</key><string>PMJJD98L5C</string>
<key>destination</key><string>export</string>
</dict></plist>
PLIST
xcodebuild -exportArchive -archivePath "$archive" -exportOptionsPlist "$work/export.plist" \
  -exportPath "$work/out" -allowProvisioningUpdates | grep -E "error:|EXPORT (SUCCEEDED|FAILED)"

rm -rf "$out"; mkdir -p "$out"
mv "$work/out/HumanBlueprint.saver" "$out/"
cd "$out"
ditto -c -k --keepParent HumanBlueprint.saver HumanBlueprint.saver.zip
asc notarization submit --file HumanBlueprint.saver.zip --wait
xcrun stapler staple HumanBlueprint.saver
rm HumanBlueprint.saver.zip   # re-zip so the download carries the stapled ticket
ditto -c -k --keepParent HumanBlueprint.saver HumanBlueprint.saver.zip
spctl -a -vv -t install HumanBlueprint.saver   # expect: source=Notarized Developer ID
rm -rf "$work"
echo "ready: $out/HumanBlueprint.saver.zip"
