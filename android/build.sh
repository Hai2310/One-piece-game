#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
sdk=${ANDROID_HOME:-$HOME/Android/Sdk}
bt="$sdk/build-tools/34.0.0"
api="$sdk/platforms/android-34/android.jar"
keys="$HOME/.config/grandline-android"
out=${1:-"$HOME/GrandBattleGrounds-1.0.apk"}
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
mkdir -p "$work"/{classes,dex,res/drawable-nodpi}
cp ../public/apple-touch-icon.png "$work/res/drawable-nodpi/badge.png"
"$bt/aapt2" compile --dir "$work/res" -o "$work/res.zip"
"$bt/aapt2" link -I "$api" --manifest AndroidManifest.xml -o "$work/game.apk" "$work/res.zip"
javac -source 8 -target 8 -bootclasspath "$api:$bt/core-lambda-stubs.jar" -d "$work/classes" GameActivity.java
jar cf "$work/code.jar" -C "$work/classes" .
"$bt/d8" --lib "$api" --min-api 26 --output "$work/dex" "$work/code.jar"
(cd "$work/dex" && zip -q ../game.apk classes.dex)
"$bt/zipalign" -f 4 "$work/game.apk" "$work/aligned.apk"
if [[ ! -e "$keys/game.jks" && ! -e "$keys/pass" ]]; then
  (
    umask 077
    mkdir -p "$keys"
    openssl rand -hex 32 > "$keys/pass"
    keytool -genkeypair -keystore "$keys/game.jks" -storepass:file "$keys/pass" -keypass:file "$keys/pass" \
      -alias game -keyalg RSA -keysize 3072 -validity 10000 -dname 'CN=Grand Battle Grounds'
  )
fi
"$bt/apksigner" sign --ks "$keys/game.jks" --ks-pass "file:$keys/pass" --out "$work/release.apk" "$work/aligned.apk"
"$bt/apksigner" verify --verbose "$work/release.apk"
cp "$work/release.apk" "$out"
sha256sum "$out"
