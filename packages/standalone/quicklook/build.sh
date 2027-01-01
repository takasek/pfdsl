#!/bin/bash
set -euo pipefail

# Run from the workspace root, after building the shared packages.
src=packages/standalone/quicklook
app="$src/dist/PFDSL Quick Look.app"
extension="$app/Contents/PlugIns/Preview.appex"
resources="$extension/Contents/Resources"
target="$(uname -m)-apple-macosx13.0"
mkdir -p "$app/Contents/MacOS" "$extension/Contents/MacOS" "$resources"
cp "$src/App.plist" "$app/Contents/Info.plist"
cp "$src/Extension.plist" "$extension/Contents/Info.plist"
node "$src/bundle.mjs"
cp "$src/dist/preview.js" "$resources/preview.js"

xcrun swiftc -target "$target" -O -application-extension -parse-as-library \
    -module-name Preview -Xlinker -e -Xlinker _NSExtensionMain \
    "$src/PreviewViewController.swift" -o "$extension/Contents/MacOS/Preview"
xcrun swiftc -target "$target" -O "$src/main.swift" -o "$app/Contents/MacOS/PFDSLQuickLook"

for bundle in "$extension" "$app"; do
    codesign --force --sign - --entitlements "$src/Sandbox.entitlements" "$bundle"
done
codesign --verify --deep --strict "$app"

xcrun swiftc -target "$target" -parse-as-library "$src/PreviewViewController.swift" \
    "$src/PreviewTest.swift" -o "$src/dist/PreviewTest"
# An extension without the JIT entitlement gets no WebAssembly SIMD before macOS 26; newer systems must not hide that.
JSC_useWasmSIMD=0 "$src/dist/PreviewTest"
echo "Built $app"
