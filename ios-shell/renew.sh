#!/bin/bash
# Rebuild the iOS shell, sign it again and install it, which restarts the free account's 7 days.
# Usage: ./renew.sh "<your iPhone's name>"   (list names with: xcrun devicectl list devices)
# Run the app from Xcode once first, so signing and Developer Mode are already set up.
set -euo pipefail
cd "$(dirname "$0")"

device="${1:-${IPHONE_NAME:-}}"
if [ -z "$device" ]; then
  echo "Usage: ./renew.sh \"<your iPhone's name>\"" >&2
  xcrun devicectl list devices >&2
  exit 1
fi

project=ios/App/App.xcodeproj
bundle_id=$(sed -n 's/.*PRODUCT_BUNDLE_IDENTIFIER = \(.*\);/\1/p' "$project/project.pbxproj" | head -1 | tr -d '"')

[ -d node_modules ] || npm install
npx cap sync ios

# Xcode reuses a profile until it expires. Removing this app's cached one makes it fetch a new one.
for profile in "$HOME/Library/Developer/Xcode/UserData/Provisioning Profiles"/*.mobileprovision; do
  [ -e "$profile" ] || continue
  if security cms -D -i "$profile" 2>/dev/null | grep -F ".$bundle_id</string>" >/dev/null; then
    rm "$profile"
  fi
done

xcodebuild -quiet -project "$project" -scheme App -configuration Debug \
  -destination "platform=iOS,name=$device" -derivedDataPath build \
  -allowProvisioningUpdates build

xcrun devicectl device install app --device "$device" build/Build/Products/Debug-iphoneos/App.app
xcrun devicectl device process launch --device "$device" "$bundle_id" ||
  echo "Installed. Unlock your iPhone and open MyVGC yourself."
echo "Done. It now works for another 7 days."
