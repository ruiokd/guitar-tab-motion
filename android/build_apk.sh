#!/usr/bin/env bash
# 构建 guitar-tab-motion 的离线 APK：只用 aapt / javac / dx / zipalign / apksigner，不需要 Gradle。
# 用法：bash android/build_apk.sh   产物：dist/guitar-tab-motion.apk
set -euo pipefail
cd "$(dirname "$0")"

BT=/usr/lib/android-sdk/build-tools/29.0.3
SDK=/usr/lib/android-sdk
ANDROID_JAR=$SDK/platforms/android-23/android.jar
AAPT=/usr/bin/aapt
ZIPALIGN=/usr/bin/zipalign
APKSIGNER=/usr/bin/apksigner

OUT=build
KS=guitar-tab.keystore
PASS=guitar2026
PACKAGE=com.littlecodesauce.guitartab
DIST=../dist

rm -rf "$OUT" assets
mkdir -p "$OUT/classes" "$OUT/dex" assets "$DIST"

# 1. 网页载荷（与 web/index.html 同一份，单文件自包含）
cp ../web/index.html assets/index.html

# 2. 资源 + manifest → 基础 apk
"$AAPT" package -f -M AndroidManifest.xml -S res -A assets \
    -I "$ANDROID_JAR" -F "$OUT/app-unsigned.apk"

# 3. java → class → dex
find src -name '*.java' > "$OUT/sources.txt"
javac -source 8 -target 8 -bootclasspath "$ANDROID_JAR" -classpath "$ANDROID_JAR" \
    -nowarn -d "$OUT/classes" @"$OUT/sources.txt" 2>&1 | grep -v 'bootstrap class path' || true
DEX_OUT="$(pwd)/$OUT/dex/classes.dex"
( cd "$OUT/classes" && "$BT/dx" --dex --min-sdk-version=21 --output="$DEX_OUT" \
    com/littlecodesauce/guitartab/*.class )

# 4. 塞进 apk
( cd "$OUT/dex" && zip -q -X ../app-unsigned.apk classes.dex )

# 5. 对齐 + 签名（v1 + v2 + v3）
"$ZIPALIGN" -f 4 "$OUT/app-unsigned.apk" "$OUT/app-aligned.apk"
if [ ! -f "$KS" ]; then
    keytool -genkeypair -keystore "$KS" -alias guitartab -keyalg RSA -keysize 2048 \
        -validity 10000 -storepass "$PASS" -keypass "$PASS" \
        -dname "CN=Guitar Tab Motion, O=Little Code Sauce, C=CN" >/dev/null 2>&1
fi
"$APKSIGNER" sign --ks "$KS" --ks-pass "pass:$PASS" --key-pass "pass:$PASS" \
    --v1-signing-enabled true --v2-signing-enabled true --v3-signing-enabled true \
    --out "$DIST/guitar-tab-motion.apk" "$OUT/app-aligned.apk"

# 6. 校验
"$APKSIGNER" verify --print-certs "$DIST/guitar-tab-motion.apk" | head -4
"$AAPT" dump badging "$DIST/guitar-tab-motion.apk" | head -6
sha256sum "$DIST/guitar-tab-motion.apk" | tee "$DIST/guitar-tab-motion.apk.sha256"
ls -lh "$DIST/guitar-tab-motion.apk"
